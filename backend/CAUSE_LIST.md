# Supreme Court cause-list ingest (MindCRM Legal)

MVP built 2026-12-14. Status: fetcher + parser + matcher + schema + probe
are in place and verified against the live official site (see "Probe"
below). Routes/UI/job wiring is **not** done yet — integration steps at the
bottom. Nothing here is deployed.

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
HCD court_id is per bench (~50–65 benches/day); the full enumeration still
needs a maintained court_id → courtroom/bench mapping (TODO below).
`result=1` includes the Result column; results are free text with typos —
store raw, never treat as structured truth.

## Files

- `db/033_cause_list.sql` — `cause_list_fetch_runs`, `cause_list_entries`
  (global, RLS permissive for runtime role; writes are job-only by
  convention), `cause_list_matches` (tenant-scoped, RLS `tenant_scope`,
  FK to `legal_cases`/`legal_diary_entries`/`members`). Entries dedupe on
  `entry_hash` (sha256 of division|court|date|serial|case cell|parties), so
  re-fetching an unchanged list upserts and only bumps `last_seen_at`.
- `src/cause-list.ts` — no new dependencies (global `fetch`, `node:crypto`).
  Exports `causeListUrl`, `fetchCauseListPage`, `fetchAndParse`,
  `parseCauseListHtml`, `parseCaseRef`, `parseConnectedRefs`,
  `expandNumberList`, `normalizeCaseType` + `CASE_TYPE_ALIASES`,
  `identityFromLegalCase`, `matchEntries`, `partySimilarity`.
  Not imported by `main.ts` yet.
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
Migration 033 has **not** been run against a live PostgreSQL yet.

## Schedule (evening job design)

Next day's lists usually publish the evening before a sitting day
(Sun–Thu outside vacation). Planned job, Asia/Dhaka:

- 17:00 / 19:00 / 21:00 / 23:00 — fetch tomorrow for all known court_ids;
  skip benches whose `raw_sha256` is unchanged (`status='unchanged'`);
  after each round, run `matchEntries` per tenant and alert new
  exact/connected matches (evening digest + per-case notice).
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
- [ ] Run migration 033 on a disposable PostgreSQL and add smoke coverage.

## Integration steps (routes/UI, not done tonight)

1. Job entry point (e.g. `src/jobs.ts` mode or a cron-invoked script):
   for each court_id, `fetchAndParse` → insert `cause_list_fetch_runs` row
   → upsert entries on `entry_hash` conflict → per tenant, load running
   appellate/high_court `legal_cases`, `identityFromLegalCase`,
   `matchEntries`, insert matches (`exact`/`connected` → `auto_matched`,
   `fuzzy` → `pending`, `ON CONFLICT (tenant_id,entry_id,case_id) DO NOTHING`).
2. On auto-match/confirm: create `legal_diary_entries` row
   (`source='listed'`, entry_date=list_date, purpose=heading) and set
   `legal_cases.next_date`/`next_purpose`; store its id in
   `cause_list_matches.diary_entry_id`.
3. API routes (legal permission): browse entries by date/division/court,
   cross-bench search (type+number+year, party), "my cases only" filter,
   Confirm queue list + confirm/reject (sets `decided_by`/`decided_at`).
4. UI: Court lists section (browse + search + Confirm queue), match badge
   on case detail, Today widget for tomorrow's listed cases, print day list.
5. Alerts: evening digest + morning reminder via existing notification
   path; include bench, heading, serial, and the official-list link +
   disclaimer.
