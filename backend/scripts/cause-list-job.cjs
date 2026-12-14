#!/usr/bin/env node
// Evening cause-list ingest job (cron-friendly, one-shot).
//
//   npm run build
//   DATABASE_URL=postgres://mindcrm_runtime:...@host/db \
//     node scripts/cause-list-job.cjs [--date YYYY-MM-DD] [--delay-ms 1000]
//                                     [--dry-run]
//
// Default date is tomorrow in Asia/Dhaka (lists publish the evening before).
// Fetches every configured bench once (AD ids + HCD discovery range, see
// MINDCRM_AD_COURT_IDS / MINDCRM_HCD_COURT_IDS in src/cause-list.ts), stores
// entries/fetch runs, then matches every active tenant: exact/connected ->
// auto_matched + 'listed' diary entry, fuzzy -> pending Confirm queue.
// Suggested cron (Asia/Dhaka): 0 17,19,21,23 * * 0-4  (Sun-Thu evenings;
// re-runs are idempotent — unchanged pages are skipped by raw_sha256).
//
// --dry-run: validates config and prints the plan (date, benches, delay) as
// JSON. No network fetch, no DB connection, DATABASE_URL not required.
// Safe to run anywhere, any time.
//
// Output is one structured JSON line (job, started_at, finished_at, ...)
// so cron logs stay machine-parseable; errors are JSON too, never stack
// traces with connection strings.
// Exit codes: 0 = completed clean (or dry-run plan printed),
//             2 = completed with partial failure (some benches failed to
//                 fetch and/or some tenants errored; re-running later the
//                 same evening is safe and idempotent),
//             1 = configuration/DB failure (nothing reliably ingested).
'use strict';
const path = require('node:path');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function flag(name) { return process.argv.includes('--' + name); }
function log(payload) { console.log(JSON.stringify({ job: 'cause-list-ingest', ...payload })); }

function loadCauseList() {
  try {
    return require(path.join(__dirname, '..', 'dist', 'cause-list.js'));
  } catch {
    throw new Error('dist/cause-list.js not found — run `npm run build` first');
  }
}

async function main() {
  const startedAt = new Date().toISOString();
  const dryRun = flag('dry-run');
  const date = arg('date', undefined);
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date + 'T00:00:00Z'))
      || new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date))
    throw new Error('--date must be a real YYYY-MM-DD date');
  const delayMs = Number(arg('delay-ms', '1000'));
  if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 5000)
    throw new Error('--delay-ms must be an integer 0-5000');
  const causeList = loadCauseList();

  if (dryRun) {
    const benches = causeList.benchConfig();
    log({
      dry_run: true, started_at: startedAt, finished_at: new Date().toISOString(),
      date: date || causeList.tomorrowDhaka(), delay_ms: delayMs,
      benches: benches.length,
      bench_ids: benches.map(b => `${b.division}:${b.courtId}`),
      database_url_configured: Boolean(process.env.DATABASE_URL),
      note: 'plan only — no fetch, no DB writes',
    });
    return;
  }

  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required (or use --dry-run)');
  const result = await causeList.runIngestJob({ date, delayMs });
  const tenantErrors = result.tenants.filter(t => t.error);
  log({
    dry_run: false, started_at: startedAt, finished_at: new Date().toISOString(),
    ...result,
    tenant_errors: tenantErrors.length,
  });
  if (tenantErrors.length || result.fetch_failed > 0) process.exitCode = 2;
}

main()
  .catch(err => {
    log({
      finished_at: new Date().toISOString(),
      error: String(err && err.message || err).slice(0, 300),
    });
    process.exitCode = 1;
  })
  .finally(async () => {
    // Close the pg pool so cron does not hang on idle connections.
    try {
      const { pool } = require(path.join(__dirname, '..', 'dist', 'db.js'));
      await pool.end();
    } catch { /* build missing; already reported */ }
  });
