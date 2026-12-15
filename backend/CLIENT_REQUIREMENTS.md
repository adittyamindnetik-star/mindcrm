# Client Requirements (migration 041)

Showcase feedback round, 2026-12-15. Additive backend; routes below are
**not registered** in `main.ts` yet — parent wires them (before generic
`legal/:resource`).

## Naming: Counsel, not Handler
UI label only. `legal_cases.responsible_id` (and matters) **is** the counsel;
API responses alias `display_name counsel`. No column rename, no data change.

## What was built
- **Per-client expenses** `legal_client_expenses`: court fee / certified copy /
  process / travel / filing / expert / other, per client + optional case,
  billable/reimbursed, cash/bank/cheque/online. All `legal:fees` gated.
- **HR**: `hr_staff_profiles` (designation/department/type/status),
  `hr_attendance` (one row per member/day, upsert), `hr_leave_requests`
  (pending → approved/rejected/cancelled), summary counts.
- **Who has what work pending**: `workPendingByPerson` — per counsel: running
  cases, next actions, open/overdue deadlines, missing docs, open tasks,
  upcoming meetings, fee due (fees-gated column).
- **Deadlines for all**: `deadlinesAll` over `legal_deadlines` (037) with
  counsel/client/category, filter status/counsel/due_before.
- **Meeting appointments**: `legal_meetings` per client (+case/counsel),
  in-person/phone/video, reminder draft created in `legal_notifications`
  outbox (never auto-sent).
- **Archive section**: `archived_at/by/reason` on cases, paper files,
  documents; `archiveList` + counts. Archiving a case sets category=archive;
  unarchiving returns it to active.
- **Case category**: `legal_cases.category` =
  `active | archive | corporate | advisory` (default active), consistency
  check with `archived_at`. `casesByCategory` lists each.
- **Client dashboard (portal)**: `legal_client_portal_dashboard(token_hash)`
  SECURITY DEFINER function + `clientPortalDashboard(db, rawToken)` hashing
  the raw token. Returns only that client's `tell_client` cases (all
  categories), payments, expenses, meetings, history, fee/expense due.
  Revoked/expired/unknown token → null → 404.
- **Online payment gateway**: `legal_online_payment_intents` +
  provider abstraction `sslcommerz | bkash | card | manual`.
  Initiation returns redirect endpoint + required env names, **no credentials
  in code/DB**. Webhook result verifies HMAC-SHA256 signature against
  `<PROVIDER>_WEBHOOK_SECRET` when configured; without a secret only a
  `legal:fees` user can confirm manually. Manual fallback: cash/bank/cheque
  through existing billing. Paid intent should then create the real payment
  via `legal-billing.recordCasePayment` and link `payment_id` (host step).
- **File summary**: `buildFileSummary` / `caseFileSummary` — deterministic
  from records: work done (hearing outcomes), docs ready/missing, next steps,
  risks (missing docs, no date, no counsel, overdue deadlines, fee due).
  Labeled "not AI legal analysis" in every payload.
- **Client history detailed**: `clientHistoryDetailed` — client, all cases
  with counsel/category, unified timeline (case opened, hearings, outcomes,
  meetings, notifications; payments+expenses only with `legal:fees`).

All new tables: composite tenant FKs, RLS enabled+forced `tenant_scope`,
runtime grants SELECT/INSERT/UPDATE, audit events on writes.

## Routes to register (parent)
```
POST   legal/clients/:id/expenses            createClientExpense
GET    legal/clients/:id/expenses            listClientExpenses
PATCH  legal/expenses/:id                    updateClientExpense
GET    legal/expenses/totals                 clientExpenseTotals
POST   legal/hr/staff                        upsertStaffProfile
GET    legal/hr/staff                        listStaff
POST   legal/hr/attendance                   recordAttendance
GET    legal/hr/attendance                   listAttendance
POST   legal/hr/leave                        requestLeave
PATCH  legal/hr/leave/:id                    decideLeave
GET    legal/hr/summary                      hrSummary
GET    legal/work-pending                    workPendingByPerson
GET    legal/deadlines/all                   deadlinesAll
POST   legal/clients/:id/meetings            createMeeting
GET    legal/meetings                        listMeetings
PATCH  legal/meetings/:id                    updateMeeting
PATCH  legal/cases/:id/category              setCaseCategory
POST   legal/archive/:kind/:id               archiveItem (kind=case|file|document)
GET    legal/archive                         archiveList
GET    legal/cases/by-category/:category     casesByCategory
GET    legal/portal/dashboard                clientPortalDashboard(pool, token)
POST   legal/clients/:id/online-payments     createOnlinePaymentIntent
POST   legal/online-payments/result          recordGatewayResult
GET    legal/cases/:id/file-summary          caseFileSummary
GET    legal/clients/:id/history-detailed    clientHistoryDetailed
```
Portal route is public/token-scoped (no Supabase JWT, no workspace header);
all others go through `transaction()` like existing legal routes.

## Env (only when gateway goes live)
`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_WEBHOOK_SECRET`,
`BKASH_APP_KEY/SECRET/USERNAME/PASSWORD`, `BKASH_WEBHOOK_SECRET`,
`CARD_GATEWAY_KEY`, `CARD_GATEWAY_WEBHOOK_SECRET`. None required to run.

## Verification
- `tsc --noEmit` clean; `tests/client-requirements.test.cjs` pure-function +
  migration/source checks.
- Postgres smoke: see parent report (migration applied in rollback txn where
  available).
- Unverified: live gateway calls/webhooks, portal HTTP layer, UI wiring.
