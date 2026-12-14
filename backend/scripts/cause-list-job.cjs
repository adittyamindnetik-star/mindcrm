#!/usr/bin/env node
// Evening cause-list ingest job (cron-friendly, one-shot).
//
//   npm run build
//   DATABASE_URL=postgres://mindcrm_runtime:...@host/db \
//     node scripts/cause-list-job.cjs [--date YYYY-MM-DD] [--delay-ms 1000]
//
// Default date is tomorrow in Asia/Dhaka (lists publish the evening before).
// Fetches every configured bench once (AD ids + HCD discovery range, see
// MINDCRM_AD_COURT_IDS / MINDCRM_HCD_COURT_IDS in src/cause-list.ts), stores
// entries/fetch runs, then matches every active tenant: exact/connected ->
// auto_matched + 'listed' diary entry, fuzzy -> pending Confirm queue.
// Suggested cron (Asia/Dhaka): 0 17,19,21,23 * * 0-4  (Sun-Thu evenings;
// re-runs are idempotent — unchanged pages are skipped by raw_sha256).
// Exit 0 on completion (per-bench fetch failures are recorded, not fatal);
// exit 1 on configuration/DB failure.
'use strict';
const path = require('node:path');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const date = arg('date', undefined);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('--date must be YYYY-MM-DD');
  const delayMs = Number(arg('delay-ms', '1000'));
  if (!Number.isInteger(delayMs) || delayMs < 0 || delayMs > 5000)
    throw new Error('--delay-ms must be an integer 0-5000');
  let causeList;
  try {
    causeList = require(path.join(__dirname, '..', 'dist', 'cause-list.js'));
  } catch {
    throw new Error('dist/cause-list.js not found — run `npm run build` first');
  }
  const result = await causeList.runIngestJob({ date, delayMs });
  console.log(JSON.stringify({ job: 'cause-list-ingest', ...result }));
  const tenantErrors = result.tenants.filter(t => t.error);
  if (tenantErrors.length) process.exitCode = 1;
}

main()
  .catch(err => {
    console.error('cause-list job failed:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    // Close the pg pool so cron does not hang on idle connections.
    try {
      const { pool } = require(path.join(__dirname, '..', 'dist', 'db.js'));
      await pool.end();
    } catch { /* build missing; already reported */ }
  });
