const test = require('node:test');
const assert = require('node:assert/strict');

// dist require, same pattern as mfa/scanner tests: run `npm run build` first.
const worker = require('../dist/notification-worker');
const health = require('../dist/legal-health');
const { ProviderError } = require('../dist/notification-provider');

const row = (over = {}) => ({
  tenant_id: 't1', id: 'n1', channel: 'sms', kind: 'hearing', lang: 'en',
  recipient: '+8801700000000', subject: null, body: 'Hearing tomorrow',
  attempt_count: 1, scheduled_for: null, ...over,
});

// Minimal fake client: records every query, serves canned claim/preview rows.
function fakeDb({ due = [], claimed = [] } = {}) {
  const queries = [];
  return {
    queries,
    async query(text, params) {
      queries.push({ text, params });
      if (text.includes('FOR UPDATE SKIP LOCKED')) return { rows: claimed };
      if (text.includes('FROM mindcrm.legal_notifications') && text.includes('SELECT tenant_id,id')) return { rows: due };
      return { rows: [] };
    },
  };
}
const providers = (send) => ({
  whatsapp: { channel: 'whatsapp', send },
  sms: { channel: 'sms', send },
  email: { channel: 'email', send },
});

test('dry-run is the default and NOTIFY_DRY_RUN wins over the provider flag', () => {
  assert.equal(worker.isNotifyDryRun({}), true);
  assert.equal(worker.isNotifyDryRun({ NOTIFY_DRY_RUN: '1' }), true);
  assert.equal(worker.isNotifyDryRun({ NOTIFY_DRY_RUN: '0' }), false);
  assert.equal(worker.isNotifyDryRun({ NOTIFY_DRY_RUN: 'false' }), false);
  assert.equal(worker.isNotifyDryRun({ MINDCRM_NOTIFICATION_DRY_RUN: '0' }), false);
  assert.equal(worker.isNotifyDryRun({ NOTIFY_DRY_RUN: '1', MINDCRM_NOTIFICATION_DRY_RUN: '0' }), true);
  assert.equal(worker.providerEnv({ NOTIFY_DRY_RUN: '1' }).MINDCRM_NOTIFICATION_DRY_RUN, '1');
  assert.equal(worker.providerEnv({ NOTIFY_DRY_RUN: '0' }).MINDCRM_NOTIFICATION_DRY_RUN, '0');
});

test('dry-run previews due rows, calls no provider, writes nothing', async () => {
  const db = fakeDb({ due: [row(), row({ id: 'n2', channel: 'whatsapp' })] });
  let calls = 0;
  const summary = await worker.processNotificationQueue(db, providers(async () => { calls++; }), { dryRun: true });
  assert.equal(calls, 0);
  assert.equal(summary.dry_run, true);
  assert.equal(summary.claimed, 2);
  assert.deepEqual(summary.results.map(r => r.outcome), ['dry_run', 'dry_run']);
  assert.ok(db.queries.every(q => !/^\s*(UPDATE|INSERT|DELETE|BEGIN)/.test(q.text)), 'dry-run must not write');
});

test('claim leases rows with SKIP LOCKED and increments attempt_count', async () => {
  const db = fakeDb({ claimed: [row()] });
  const claimed = await worker.claimDue(db, { limit: 10, leaseSeconds: 300, now: new Date('2026-12-14T12:00:00Z') });
  assert.equal(claimed.length, 1);
  const q = db.queries[0];
  assert.match(q.text, /FOR UPDATE SKIP LOCKED/);
  assert.match(q.text, /attempt_count=n\.attempt_count\+1/);
  assert.equal(q.params[2], '2026-12-14T12:05:00.000Z'); // lease expiry
});

test('live run marks sent with provider ref inside claim transaction pattern', async () => {
  const db = fakeDb({ claimed: [row()] });
  const summary = await worker.processNotificationQueue(
    db, providers(async () => ({ status: 'sent', provider: 'sms', provider_ref: 'sms-9' })), { dryRun: false });
  assert.equal(summary.sent, 1);
  assert.equal(summary.results[0].provider_ref, 'sms-9');
  const texts = db.queries.map(q => q.text.trim().split(/\s+/)[0]);
  assert.deepEqual(texts.slice(0, 3), ['BEGIN', 'SET', 'WITH']); // claim txn opens first
  assert.ok(db.queries.some(q => q.text === 'COMMIT'));
  const update = db.queries.find(q => q.text.includes("status='sent'"));
  assert.ok(update && update.params.includes('sms-9'));
});

test('retryable failure re-queues with exponential backoff', async () => {
  const db = fakeDb({ claimed: [row({ attempt_count: 2 })] });
  const now = new Date('2026-12-14T12:00:00Z');
  const summary = await worker.processNotificationQueue(
    db, providers(async () => { throw new ProviderError('gateway 503', { retryable: true }); }),
    { dryRun: false, maxAttempts: 5, backoffBaseMs: 60_000, now });
  assert.equal(summary.requeued, 1);
  // attempt 2 -> base * 2^(2-1) = 120s
  assert.equal(summary.results[0].next_attempt_at, '2026-12-14T12:02:00.000Z');
  assert.ok(db.queries.some(q => q.text.includes("status='queued'") && q.params.includes('gateway 503')));
});

test('non-retryable failure and exhausted attempts mark failed', async () => {
  const db1 = fakeDb({ claimed: [row()] });
  const s1 = await worker.processNotificationQueue(
    db1, providers(async () => { throw new ProviderError('missing template', { retryable: false }); }),
    { dryRun: false, maxAttempts: 5 });
  assert.equal(s1.failed, 1);

  const db2 = fakeDb({ claimed: [row({ attempt_count: 5 })] });
  const s2 = await worker.processNotificationQueue(
    db2, providers(async () => { throw new ProviderError('gateway 503', { retryable: true }); }),
    { dryRun: false, maxAttempts: 5 });
  assert.equal(s2.failed, 1);
  assert.ok(db2.queries.some(q => q.text.includes("status='failed'")));
});

test('provider dry_run result in a live run is a failure, never marked sent', async () => {
  const db = fakeDb({ claimed: [row()] });
  const summary = await worker.processNotificationQueue(
    db, providers(async () => ({ status: 'dry_run', provider: 'sms' })), { dryRun: false });
  assert.equal(summary.failed, 1);
  assert.equal(summary.sent, 0);
  assert.ok(!db.queries.some(q => q.text.includes("status='sent'")));
});

// --- legal health ----------------------------------------------------------

function healthDb({ markers = {}, cause = {}, benches = [], entries = 0, counts = [], due = {}, failed24 = 0 } = {}) {
  return {
    async query(text, params) {
      if (text.includes('to_regclass')) return { rows: [{ present: Boolean(markers[params[0]]) }] };
      if (text.includes('GROUP BY status') && text.includes('cause_list_fetch_runs')) return { rows: benches };
      if (text.includes('max(started_at)')) return { rows: [cause] };
      if (text.includes('cause_list_entries')) return { rows: [{ n: entries }] };
      if (text.includes('GROUP BY status')) return { rows: counts };
      if (text.includes('oldest')) return { rows: [due] };
      if (text.includes("status='failed'")) return { rows: [{ n: failed24 }] };
      return { rows: [] };
    },
  };
}
const ALL_MARKERS = {
  'mindcrm.legal_cases': true, 'mindcrm.cause_list_fetch_runs': true,
  'mindcrm.legal_notifications': true, 'mindcrm.legal_case_documents': true,
};

test('health ok: migration 35, fresh cause-list run, clean queue', async () => {
  const now = new Date('2026-12-14T18:00:00Z');
  const db = healthDb({
    markers: ALL_MARKERS,
    cause: { started: '2026-12-14T17:00:00Z', finished: '2026-12-14T17:02:00Z', list_date: '2026-12-15' },
    benches: [{ status: 'succeeded', n: 60 }, { status: 'failed', n: 2 }],
    entries: 941,
    counts: [{ status: 'queued', n: 3 }, { status: 'sent', n: 40 }],
    due: { due: 1, oldest: '2026-12-14T17:30:00Z' },
  });
  const h = await health.legalHealth(db, { tenantId: 't1', now });
  assert.equal(h.status, 'ok');
  assert.deepEqual(h.reasons, []);
  assert.equal(h.migration.level, 35);
  assert.equal(h.cause_list.entries_for_last_list_date, 941);
  assert.equal(h.notifications.by_status.sent, 40);
  assert.equal(h.notifications.tenant_scoped, true);
  assert.ok(h.modules.includes('billing') && h.modules.includes('notification-worker'));
});

test('health degraded: old migration, stale cause-list, stuck queue, failures', async () => {
  const now = new Date('2026-12-14T18:00:00Z');
  const db = healthDb({
    markers: { 'mindcrm.legal_cases': true, 'mindcrm.cause_list_fetch_runs': true, 'mindcrm.legal_notifications': true },
    cause: { started: '2026-12-10T17:00:00Z', finished: '2026-12-10T17:02:00Z', list_date: '2026-12-11' },
    benches: [{ status: 'failed', n: 74 }],
    counts: [{ status: 'queued', n: 5 }, { status: 'failed', n: 2 }],
    due: { due: 5, oldest: '2026-12-12T09:00:00Z' },
    failed24: 2,
  });
  const h = await health.legalHealth(db, { now });
  assert.equal(h.status, 'degraded');
  assert.equal(h.migration.level, 34);
  assert.ok(h.reasons.some(r => r.includes('migration level 34')));
  assert.ok(h.reasons.some(r => r.includes('36h')));
  assert.ok(h.reasons.some(r => r.includes('every bench')));
  assert.ok(h.reasons.some(r => r.includes('overdue')));
  assert.ok(h.reasons.some(r => r.includes('failed in the last 24h')));
});
