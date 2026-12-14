# Legal reports, court diary, client history — backend

Module `src/legal-reports.ts` (read-only; no migration). Built on 032 legal
register, 033 cause-list, 034 chamber ops (`legal_case_board` one-view).
Permissions mirror `legal.ts`/`chamber.ts`: every function needs
`legal:read`; `legal:fees` gates every fee figure — the `fees_aging` report
requires it outright (403 without), other outputs strip fee fields/columns
and omit fee totals. Dates are `YYYY-MM-DD` in the tenant timezone; money is
a decimal string.

## Functions

- `courtDiary(c, {date?, view?, court_system?, handler_id?, client_id?})` —
  court diary specification. `view=day|week|month` (default day; week is
  Sunday–Saturday, the Bangladesh court week; date defaults to tenant
  today). Merges `legal_diary_entries` (manual + cause-list `listed`) with
  running cases whose `next_date` falls in range but have no diary row that
  day (`source='next_date'`), so the printed diary is complete. Returns
  `{date, view, from, to, total, by_source, groups, entries}` where groups
  nest court_system → court/bench → entries; each entry carries case ref,
  parties, client, handler, purpose, physical file no + folder/locker,
  next action, docs missing, next order expiry. Matter diary entries are
  included (court_system null, grouped under `matter`).
- `clientHistory(c, clientId)` — deterministic client history
  summarization (facts only, no AI): client profile, tenure (since earliest
  of client/matter/case record + days), cases by status/court, matters,
  hearings past/upcoming (diary), documents missing (checklist), documents
  register (private docs owner/Admin only), paper files with places,
  notifications + last notification, next hearing, open next actions,
  merged timeline (audit + notifications + diary, newest 50), structured
  `summary` facts and a one-paragraph `summary_text`
  (`summarizeClientHistory`, pure). Fee due only with `legal:fees`.
- `generateReport(c, {kind, from?, to?, court_system?, handler_id?,
  client_id?})` — report generation. Returns
  `{kind, title, from, to, columns:[{key,label}], row_count, rows, totals,
  csv}`; `csv` is `reportCsv(rows, columns)` (pure, RFC-4180 quoting) ready
  for download/print. Kinds:
  - `register` — case register (filing-date range optional), handler,
    bench, locker, docs missing, next action; fee columns gated.
  - `hearings` — diary range (default today → +7 days), listed/manual split.
  - `fees_aging` — `legal:fees` required; due cases aged from case creation
    (no fee-due-date field yet, same basis as `legal.fees`), buckets
    0-30/31-60/61-90/90+ with per-bucket totals (`agingBucket`, pure).
  - `handler_workload` — per member + Unassigned row: running, disposed and
    hearings in range (default last 30 days), needs-date, docs missing,
    next actions due; fee due gated.
  - `orders_expiring` — active bail/stay/injunction-type orders expiring in
    range (default today → +30 days), days left, locker, next hearing.
  - `docs_missing` — required checklist items still missing on running
    cases, waiting days, next hearing; totals items/cases/clients affected.
  - `monthly_practice` — per month (default last 6 months): matters opened,
    cases filed/disposed, hearings, notifications sent; fee agreed gated.
- `clientFileRegister(c, {q?, status?, place?, client_id?, handler_id?,
  date?, limit?, offset?})` — client file management: paper-file register
  (file no, folder/locker place, status in_place/out/missing, client, case,
  handler, next hearing, docs missing), `places` summary (files per
  folder/locker by status), register `totals`, and `pull_list` for `date`
  (default tomorrow): files needed that day (case `next_date` or diary/
  listed entry), grouped `by_place` for the clerk's evening pull.
- `causeListParity(c, {date?})` — LexFlow-parity snapshot from 033 tables:
  my listed cases on the date (auto_matched/confirmed, with bench, heading,
  serial, handler, locker, official `source_url`), match counts by
  status/tier/division, Confirm-queue pressure (pending on date / tomorrow /
  total), entries+benches ingested for date and tomorrow, latest fetch-run
  summary per division/date, and the cause-list disclaimer. Confirm/reject
  actions stay in `cause-list.ts`.

Pure helpers exported for UI/tests: `reportCsv`, `diaryRange`,
`agingBucket`, `summarizeClientHistory`, `REPORT_KINDS`.

## Routes to register in main.ts (integration step, not done here)

```ts
import * as legalReports from './legal-reports';
// inside Api controller, same header pattern as legal routes:
@Get('legal/diary') legalDiary(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.courtDiary(c,q));}
@Get('legal/clients/:id/history') legalClientHistory(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalReports.clientHistory(c,parse(uuid,id)));}
@Get('legal/reports') legalReport(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.generateReport(c,q));}
@Get('legal/file-register') legalFileRegister(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.clientFileRegister(c,q));}
@Get('legal/cause-list/parity') legalCauseParity(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Query() q:Record<string,string>){return transaction(a,t,c=>legalReports.causeListParity(c,q));}
```

Register `legal/diary|reports|file-register` and `legal/cause-list/parity`
**before** the generic `legal/:resource` routes in main.ts, or Nest will
match them as resources (`legal/clients/:id/history` is safe anywhere after
the existing clients routes). For CSV download, the UI can save the `csv`
field from the report response, or a future `?format=csv` route can stream
`reportCsv(rows, columns)` with `Content-Type: text/csv`.

## Verification (2026-12-14)

- `npx tsc --noEmit` clean; `tests/legal-reports.test.cjs` 5/5 (CSV
  quoting, diary ranges incl. leap February, aging boundaries, summary
  text + fee omission, exports/kinds/gates).
- Live smoke against PostgreSQL 16 (migrations 001–034 + smoke seed,
  compiled module with Admin context): month diary 1 entry grouped
  high_court; client history summary correct (1 running case, 1 open
  matter, fee due BDT 50000.00, 1 doc missing); all 7 report kinds returned
  rows/totals/CSV; file register totals + places; pull list for the hearing
  date returned the file under its locker; cause-list parity returned entry
  counts + empty queue. Filtered variants (court/handler/client, week view)
  verified. Fee gating verified in a rolled-back transaction: Member with
  `legal:read` only gets no fee columns/fields in register or history, and
  `fees_aging` is forbidden. Seed data untouched.
- Not verified over HTTP (routes not registered yet; no Supabase auth in
  this environment) and RLS behaviour is inherited from 032–034 policies
  (smoke ran as superuser; runtime-role RLS was verified for 034 earlier).
