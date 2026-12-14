# MindCRM Legal — scheduling runbook (cause-list ingest + notification worker)

Two one-shot jobs keep the legal edition current. Neither is a daemon;
a scheduler (cron, systemd timer, or Render cron) starts them, they do
their work, print one structured JSON line, and exit.

| Job | Command (from `backend/`, after `npm run build`) | Purpose |
|---|---|---|
| Cause-list ingest | `node scripts/cause-list-job.cjs` | Fetch tomorrow's cause lists for every configured bench, store entries, match active tenants (exact/connected → auto-matched + diary entry, fuzzy → Confirm queue) |
| Evening orchestrator | `node scripts/cause-list-evening.cjs` | 19:00 sequence: ingest tomorrow's lists (retry once on bench fetch failure) → queue hearing notifications for listed cases → worker preview → health summary JSON. Own lockfile prevents overlap |
| Notification worker | `node scripts/notify-worker.cjs` | Send due queued notifications (WhatsApp/SMS). **Dry-run by default** — see go-live checklist |

Ready-made scheduler definitions live in `deploy/cron/`:

- `deploy/cron/crontab.example` — classic cron, `CRON_TZ=Asia/Dhaka`, `flock` overlap guard
- `deploy/cron/systemd/` — `mindcrm-cause-list.{service,timer}`, `mindcrm-notify.{service,timer}`
- `deploy/cron/render-cron.yaml` — Render cron services (UTC schedules)

Pick **one** scheduler per job per environment. Running two schedulers
for the same job is not corrupting (both jobs are idempotent/lease-based),
but it doubles load on the court site and muddies the logs.

> **Render prerequisite:** the current `deploy/Dockerfile` runtime image
> does not copy `backend/scripts/`, so the Render cron commands fail with
> "Cannot find module" until the Dockerfile adds
> `COPY --chown=node:node backend/scripts ./scripts`. Host cron/systemd
> from a repo checkout does not have this problem.

## What runs when

Bangladesh courts sit **Sunday–Thursday**. Cause lists for a hearing day
publish the **evening before**, so ingest runs Sun–Thu evenings and
fetches the next day's (Mon–Fri) lists by default — no `--date` needed.
Four runs per evening because benches publish at different times and an
early failure should not wait until morning; unchanged pages are skipped
by hash, so repeat runs are cheap and safe.

| Job | Asia/Dhaka (UTC+6, no DST) | UTC | Days |
|---|---|---|---|
| Cause-list ingest | 17:00, 19:00, 21:00, 23:00 | 11:00, 13:00, 15:00, 17:00 | Sun–Thu (`0-4`) |
| Notification worker | every 5 minutes | every 5 minutes | every day |

The notify worker runs on Fri/Sat too: reminders can fall due on the
weekend (e.g. for a Sunday hearing), and a 5-minute lag is acceptable
for hearing reminders.

Cron expressions:

```cron
# Asia/Dhaka host / CRON_TZ=Asia/Dhaka
0 17,19,21,23 * * 0-4   node scripts/cause-list-job.cjs
*/5 * * * *             node scripts/notify-worker.cjs

# UTC host / Render cron (schedules there are always UTC)
0 11,13,15,17 * * 0-4   node scripts/cause-list-job.cjs
*/5 * * * *             node scripts/notify-worker.cjs
```

Note the UTC conversion keeps the same calendar days (23:00 Dhaka is
17:00 UTC the same day), so `0-4` is correct in both zones **for these
hours**. If you move a run to early Dhaka morning, the UTC day-of-week
shifts back one day — redo the conversion, don't copy-paste.

## Evening orchestrator (19:00)

`scripts/cause-list-evening.cjs` is the one run that turns ingest into
alerts. At 19:00 Asia/Dhaka Sun–Thu it: (1) spawns the ingest job for
tomorrow and retries **once** after 60s if benches failed to fetch,
(2) queues hearing notifications per active tenant for listed cases
(`queueHearingReminders`, idempotent per day; fuzzy Confirm-queue
matches are not notified), (3) runs the notification worker once in
**dry-run preview** unless `--live-notifications` is passed *and*
`NOTIFY_DRY_RUN=0`, and (4) prints one JSON line including a
`legal/health` summary. An exclusive lockfile
(`$TMPDIR/mindcrm-cause-list-evening.lock`, stale after 2h) makes a
second concurrent run log `{skipped:"locked"}` and exit 2.

Schedule it **instead of** the 19:00 ingest-only run (keep 17:00 /
21:00 / 23:00 ingest for late benches); the shipped crontab, systemd
(`mindcrm-cause-list-evening.{service,timer}`) and Render snippets
already do this. Prove it first with
`node scripts/cause-list-evening.cjs --dry-run` (plan only, no fetch,
no DB). Exit codes match the other jobs: 0 clean, 2 partial (bench
failures after retry / tenant queue errors / worker failures /
locked-skip), 1 config/DB failure. Compliance before commercial
fetching: `docs/legal/CAUSE_LIST_COMPLIANCE.md`.

## Why evening-before

The chamber needs tomorrow's list tonight: who is listed, in which
court, at what item number, so juniors/clerks can prepare files and the
Confirm queue can be cleared before the hearing morning. A morning-only
fetch would surface matches too late to act on. The 23:00 run is the
last scheduled chance; a bench that still hasn't published by then will
simply be absent until someone re-runs the job manually (safe — see
idempotency) or the next evening.

## Idempotency and re-run safety

- **Cause-list ingest:** re-running for the same date is safe. Unchanged
  bench pages are skipped by `raw_sha256`; changed pages replace that
  bench's entries and matching re-runs. Running it manually at any time
  (e.g. `--date YYYY-MM-DD` for a controlled backfill) does not duplicate
  diary entries. Overlapping runs are prevented by `flock` (cron) or by
  systemd refusing a second instance of the same unit; on Render, avoid
  manually triggering while a scheduled run is in flight.
- **Notification worker:** claims are lease-based with `SKIP LOCKED`, so
  overlapping workers cannot send the same notification twice. Failed
  sends re-queue with attempts up to `--max-attempts` (default 5) before
  terminally failing. Per-run `--limit` defaults to 50; a backlog drains
  over subsequent 5-minute ticks.

## Dry-run first

Always prove a new scheduler setup in dry-run before trusting it:

```bash
cd backend && npm run build
node scripts/cause-list-job.cjs --dry-run   # prints plan JSON; no fetch, no DB, DATABASE_URL not required
```

The notify worker is dry-run **by default**: unless `NOTIFY_DRY_RUN` is
`0`/`false`/`no`/`off` (falling back to `MINDCRM_NOTIFICATION_DRY_RUN`),
it only reports due notifications — no provider call, no writes.
`--dry-run` forces preview even if the env says live. It still needs
`DATABASE_URL` to read the queue. Check the JSON line says
`"dry_run":true` and the due counts look sane before going live.

## Exit codes — what to do

Both jobs: **0** clean, **2** partial, **1** fatal. The JSON log line
carries the detail; never judge by exit code alone.

| Code | Cause-list ingest | Notification worker | Action |
|---|---|---|---|
| 0 | Completed clean (or dry-run plan) | Completed (incl. dry-run, re-queued retries) | None |
| 2 | Some benches failed to fetch and/or some tenants errored | ≥1 notification terminally failed (attempts exhausted) | **Don't panic, don't page.** Ingest: the next evening run retries automatically; check `fetch_failed`/`tenant_errors` in the log — worry only if the same bench fails every run all evening. Notify: find the failed rows (bad number? provider rejection?) and fix the recipient/config; health stays degraded 24h as a reminder |
| 1 | Config/DB failure — nothing reliably ingested (missing `DATABASE_URL`, missing `dist/` build, DB unreachable) | Config/DB failure — nothing reliably processed | **Act now.** Read the `error` field in the JSON line, fix config/build/DB, then re-run manually once and confirm exit 0/2. Every missed evening is a hearing day with no list |

systemd units ship with `SuccessExitStatus=2` so `systemctl --failed`
and `OnFailure=` mean real breakage, not partials. Render has no such
knob — expect occasional red runs for exit 2 and judge by health (below).

## Failure alerts via `GET legal/health`

The web service exposes `GET /legal/health` (authenticated: `authorization`
+ `x-workspace` headers; notification counts are scoped to that chamber,
cause-list section is global). It returns `status: ok|degraded` plus a
`reasons[]` list. Scheduling-relevant degraded triggers:

- cause-list job has never finished, or last finished run is **>36h old**
  (evening job dead / never scheduled — note Fri/Sat silence is normal:
  Thu 23:00 → Sun 17:00 is ~66h, so expect this reason over the weekend
  unless a catch-up ran; judge it Mon–Fri mornings, not Saturday)
- latest list date **failed on every bench**
- notifications **terminally failed in the last 24h**
- a queued notification is **>24h overdue** (worker dead)
- migration level below expected (deploy ahead of DB — page-worthy)

Suggested external check: an uptime monitor (any provider) polling
`GET /health` every 1–5 min for liveness (unauthenticated, DB ping), plus
an authenticated poll of `GET /legal/health` every 15–30 min alerting on
`status != ok` — with the weekend caveat above, or alert only on the
notification/migration reasons Fri–Sat. Keep the monitor's credentials
scoped to a read-only legal user; rotate them like any other secret.
Also worth a dead-man's switch on the scheduler itself (e.g. the monitor
expects a ping after each evening run) — health catches a dead job only
at the next poll, and only once it is >36h stale.

## Logs

One JSON line per run on stdout; errors are JSON too, no stack traces
with connection strings.

| Scheduler | Where |
|---|---|
| cron example | `$LOG_DIR/cause-list.log`, `$LOG_DIR/notify-worker.log` (default `/var/log/mindcrm/`; rotate with the logrotate snippet in the example) |
| systemd | `journalctl -u mindcrm-cause-list.service`, `journalctl -u mindcrm-notify.service` |
| Render cron | each run's log in the Render dashboard |

Useful greps:

```bash
grep -E '"error"|"fetch_failed":[1-9]|"tenant_errors":[1-9]' /var/log/mindcrm/cause-list.log
grep -E '"error"|"failed":[1-9]' /var/log/mindcrm/notify-worker.log
```

## Pausing / disabling

- **cron:** comment out the lines and reinstall (`crontab deploy/cron/crontab.example`),
  or `crontab -r` to remove all. A run already in flight finishes on its own.
- **systemd:** `sudo systemctl disable --now mindcrm-cause-list.timer mindcrm-notify.timer`.
  `systemctl stop <service>` kills a run in flight; prefer letting the
  one-shot finish unless it is hung (timeouts: 45 min ingest, 4 min notify).
- **Render:** suspend/delete the cron service in the dashboard, or remove
  it from the Blueprint and sync. Pausing notify does not lose messages —
  the queue waits, and overdue >24h degrades health until drained.
- **Emergency stop for sending only:** set `NOTIFY_DRY_RUN=1` (and
  `MINDCRM_NOTIFICATION_DRY_RUN=true`) in the scheduler env and let the
  next tick pick it up. The worker keeps reporting due items, sends nothing.

## Timezone pitfalls

- **Render cron is always UTC.** No timezone setting exists. The snippet
  in `deploy/cron/render-cron.yaml` is pre-converted; re-convert by hand
  if you change hours, and re-check day-of-week after conversion.
- **`CRON_TZ` support varies.** cronie/Vixie honour it; some minimal
  crons ignore it silently and run on host time. Verify after install:
  schedule a one-off `date` job or check the first run's log timestamp
  against Dhaka time. If unsupported, set the host TZ to `Asia/Dhaka`.
- **systemd `OnCalendar=... Asia/Dhaka`** needs systemd ≥ 239; on older
  systemd the unit fails to load — check `systemctl status` after
  `daemon-reload`, and confirm `systemctl list-timers` shows the next
  run at the expected Dhaka time. Also note `Sun..Thu` is invalid
  systemd syntax (weekday ranges run Mon..Sun, no wrap) — the shipped
  timer uses `Mon..Thu,Sun`, the same Sun–Thu set. Validate any edit
  with `systemd-analyze calendar '<spec>'` before installing.
- **Dhaka has no DST** (UTC+6 year-round), so conversions never drift —
  but a scheduler host in a DST country without an explicit Dhaka zone
  will drift twice a year. Always pin the zone, never "server local".
- **"Tomorrow" is computed in Asia/Dhaka** by the job itself, regardless
  of host TZ. A mis-zoned scheduler therefore fetches the right date at
  the wrong hour (too early = lists not published yet; too late = after
  the hearing morning). The date being right does not mean the schedule is.

## Checklist before enabling live notifications

Do not set `NOTIFY_DRY_RUN=0` until every box is checked:

- [ ] Scheduler proven in dry-run for at least one full court day; log
      lines show `"dry_run":true` with sane due counts, no exit 1s
- [ ] Provider configured per `docs/legal/NOTIFICATION_PROVIDERS.md`
      (WhatsApp template approved / SMS sender ID registered), secrets
      only in the scheduler env file / Render dashboard, never in repo
- [ ] Test send to a chamber-owned number received and correctly worded
      (BN/EN as intended), including opt-out/quiet-hours behaviour if any
- [ ] Recipient data spot-checked: client phone numbers in the right
      format, no test/seed tenants with real numbers in the queue
- [ ] Queue inspected for stale backlog — going live will send everything
      due, including old reminders; clear or expire them first
- [ ] `NOTIFY_DRY_RUN=0` **and** `MINDCRM_NOTIFICATION_DRY_RUN=false` set
      together (worker flag falls back to the latter; keep them aligned),
      in the scheduler env only — not committed, not in the web service
      unless deliberately intended
- [ ] First live runs watched: exit codes, `sent` counts, provider
      delivery receipts, and `GET /legal/health` back to `ok`
- [ ] Someone owns the exit-2 / failed-notification follow-up, and knows
      the emergency stop above

## Bench labels and permission caveats

- Bench selection defaults live in code (`MINDCRM_AD_COURT_IDS` /
  `MINDCRM_HCD_COURT_IDS` override). Bench IDs and labels change as the
  court reconstitutes benches — verify against the current official
  bench map before a pilot, and treat a bench that suddenly returns zero
  entries as a mapping problem until proven otherwise.
- Automated fetching of Supreme Court cause lists for commercial use
  needs the site's terms/robots review and any required written
  permission first (open item in `backend/CAUSE_LIST.md` and the
  deployment runbook). Keep the polite default delay (1000 ms between
  bench fetches); do not lower it or parallelise to "speed up" evenings.
- Matches are an aid, not the record: exact/connected matches auto-list,
  fuzzy matches wait in the Confirm queue, and every match should be
  verified against the official list/order sheet before acting on it.
