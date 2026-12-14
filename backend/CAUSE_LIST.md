# Supreme Court cause-list ingest (MindCRM Legal)

MVP built 2026-12-14; ingest + matching + API + evening job wired the same
night. Fetcher/parser verified against the live official site (see "Probe"
below); store/match/confirm verified against a real PostgreSQL 16 with
migrations 001-033 applied (exact auto-match + listed diary, fuzzy Confirm
queue, confirm/reject, unchanged-page skip). UI wiring and alert sending are
still to do. Nothing here is deployed.

## What it does

Bangladesh Supreme Court publishes daily cause lists as HTML on
supremecourt.gov.bd (no public API). We fetch each bench's list, parse rows
into `mindcrm.cause_list_entries` (global public data), and match them
against each tenant's running `legal_cases`:

- **Exact** — division + canonical case type + number + year + qualifier →
  `cause_list_matches` tier `exact`, status `auto_matched`, alertable
  (bench, heading, serial/item no.).
- **Connected** — the tenant's case appears in a "With C.P.2737-38/26"
  connected list → tier `connected`, auto-matched, labelled as connected.
- **Fuzzy** — number/year match with a different type or qualifier, or a
  no-number (In re / Tender) matter with strong party-name similarity →
  tier `fuzzy`, status `pending` in the **Confirm queue**. Fuzzy matches
  never auto-alert; a human confirms/rejects, and rejected pairs are kept
  so they are never re-proposed.

Judge Court / tribunal auto-matching is out of scope (separate lower-court
system, unreliable coverage) — those dates stay manual in the diary.

## Sources

| Division | URL pattern |
|---|---|
| Appellate | `https://www.supremecourt.gov.bd/web/cause_list_print_app.php?div_id=1&court_id={id}&date1=DD/MM/YYYY&result=1` |
| High Court | `https://supremecourt.gov.bd/cl/cause_list.php?court_id={id}&date1=DD/MM/YYYY` |

Known AD court_ids: 1, 4, 89, 126 (`AD_COURT_IDS` in `src/cause-list.ts`).
HCD court_id is per bench (~50–65 benches/day) with no official index, so
discovery scans a configurable id list (`benchConfig()`): default HCD
`1-70`, override with `MINDCRM_HCD_COURT_IDS="1,2,5,16,20-40"` and
`MINDCRM_AD_COURT_IDS="1,4,89,126"`. Bench labels are placeholders
("label TBC"); the court/bench label parsed from each page is stored on
entries and shown to users. A maintained court_id → courtroom mapping is
still TODO below.
`result=1` includes the Result column; results are free text with typos —
store raw, never treat as structured truth.

## Files

- `db/033_cause_list.sql` — `cause_list_fetch_runs`, `cause_list_entries`
  (global, RLS permissive for runtime role; writes are job-only by
  convention), `cause_list_matches` (tenant-scoped, RLS `tenant_scope`,
  FK to `legal_cases`/`legal_diary_entries`/`members`). Entries dedupe on
  `entry_hash` (sha256 of division|court|date|serial|case cell|parties), so
  re-fetching an unchanged list upserts and only bumps `last_seen_at`.
- `src/cause-list.ts` — parser/matcher plus bench enumeration
  (`benchConfig`, `parseCourtIds`), ingest (`fetchBenches`, `ingestFetched`,
  `runIngestJob`: fetch runs + entry upsert on `entry_hash`, per-tenant
  matching, `listed` diary creation, forward-only `next_date`), and API
  handlers (`confirmQueue`, `decideConfirm`, `listedToday`, `runRoute`).
- `scripts/cause-list-job.cjs` — cron one-shot evening job (below).
- `tests/cause-list.test.cjs` — enumeration/matching/route/permission tests.
- `scripts/cause-list-probe.cjs` — standalone live probe (mirrors the
  parser; keep in sync). Sequential requests, 1.5s apart, identifying
  user-agent, HTML cached in `/tmp/mindcrm-cause-list-cache`.

## Probe (verified live, 2026-12-14)

```
node scripts/cause-list-probe.cjs --date 2026-12-14
appellate  court_id=1   HTTP 200, 374,979 bytes, 330 entries
  (329 with case number, 1 no-number; Civil Petition=209,
   Criminal Petition=69, Contempt Petition=28, Criminal Misc Petition=14,
   Civil Misc Petition=9; headings FOR ORDER / FOR HEARING /
   AGAINST JUDGMENT; 19 entries carry 36 connected refs)
high_court court_id=16  HTTP 200, 589,937 bytes, 611 entries
  (140 with case number: Criminal Misc=133, Criminal Appeal=6,
   Criminal Revision=1; 471 In re/Tender no-number rows;
   Annex Building Court No. 5)
```

Matcher smoke test on the same cached pages: exact match for
`C.P. 3839/2018` (alias → civil petition), fuzzy for the same number/year
under a different type, connected match via `With Crl.P.1021/26`.
TypeScript: `tsc --strict --noEmit` passes for `src/cause-list.ts`
(with a node-types stub; project `node_modules` was not installed).
Migration 033 has since been applied on PostgreSQL 16 (001-033) and the
ingest/match/confirm flow smoke-tested against it with a synthetic bench
page (exact + 2 fuzzy, diary creation, unchanged re-run).

## Schedule (evening job)

Next day's lists usually publish the evening before a sitting day
(Sun–Thu outside vacation). `scripts/cause-list-job.cjs` (after
`npm run build`, with `DATABASE_URL` for the runtime role) fetches
tomorrow (Asia/Dhaka) once for all configured benches — sequential,
1s polite delay by default (`--delay-ms`, `--date` overrides) — stores
entries/fetch runs (unchanged pages skipped by `raw_sha256`), then matches
every active tenant in its own transaction. Suggested cron (Asia/Dhaka):
`0 17,19,21,23 * * 0-4`. Re-runs are idempotent; rejected/confirmed
decisions are never resurrected. `--dry-run` validates config and prints
the plan (date, bench ids, delay) as JSON with no fetch and no DB writes.
Output is one structured JSON line; exit codes: 0 clean, 2 partial
(some benches/tenants failed — safe to re-run same evening), 1 config/DB
failure. Alert sending (evening digest) is not
built yet — matches carry `alerted_at` for when it is.
- 13:00 / 16:00 / 19:00 on the sitting day — re-fetch today to capture
  the Result column; update `result_raw`, notify on change.
- Politeness: ~1 request/sec max, identifying user-agent with contact,
  cache, exponential backoff, stop on repeated 5xx. ~65 pages/round is
  trivial load; do not poll every few minutes.
- Dedupe alerts by (case_id, list_date, court_id, serial_no);
  `cause_list_matches.alerted_at` records sending.

## Disclaimer / legal posture

Show wherever matches are displayed, and link each match to the official
list (`source_url`):

> Cause-list information is taken from lists published on the official
> Supreme Court of Bangladesh website (supremecourt.gov.bd). MindCRM is
> not affiliated with the Supreme Court or the Judiciary. Lists can change
> (supplementary/revised lists) and may contain errors — always confirm
> against the official publication and the order sheet before acting.

## TODO before commercial launch

- [ ] Check `robots.txt` and any site terms directly on supremecourt.gov.bd
      (not verified yet — do not assume permission).
- [ ] Seek written permission / no-objection from Supreme Court ICT /
      Registrar for automated reading at commercial scale.
- [ ] Enumerate and maintain HCD court_id → building/courtroom/bench
      mapping; re-check each term/vacation (benches are reconstituted).
- [ ] Dedicated DB role for the ingest job; tighten the permissive RLS
      policy on `cause_list_entries`/`cause_list_fetch_runs` to job-write,
      tenant-read.
- [ ] Parser hardening + alerting on layout change (entry count drops to
      zero on a sitting day = page changed or bench not sitting).
- [ ] Privacy review for criminal-matter party names in search/notifications.
- [x] Run migration 033 on a disposable PostgreSQL and smoke-test ingest.

## API (wired in main.ts)

- `GET /v1/legal/cause-list/confirm` (`legal:read`) — pending fuzzy queue
  with entry + our-case + client context, disclaimer included.
- `POST /v1/legal/cause-list/confirm/:id` (`legal:write`)
  `{decision:'confirm'|'reject'}` — sets `decided_by`/`decided_at`; confirm
  creates the `listed` diary entry and moves `next_date` forward.
- `GET /v1/legal/cause-list/today?date=` (`legal:read`) — my listed cases
  (auto_matched/confirmed) for the date (default tenant today) + pending count.
- `POST /v1/legal/cause-list/run` (Admin only)
  `{date?,division?,court_ids?,delay_ms?}` — manual ingest for one tenant;
  fetching happens outside the DB transaction, store+match inside it.
  Default date is tomorrow in the tenant timezone.

## Still to do

1. UI: Court lists section (Confirm queue, listed-today widget, match badge
   on case detail, print day list), browse/search entries across benches.
2. Alerts: evening digest + morning reminder; include bench, heading,
   serial, official-list link + disclaimer; stamp `alerted_at`.
3. Result-column re-fetch on the sitting day; supplementary-list handling.
