# Subscription (draft design)

Status: **draft, not wired**. `db/038_subscription.sql` is a DRAFT migration
(do not run in production until reviewed, same rule as `036_edition.sql`),
`src/subscription.ts` is pure logic with no DB or route registration, and no
existing file was changed. Pricing is **TBD by owner** — seeded plans carry
`price_amount 0` meaning "not priced yet", not free and not a market price.

## What exists already (read before building on this)

- `mindcrm.platform_subscriptions` (migration 016) is the platform
  operator's contract record: plan `trial/starter/professional/enterprise`,
  state, period, reference. The runtime role can only `SELECT` it; the
  operator changes it via `db/platform_change_plan.sql` / platform API.
- `GET /subscription` already exists (`commercial.subscription`) and serves
  that table. Do not register a second `GET subscription` route.
- `mindcrm.workspace_editions` (036, also draft) stores the workspace's
  chamber/trading/both preference. 038 does not depend on it.

**Open decision for the owner/parent before 038 runs:** keep
`platform_subscriptions` as the operator contract and add 038 as the
tenant-visible plan/seat/payment layer, or consolidate into one table.
Running both as competing sources of truth will drift. This draft assumes
the first option and touches neither 016 nor 036.

## Data model (038)

- `subscription_plans` — global catalog (not tenant-scoped): `code`, `name`,
  `edition` (`chamber|trading|both`), `seat_limit` (0 = unlimited),
  `trial_days`, `features` jsonb flat map `{feature: true}`,
  `price_amount` numeric + `currency` (default BDT), `billing_period`
  (`monthly|yearly`), `active`. RLS enabled+forced with a read-only catalog
  policy; runtime gets `SELECT` only, plan changes are operator/migration
  work. Seeded starters: `chamber_starter` (5 seats), `trading_starter`
  (5), `both_starter` (10), 14-day trial, price 0/TBD. Seat limits and
  trial length are placeholders to confirm.
- `tenant_subscriptions` — one live row per tenant (partial unique index on
  `trial|active|past_due|suspended`; cancelled rows kept as history):
  `plan_code` FK, `status`
  (`trial|active|past_due|suspended|cancelled`), inclusive
  `trial_ends_on`, `current_period_start/end`, `seats_used` display cache
  (source of truth is the live count of active `members`),
  `activated_by` (composite FK to `members(tenant_id,id)`, nullable) +
  `activated_by_label` for platform-operator activations,
  `activation_method` (`cash|bank|cheque`) + `activation_ref` (required
  for bank/cheque by CHECK), `cancelled_at`, `version`. RLS tenant-scoped;
  runtime `SELECT,INSERT,UPDATE`, no DELETE.
- `subscription_payments` — append-only manual payment ledger:
  `subscription_id` composite FK, `amount > 0`, `currency`, `method`
  (`cash|bank|cheque` only — no wire, no bKash, no gateway), `reference`
  (cheque number / bank reference, required unless cash), `received_on`,
  covered `period_start/end`, `invoice_document_id` nullable composite FK
  to `documents(tenant_id,id)` (PK verified in 001), `recorded_by` +
  label, `note`, `idempotency_key` (unique per tenant when present).
  RLS tenant-scoped; runtime `SELECT,INSERT` only — corrections are new
  rows, never edits.

## Pure logic (`src/subscription.ts`)

Deterministic ISO calendar dates (`YYYY-MM-DD`, `''` = none), end dates
inclusive, no timezone math. Exported: `trialEndsOn`, `trialDaysLeft`
(signed; 0 on last day, null if unrecorded), `subscriptionState`
(stored status + dates + `graceDays` param, default 7 → derived
`trial|active|grace|past_due|suspended|cancelled` with `access` flag;
suspended/cancelled overrides always win), `seatLimitCheck`, `canAddSeat`,
`planFeatureGate` (strict boolean, no wildcard), `editionAllows`
(`both` plan covers any workspace; `both` workspace needs a `both` plan),
`validateManualActivation` (returns `{ok, errors, method, reference}`;
reference required for bank/cheque; amount decimal string > 0, max 2dp),
`computeRenewalPeriod` (renewing early stacks from the day after current
period end; renewing late restarts today; month-end clamps), plus
`normalizeEdition`, `normalizePaymentMethod`, `addDays`, `daysBetween`.

## Manual activation flow (the intended product flow)

1. Tenant signs up / is provisioned → `tenant_subscriptions` row in
   `trial` with `trial_ends_on = trialEndsOn(start, plan.trial_days)`.
   Access via `subscriptionState`; UI shows `trialDaysLeft`.
2. Client pays **offline**: cash, bank transfer/deposit, or cheque.
   Nothing in the app collects money.
3. Admin verifies receipt (cheque cleared / bank credit seen / cash in
   hand), then activates: `validateManualActivation` → insert
   `subscription_payments` row (method + reference + amount + covered
   period from `computeRenewalPeriod`) → update `tenant_subscriptions`
   to `active` with period, `activation_method/ref`, `activated_by(_label)`.
   Do both writes in one transaction, guarded by `version`.
4. Invoice through the **existing commercial engine**: create a
   `documents` row kind `invoice` (existing numbering/line/payment flow,
   same as legal billing in 035) and store its id in
   `subscription_payments.invoice_document_id`. Note the invoice lives in
   the tenant's own workspace documents; if the operator wants invoices in
   an operator-owned tenant instead, that is a parent decision — the FK
   forces same-tenant either way.
5. Renewal repeats steps 2–4; early renewal stacks, late renewal restarts
   (see `computeRenewalPeriod`). Seat checks (`canAddSeat` against live
   active-member count) run when inviting/activating members; feature and
   edition gates run server-side per route, never UI-only.
6. Expiry: derived state goes `grace` (access kept, default 7 days) then
   `past_due` (access off). A sweep job or admin action persists stored
   status transitions and sends reminders through the existing
   notification outbox — neither is built here.

## Routes for the parent to register later (NOT built)

Names avoid colliding with the existing `GET /subscription`; the parent
may instead extend that handler to merge platform + tenant views.

- `GET subscription/plans` — active catalog (any authenticated member).
- `GET subscription/current` — tenant's subscription + derived state,
  days left, seat usage vs limit, plan features.
- `POST subscription/activate` — admin/operator only; body plan_code,
  method, reference, amount, idempotency_key; runs flow step 3 (+4).
- `POST subscription/renew` — same body; stacks or restarts period.
- `GET subscription/payments` — tenant's payment ledger (admin-visible).
- `POST subscription/suspend` / `resume` / `cancel` — admin/operator
  only, version-guarded, audit-logged.
- Enforcement hooks (not routes): seat check on member invite/activate;
  `subscriptionState().access` + `editionAllows` + `planFeatureGate`
  checks in route guards. Suggested permissions: `subscription:read` for
  members, activation/suspension restricted to workspace owner or platform
  operator — final call is the parent's, consistent with existing roles.

## Explicitly NOT built

- No payment gateway, card, bKash, wire, or online checkout of any kind.
- No auto-renew, stored payment instruments, proration, refunds, or
  dunning/retry logic. Renewal is manual payment + manual activation.
- No routes, DB functions, sweep job, reminder sending, or UI.
- No prices: owner sets BDT prices, seat limits, and trial length before
  launch; until then `price_amount 0` must not be shown to clients as a
  price.
- No migration run, backfill, or change to `platform_subscriptions`,
  `workspace_editions`, or any existing file.

## Verification

- `node --test tests/subscription.test.cjs` from `backend/` — pure-logic
  behaviour (trial/grace/seats/features/edition/manual-activation/renewal)
  plus migration source assertions (draft header, RLS, grants, composite
  FKs, cash/bank/cheque only, price-0 seed).
- `npx tsc --noEmit` — `src/subscription.ts` checks clean under strict TS
  while remaining plain-JS executable for the vm test style (same approach
  as `src/edition.ts`).
- The migration itself has **not** been executed against a database; first
  run should be on a throwaway Postgres with 001–037 applied, as migration
  owner, after the `platform_subscriptions` decision above.
