# Legal logic — retainer ledger, deadlines, hearing outcomes, case health

Migration `db/037_legal_logic.sql`, module `src/legal-logic.ts`,
tests `tests/legal-logic.test.cjs`. Depends on 032 (legal core),
034 (checklist/outbox/board) and 035 (case documents) only — **independent
of the 036 edition draft**, applies before or after it. Additive only;
no existing table is altered.

| Table | Purpose |
|---|---|
| `legal_retainer_accounts` | Locked trust balance per client+currency, `balance>=0`, unique `(tenant,party,currency)` |
| `legal_retainer_entries` | Immutable ledger: `deposit`/`apply`/`refund`, `balance_after`, method cash/bank/cheque, case/invoice/payment links, idempotency key |
| `legal_deadline_templates` | Chamber rules: court system / case-type pattern + event + days + warn/critical thresholds |
| `legal_deadlines` | Computed instances per case; unique `(tenant,case,template,event_date)` makes generation idempotent |
| `legal_hearing_outcomes` | One record per hearing result, linking diary entry, next diary entry, order, notification draft |

All five: composite FKs, RLS enabled+forced with `tenant_scope`, runtime
grants (ledger entries and outcomes are SELECT+INSERT only — append-only).

## Permissions
- Retainer: every function `legal:fees`; movements also `legal:write`.
  Money is owner-visible, same as legal.ts/chamber.ts/legal-billing.ts.
- Deadlines/outcomes/health reads: `legal:read`; writes `legal:write`.
- Health score is fee-blind when the caller lacks `legal:fees`
  (fee deduction skipped, `fee_due` omitted from the response).
- Every write audits: `legal.retainer.deposit|apply|refund`,
  `legal.deadline.create|done|waived|open`,
  `legal.deadline_template.create`, `legal.hearing.outcome`
  (entity `legal_cases`, so the case timeline shows it).

## 1) Retainer / trust ledger
Client money held before it is earned. Integer cents internally
(`moneyToCents`/`centsToMoney`, exported pure), decimal strings at edges.
The account row is locked `FOR UPDATE` on every movement, so concurrent
apply/refund cannot overdraw; overdraw is rejected before any row is
created. `idempotency_key` replays return the prior entry
(`idempotent_replay:true`); reuse with a different amount/kind/client is
a conflict.

- `retainerDeposit(c, clientId, {amount, method, external_reference?,
  currency='BDT', case_id?, note?, idempotency_key?})`
- `retainerRefund(c, clientId, {amount, method, external_reference?,
  currency?, note?, idempotency_key?})` — cash/bank/cheque only.
- `retainerApply(c, clientId, {invoice_id, amount?, currency?, note?,
  idempotency_key?})` — amount defaults to invoice outstanding. Invoice
  must be an issued case invoice (`legal_case_documents`) belonging to
  this client in the same currency. Creates a real payment
  (method `retainer`, `RC-…` numbering) and allocates via
  `allocate_payment()`, increments the case `fee_received` cache, then
  debits the trust balance — `invoice_balances` stays the single source
  of truth, exactly like `recordCasePayment`.
- `retainerStatement(c, clientId, {limit?})` — accounts, deposited/
  applied/refunded totals per currency, entries with invoice number,
  case ref, recorder.

## 2) Deadline rules engine
Pure: `computeDueDate(eventDate, days)`, `addDays`, `daysBetween`,
`escalationLevel(due, today, warnDays, criticalDays)` →
`ok|warn|critical|overdue`, `templateMatches(template, courtSystem,
caseType)` (pattern is a case-insensitive substring of `case_type`).

`BUILTIN_DEADLINE_TEMPLATES` are **starter rules only** (appeal prep 30d
after judgment, review/revision prep 30d after order, written-statement
prep 30d after service in Judge Court, certified copy 7d, file review
14d after filing). They are not legal advice — counsel must verify
limitation periods; a chamber template with the same label overrides the
built-in.

- `listDeadlineTemplates(c)` — chamber + builtin, with the counsel note.
- `createDeadlineTemplate(c, {label, court_system?, case_type_pattern?,
  event_kind, days, warn_days=7, critical_days=2, active=true})`
  (`critical_days<=warn_days` enforced).
- `generateCaseDeadlines(c, caseId, {event_kind, event_date,
  include_builtin=true})` — matching templates → instances; re-running
  the same event creates nothing (`skipped` explains why).
- `createCaseDeadline(c, caseId, {label, event_kind='custom', event_date,
  due_date?|days?, warn_days?, critical_days?, note?})` — manual one-off.
- `listCaseDeadlines(c, caseId)` — with `days_left` + `escalation`.
- `updateDeadlineStatus(c, deadlineId, {status: open|done|waived, note?})`.
- `deadlinesNeedingAttention(c, {horizon_days=30})` — chamber-wide open
  deadlines at warn or worse on running cases, overdue→critical→warn,
  with counts. Dates are tenant-timezone "today".

## 3) Hearing outcome workflow
`recordHearingOutcome(c, caseId, {outcome, hearing_date=today,
diary_entry_id?, next_date?, next_purpose?, order_type?,
order_expires_on?, order_runs_till_next_date?, dispose_reason?, note?,
notify_client=true, lang?, channel?})` — one transaction:
1. closes the diary entry (given id, else the case's open entry that date),
2. `adjourned` (requires `next_date`) / any outcome with `next_date`:
   creates the next diary entry and moves case `next_date`/`next_purpose`,
3. `order` (requires `order_expires_on` or runs-till-next-date): creates
   `legal_orders` relief with expiry,
4. `disposed` (no `next_date` allowed): status/disposed_on/reason set,
   next date cleared; recording an outcome on a disposed case conflicts,
5. client notification **draft** via chamber `createNotification`
   (kind `general`, never auto-sent; skipped silently with no contact
   on file or `tell_client=false`),
6. outcome row + `legal.hearing.outcome` audit on the case.
`listHearingOutcomes(c, caseId)` — history with recorder name.

## 4) Case health score
Pure `caseHealthScore(input)` → `{score 0–100, grade
healthy|watch|at_risk|critical, reasons[{code,points,detail}]}` worst
first. Deductions: docs missing (8 each, cap 25), no next date 25,
next date passed 25, hearing ≤1 day with docs missing 10, fee due
10/20 by share of agreed (fee-visible callers only), no activity 15 /
stale >30d 15 / >14d 8, overdue deadlines 15 each (cap 30), order
expiring ≤3d 12 / expired 20, no handler 10. Disposed = 100.
- `caseHealth(c, caseId)` — signals from `legal_case_board` + open
  overdue deadlines + last activity (audit/notifications/outcomes).
- `chamberCaseHealth(c, {limit=100})` — running cases worst-first with
  grade counts.

## Routes to register (parent wiring — not done here)
In `main.ts`, import `* as legalLogic from './legal-logic'` and add
**before** the generic `legal/:resource` routes:

```ts
@Post('legal/clients/:id/retainer/deposit') … legalLogic.retainerDeposit(c,parse(uuid,id),b)
@Post('legal/clients/:id/retainer/refund')  … legalLogic.retainerRefund(c,parse(uuid,id),b)
@Post('legal/clients/:id/retainer/apply')   … legalLogic.retainerApply(c,parse(uuid,id),b)
@Get('legal/clients/:id/retainer')          … legalLogic.retainerStatement(c,parse(uuid,id),q)
@Get('legal/deadline-templates')            … legalLogic.listDeadlineTemplates(c)
@Post('legal/deadline-templates')           … legalLogic.createDeadlineTemplate(c,b)
@Post('legal/cases/:id/deadlines/generate') … legalLogic.generateCaseDeadlines(c,parse(uuid,id),b)
@Post('legal/cases/:id/deadlines')          … legalLogic.createCaseDeadline(c,parse(uuid,id),b)
@Get('legal/cases/:id/deadlines')           … legalLogic.listCaseDeadlines(c,parse(uuid,id))
@Patch('legal/deadlines/:id')               … legalLogic.updateDeadlineStatus(c,parse(uuid,id),b)
@Get('legal/deadlines/attention')           … legalLogic.deadlinesNeedingAttention(c,q)
@Post('legal/cases/:id/hearing-outcome')    … legalLogic.recordHearingOutcome(c,parse(uuid,id),b)
@Get('legal/cases/:id/hearing-outcomes')    … legalLogic.listHearingOutcomes(c,parse(uuid,id))
@Get('legal/cases/:id/health')              … legalLogic.caseHealth(c,parse(uuid,id))
@Get('legal/case-health')                   … legalLogic.chamberCaseHealth(c,q)
```
(each wrapped in the usual `transaction(a,t,c=>…)`; `legal/deadlines/attention`
and `legal/case-health` must precede `legal/:resource`.)

## Verification (2026-12-14)
- `tsc --noEmit` clean; `tests/legal-logic.test.cjs` 11/11 (pure money/
  deadline/escalation/template/health + migration/gate assertions).
- Postgres 16 smoke in a rolled-back transaction on the seed chamber
  (Writ Petition 4521/2026): 037 applied (5 tables); deposit 80,000 →
  replay idempotent → refund 90,000 rejected; invoice 50,000 created on
  the case, retainer apply 30,000 → balance 50,000, invoice outstanding
  20,000, payment `RC-2026-12-100001` method `retainer`,
  `fee_received` +30,000; apply 25,000 rejected (exceeds outstanding);
  cheque refund 10,000 → balance 40,000; statement totals
  80k/30k/10k. Chamber template (10d after order, writ) + built-in
  generated due 2026-12-11 overdue / 2026-12-31 ok; regeneration created
  0; attention counts overdue 1. Adjourned outcome → next date
  2027-01-10 + WhatsApp draft; order outcome → stay expiring
  2026-12-17; disposed → status disposed, next date cleared, second
  outcome rejected. Case health 55 at_risk (deadline overdue, order
  expiring, fee due, docs missing). RLS: runtime role saw 0 retainer
  entries without tenant context, 3 with it. Rollback verified: no 037
  tables, seed fee/next_date untouched.
- Smoke caught and fixed: pg returns `date` columns as JS `Date`;
  `isoDate()` normalizes every DB date read in this module.
- Unverified: HTTP layer (routes above not registered, per scope);
  concurrent apply/refund contention (lock design reviewed, not
  load-tested); built-in deadline periods need counsel review before
  operational reliance.
