#!/usr/bin/env node
// Legal notification worker CLI (cron-friendly, one-shot).
//
//   npm run build
//   DATABASE_URL=postgres://mindcrm_runtime:...@host/db \
//     node scripts/notify-worker.cjs [--limit 50] [--max-attempts 5]
//                                    [--tenant <uuid>] [--dry-run]
//
// DRY-RUN IS THE DEFAULT: unless NOTIFY_DRY_RUN=0 (or false/no/off) the
// worker only reports due queued notifications — no provider is called and
// nothing is written. --dry-run forces preview even if the env says live.
// Live sending additionally needs provider config (WhatsApp/SMS env, see
// docs/legal/NOTIFICATION_PROVIDERS.md); live email needs a host-injected
// SMTP transport and is not available from this CLI.
//
// Suggested cron (Asia/Dhaka): */5 * * * *  (reminders tolerate 5-min lag;
// claims are lease-based with SKIP LOCKED, overlapping runs are safe).
// Exit codes: 0 = completed (incl. dry-run / re-queued retries),
//             2 = completed but >=1 notification terminally failed,
//             1 = configuration/DB failure (nothing reliably processed).
'use strict';
const path = require('node:path');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function flag(name) { return process.argv.includes('--' + name); }
function intArg(name, fallback, min, max) {
  const raw = arg(name, undefined);
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max)
    throw new Error(`--${name} must be an integer ${min}-${max}`);
  return n;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const tenantId = arg('tenant', undefined);
  if (tenantId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId))
    throw new Error('--tenant must be a uuid');
  const limit = intArg('limit', 50, 1, 500);
  const maxAttempts = intArg('max-attempts', 5, 1, 20);
  let worker, pool;
  try {
    worker = require(path.join(__dirname, '..', 'dist', 'notification-worker.js'));
    ({ pool } = require(path.join(__dirname, '..', 'dist', 'db.js')));
  } catch {
    throw new Error('dist/notification-worker.js not found — run `npm run build` first');
  }
  const dryRun = flag('dry-run') ? true : worker.isNotifyDryRun(process.env);
  const startedAt = new Date().toISOString();
  const result = await worker.runNotificationWorker(pool, { dryRun, limit, maxAttempts, tenantId });
  const totals = result.tenants.reduce((acc, t) => ({
    claimed: acc.claimed + (t.claimed || 0),
    sent: acc.sent + (t.sent || 0),
    requeued: acc.requeued + (t.requeued || 0),
    failed: acc.failed + (t.failed || 0),
    tenant_errors: acc.tenant_errors + (t.error ? 1 : 0),
  }), { claimed: 0, sent: 0, requeued: 0, failed: 0, tenant_errors: 0 });
  console.log(JSON.stringify({
    job: 'legal-notify-worker', started_at: startedAt,
    finished_at: new Date().toISOString(), dry_run: result.dry_run,
    totals, tenants: result.tenants,
  }));
  if (totals.tenant_errors > 0 && totals.claimed === 0) process.exitCode = 1;
  else if (totals.failed > 0) process.exitCode = 2;
}

main()
  .catch(err => {
    console.log(JSON.stringify({
      job: 'legal-notify-worker', finished_at: new Date().toISOString(),
      error: String(err && err.message || err).slice(0, 300),
    }));
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      const { pool } = require(path.join(__dirname, '..', 'dist', 'db.js'));
      await pool.end();
    } catch { /* build missing; already reported */ }
  });
