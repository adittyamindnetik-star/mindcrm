#!/usr/bin/env node
// Cause-list evening orchestrator (cron-friendly, one-shot).
//
//   npm run build
//   DATABASE_URL=... node scripts/cause-list-evening.cjs [--date YYYY-MM-DD]
//        [--delay-ms 1000] [--dry-run] [--live-notifications]
//        [--skip-notifications] [--skip-worker] [--lang en|bn]
//        [--lock-file PATH] [--retry-delay-ms 60000]
//
// One scheduled run does the whole evening sequence:
//   1. Ingest tomorrow's (Asia/Dhaka) cause lists by spawning the existing
//      scripts/cause-list-job.cjs (idempotent; unchanged pages hash-skipped).
//      If some benches failed to fetch (transient), retry the ingest ONCE
//      after --retry-delay-ms; a second partial result is reported, not
//      looped — the later scheduled ingest runs are the next retry.
//   2. Queue hearing notifications for listed cases: per active tenant,
//      chamber.queueHearingReminders() from dist/ (idempotent per day —
//      a case already notified today is skipped). Auto-matched listed cases
//      have next_date moved to the list date, so they are picked up here;
//      fuzzy matches stay in the Confirm queue and are NOT notified.
//   3. Run the notification worker once. DRY-RUN BY DEFAULT: the worker
//      only previews due notifications unless --live-notifications is given
//      AND NOTIFY_DRY_RUN=0 in env (both gates, same as notify-worker.cjs).
//      Queueing itself writes queued rows; --skip-notifications skips 2+3.
//   4. Print a health summary (dist/legal-health.js) in the JSON log line.
//
// Overlap guard: an exclusive lockfile (default
// $TMPDIR/mindcrm-cause-list-evening.lock) — if another evening run holds
// it, this run logs {skipped:'locked'} and exits 2 without fetching.
// A lock older than 2h is treated as stale (crashed run) and taken over.
// Cron/systemd flock/unit guards remain useful belt-and-braces.
//
// --dry-run: no fetch, no DB, DATABASE_URL not required. Prints the plan
// (date, benches via cause-list-job --dry-run, steps) and exits 0. Safe
// anywhere. Notification sending is dry-run by default even in live mode.
//
// Suggested schedule (Asia/Dhaka): 19:00 Sun-Thu for this orchestrator,
// keeping plain ingest runs at 17:00/21:00/23:00 (see
// docs/legal/SCHEDULING.md and deploy/cron/).
//
// Exit codes: 0 = clean (or dry-run plan),
//             2 = partial (bench fetch failures after retry, tenant queue
//                 errors, worker terminal failures, or locked-skip;
//                 re-running later the same evening is safe),
//             1 = configuration/DB failure (nothing reliably done).
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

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
function log(payload) { console.log(JSON.stringify({ job: 'cause-list-evening', ...payload })); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

// --- lockfile ---------------------------------------------------------------
const LOCK_STALE_MS = 2 * 3600_000;
function acquireLock(lockFile) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = fs.openSync(lockFile, 'wx');
      fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, started_at: new Date().toISOString() }));
      return fd;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let ageMs = Infinity;
      try { ageMs = Date.now() - fs.statSync(lockFile).mtimeMs; } catch { /* vanished; retry */ }
      if (ageMs < LOCK_STALE_MS) return null; // held by a live run
      try { fs.unlinkSync(lockFile); } catch { return null; } // stale: take over
    }
  }
  return null;
}
function releaseLock(fd, lockFile) {
  try { fs.closeSync(fd); } catch { /* already closed */ }
  try { fs.unlinkSync(lockFile); } catch { /* already gone */ }
}

// --- child script runner ------------------------------------------------------
// Reuse the existing one-shot scripts (they own their JSON log + exit codes)
// instead of re-implementing ingest/worker wiring here.
function runScript(script, args) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [path.join(__dirname, script), ...args],
      { env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => resolve({ exit: 1, json: null, error: String(e.message || e).slice(0, 300) }));
    child.on('close', code => {
      const lines = out.trim().split('\n').filter(Boolean);
      let json = null;
      try { json = JSON.parse(lines[lines.length - 1]); } catch { /* non-JSON output */ }
      resolve({ exit: code ?? 1, json, stderr: err.trim().slice(0, 300) || undefined });
    });
  });
}

function tomorrowDhaka() {
  try {
    return require(path.join(__dirname, '..', 'dist', 'cause-list.js')).tomorrowDhaka();
  } catch {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const d = new Date(parts + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }
}

// Queue hearing notifications per active tenant via dist/chamber.js.
// Mirrors runIngestJob's tenant pass: own transaction, RLS context, actor =
// first active member (prefer Admin). Tenants with no member are skipped.
async function queueListedNotifications(lang) {
  const { pool } = require(path.join(__dirname, '..', 'dist', 'db.js'));
  const chamber = require(path.join(__dirname, '..', 'dist', 'chamber.js'));
  const tenants = (await pool.query(
    'SELECT id FROM mindcrm.tenants WHERE active ORDER BY created_at')).rows;
  const perTenant = [];
  for (const t of tenants) {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='60s'");
      await db.query("SELECT set_config('mindcrm.tenant_id',$1,true)", [t.id]);
      const member = (await db.query(`SELECT m.id,m.role_id,r.name role
        FROM mindcrm.members m JOIN mindcrm.roles r ON (r.tenant_id,r.id)=(m.tenant_id,m.role_id)
        WHERE m.tenant_id=$1 AND m.active
        ORDER BY (r.name='Admin') DESC,m.created_at LIMIT 1`, [t.id])).rows[0];
      if (!member) { await db.query('ROLLBACK'); perTenant.push({ tenant: t.id, skipped: 'no active member' }); continue; }
      const c = { db, tenant: t.id, actor: member.id, role: member.role, roleId: member.role_id };
      const r = await chamber.queueHearingReminders(c, lang ? { lang } : {});
      await db.query('COMMIT');
      perTenant.push({ tenant: t.id, date: r.date, created: r.created, skipped: r.skipped.length });
    } catch (e) {
      await db.query('ROLLBACK').catch(() => {});
      perTenant.push({ tenant: t.id, error: String(e && e.message || e).slice(0, 300) });
    } finally { db.release(); }
  }
  return perTenant;
}

async function healthSummary() {
  try {
    const { pool } = require(path.join(__dirname, '..', 'dist', 'db.js'));
    const { legalHealth } = require(path.join(__dirname, '..', 'dist', 'legal-health.js'));
    const h = await legalHealth(pool);
    return { status: h.status, reasons: h.reasons, cause_list: h.cause_list,
      notifications: h.notifications, migration_level: h.migration_level };
  } catch (e) {
    return { status: 'unknown', error: String(e && e.message || e).slice(0, 300) };
  }
}

async function main() {
  const startedAt = new Date().toISOString();
  const dryRun = flag('dry-run');
  const date = arg('date', undefined);
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date)
      || new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date))
    throw new Error('--date must be a real YYYY-MM-DD date');
  const delayMs = intArg('delay-ms', 1000, 0, 5000);
  const retryDelayMs = intArg('retry-delay-ms', 60_000, 0, 900_000);
  const lang = arg('lang', undefined);
  if (lang && !['en', 'bn'].includes(lang)) throw new Error('--lang must be en or bn');
  const listDate = date || tomorrowDhaka();
  const lockFile = arg('lock-file', path.join(os.tmpdir(), 'mindcrm-cause-list-evening.lock'));

  if (dryRun) {
    const plan = await runScript('cause-list-job.cjs',
      ['--dry-run', '--date', listDate, '--delay-ms', String(delayMs)]);
    log({ dry_run: true, started_at: startedAt, finished_at: new Date().toISOString(),
      date: listDate, lock_file: lockFile,
      steps: ['ingest (retry once on bench fetch failure)',
        flag('skip-notifications') ? 'notifications skipped'
          : 'queue hearing notifications for listed cases (idempotent per day)',
        flag('skip-notifications') || flag('skip-worker') ? 'worker skipped'
          : 'notification worker preview (dry-run unless --live-notifications + NOTIFY_DRY_RUN=0)',
        'health summary'],
      ingest_plan: plan.json, ingest_plan_exit: plan.exit,
      note: 'plan only — no fetch, no DB writes, lock not taken' });
    if (plan.exit !== 0) process.exitCode = plan.exit;
    return;
  }

  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required (or use --dry-run)');

  const lockFd = acquireLock(lockFile);
  if (lockFd === null) {
    log({ dry_run: false, started_at: startedAt, finished_at: new Date().toISOString(),
      date: listDate, skipped: 'locked', lock_file: lockFile,
      note: 'another evening run holds the lock; this run did nothing' });
    process.exitCode = 2;
    return;
  }

  try {
    // 1) Ingest, retry once on transient bench fetch failure.
    let ingest = await runScript('cause-list-job.cjs',
      ['--date', listDate, '--delay-ms', String(delayMs)]);
    let retried = false;
    const fetchFailed = ingest.json && Number(ingest.json.fetch_failed || 0);
    if (ingest.exit === 2 && fetchFailed > 0) {
      retried = true;
      if (retryDelayMs > 0) await sleep(retryDelayMs);
      ingest = await runScript('cause-list-job.cjs',
        ['--date', listDate, '--delay-ms', String(delayMs)]);
    }
    if (ingest.exit === 1) {
      log({ dry_run: false, started_at: startedAt, finished_at: new Date().toISOString(),
        date: listDate, retried, ingest: ingest.json, ingest_exit: 1,
        error: (ingest.json && ingest.json.error) || ingest.stderr || 'ingest failed' });
      process.exitCode = 1;
      return;
    }

    // 2) Queue hearing notifications for listed cases (tomorrow only —
    //    queueHearingReminders targets tenant-tomorrow by design).
    let notifications = null, worker = null, partial = ingest.exit === 2;
    if (!flag('skip-notifications')) {
      if (listDate !== tomorrowDhaka()) {
        notifications = { skipped: 'list date is not tomorrow; queueing targets tomorrow only' };
      } else {
        const perTenant = await queueListedNotifications(lang);
        notifications = { tenants: perTenant,
          created: perTenant.reduce((n, t) => n + (t.created || 0), 0),
          tenant_errors: perTenant.filter(t => t.error).length };
        if (notifications.tenant_errors > 0) partial = true;
      }
      // 3) Worker once — dry-run unless both live gates are open.
      if (!flag('skip-worker')) {
        const live = flag('live-notifications')
          && ['0', 'false', 'no', 'off'].includes(String(process.env.NOTIFY_DRY_RUN || '').toLowerCase());
        const w = await runScript('notify-worker.cjs', live ? [] : ['--dry-run']);
        worker = { exit: w.exit, dry_run: !live, totals: w.json && w.json.totals,
          error: w.json && w.json.error };
        if (w.exit !== 0) partial = true;
      }
    }

    // 4) Health summary.
    const health = await healthSummary();
    log({ dry_run: false, started_at: startedAt, finished_at: new Date().toISOString(),
      date: listDate, retried, ingest_exit: ingest.exit,
      ingest: ingest.json && { benches: ingest.json.benches,
        fetch_failed: ingest.json.fetch_failed, tenant_errors: ingest.json.tenant_errors,
        tenants: (ingest.json.tenants || []).map(t => ({ tenant: t.tenant,
          auto_matched: t.auto_matched, pending_confirm: t.pending_confirm,
          diary_created: t.diary_created, error: t.error, skipped: t.skipped })) },
      notifications, worker, health });
    if (partial) process.exitCode = 2;
  } finally {
    releaseLock(lockFd, lockFile);
  }
}

main()
  .catch(err => {
    log({ finished_at: new Date().toISOString(),
      error: String(err && err.message || err).slice(0, 300) });
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      const { pool } = require(path.join(__dirname, '..', 'dist', 'db.js'));
      await pool.end();
    } catch { /* build missing; already reported */ }
  });
