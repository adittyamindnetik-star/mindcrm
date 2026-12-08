# MindCRM — production backend architecture

Status: architecture proposal and initial SQL migration; not a deployed or security-audited backend. Preserve the 22 operational UI modules; no Trash interface. Keep the public GitHub Pages demo on synthetic browser-local data. Never connect that public demo to a real customer workspace without authenticated production configuration.

## 1. Stack and deployment
- React + TypeScript frontend (incrementally replace the current static JavaScript UI); Vite, TanStack Query, accessible components, React Hook Form and schema validation.
- NestJS modular monolith, TypeScript, REST + OpenAPI. Start with one deployable API, one worker. Avoid premature microservices.
- PostgreSQL 15+ (managed PostgreSQL or Supabase database); use SQL migrations and a typed query layer such as Kysely. Exact numeric values serialized as decimal strings. Use parameterized queries. Treat initial DDL as draft pending migration testing.
- Managed OIDC identity provider (Supabase Auth or equivalent); API verifies issuer, audience, signature, expiry. Identity is issuer + subject. No shared/default credentials or client-side authorization.
- Redis/BullMQ only when background processing volume warrants it; transactional outbox in PostgreSQL is the authoritative queue boundary.
- S3-compatible private object storage for attachments, versioned PDFs, invoices and quotes; signed short-lived access after record authorization; size/type checks and malware scanning.
- Frontend: Cloudflare Pages or GitHub Pages for static preview. Production API/worker: Railway, Render, Fly.io or equivalent. Production database private network, TLS, backups and point-in-time recovery. Prefer one production origin with API reverse proxy; otherwise exact-origin CORS and explicit CSRF design.
- GitHub Actions: lint, type check, unit tests, migration tests on disposable PostgreSQL, integration and end-to-end tests; gated staging/production deploy. Secrets only in environment/secret manager.

## 2. Application modules
Auth/tenants, membership/permissions, directory, CRM, sales, commercial documents, finance, procurement, inventory, approvals, reporting, notifications, integrations and audit. Each owns commands, queries, authorization checks and repository methods. Cross-module writes use transaction-aware application services.

Use a request-scoped database transaction: verify token -> resolve identity and active tenant membership -> authorize action + record scope -> SET LOCAL mindcrm.tenant_id via parameterized set_config -> read/write -> audit and outbox -> commit. Never accept a tenant or role asserted in the request body. Tenant RLS is defense in depth, not record-level RBAC. The non-owner runtime role cannot bypass RLS, alter schema or mutate audit history. Identity bootstrap has separately restricted privileges. No direct database connections from browsers. Do not grant runtime writes to every table indiscriminately.

Current /api/workspace snapshot endpoint design is unsuitable for production: replace it with resource and command endpoints, not whole-workspace JSON PUT.

## 3. API contract
GET /v1/me; GET /v1/workspaces; POST /v1/workspaces/{id}/select
GET /v1/parties?type=customer&cursor=...; POST /v1/parties; PATCH /v1/parties/{id}
GET /v1/leads; POST /v1/leads; POST /v1/leads/{id}/assign; POST /v1/leads/{id}/qualify; POST /v1/leads/{id}/convert
GET /v1/deals; POST /v1/deals/{id}/transition; POST /v1/deals/{id}/tasks
POST /v1/quotations; POST /v1/quotations/{id}/revise; POST /v1/documents/{id}/submit
POST /v1/approvals/{id}/decisions; POST /v1/quotations/{id}/send; POST /v1/quotations/{id}/accept
POST /v1/quotations/{id}/invoices; POST /v1/payments; POST /v1/payments/{id}/reverse
POST /v1/invoices/{id}/challans; POST /v1/challans/{id}/dispatch
POST /v1/requisitions; POST /v1/requisitions/{id}/purchase-orders
POST /v1/purchase-orders/{id}/receipts; POST /v1/stock/transfers
GET /v1/analytics/pipeline; GET /v1/analytics/aging; GET /v1/analytics/targets
GET /v1/documents/{id}/pdf; GET /v1/audit?entity=...
All POST commands use idempotency keys; mutable resources use expected version or If-Match. Cursor pagination and server-side filtering. Return 403 for insufficient permissions, 409 for stale version/invalid transition/duplicate command, 422 for semantic validation. Audit failed sensitive actions without logging secrets.

## 4. Business rules / acceptance criteria
### CRM
- Normalize email/phone and names for duplicate suggestions; require human merge confirmation and preserve history. Import runs in dry-run mode before commit.
- Lead assignment uses availability, business unit, territory, weighted round robin and capacity. Record reason. Overdue assignment and follow-up SLA escalates to manager.
- Lead conversion is transactional and idempotent (one originating lead -> one deal); reuse existing party/contact when approved.
- Configurable pipeline per business unit; required fields by stage; lost reason mandatory; won/lost timestamps recorded. Reopen requires permission, reason and new stage history. Stage probability is separate from actual win outcome. Store next action and expected close. Weighted pipeline = amount x probability, aggregated by currency or locked exchange rate.
- Lead scoring starts deterministic, explainable and configurable; e.g. fit 40%, engagement 30%, urgency 20%, completeness 10%. Never pretend a heuristic is a trained model. Stale opportunity thresholds configurable per stage.

### Sales and documents
- Quote line price/description/unit/tax snapshots immutable after submission; changes create a new revision, invalidating previous pending approvals. Approval references exact document version and rule snapshot. Client acceptance only on current valid sent revision; record acceptance timestamp/source; expiry checked.
- Generate document numbers atomically per tenant/type/period. Never reuse issued numbers. Format configurable. Document lifecycle separate from payment state.
- Calculate line gross = round(qty x unit price, 2); line net = round(gross x (1-discount/100), 2); line tax = round(net x tax rate/100, 2). Sum net and tax; compare stored header totals. Tax/discount rules configurable, not hard-coded legal rates. Use decimal library, no floating point math. Currency and exchange rate fixed on issue.
- Allow partial invoices against accepted quotation lines; lock source quote and enforce remaining quantity/amount across all issued invoices. Use line-level source references; prevent duplicate billing under simultaneous requests. Invoice cancellation uses reversal/credit note rather than rewriting issued ledger records. Credit-note balance handling requires its own migration before release.
- Recurring contract schedule (future migration): explicit interval/start/end, generated invoice unique per contract period, retry-safe worker, prorated changes and renewal reminders.
- PDF generation server-side from immutable snapshots; templates per tenant, no unescaped HTML.

### Finance
- Payment allocation can cover one or many invoices for same customer/currency. In one transaction lock payment and invoices in sorted order; ensure allocations <= payment and each invoice outstanding; validate issued status, currency, party and positive decimal amount. Derive paid/due from posted allocations, not editable UI fields. Receipt is payment record/document, not a duplicate invoice.
- Payment reversal is a privileged compensating action with reason, audit, and accounting integration; never delete payments. Reconciliation checks external transaction references and detects duplicates. Aging buckets based on due date (current, 1–30, 31–60, 61–90, >90 days). Revenue, booked sales, invoiced and cash collected are distinct metrics.

### Procurement and stock
- Internal requisition routes to procurement; external requisition linked to supplier; approved requests may split into multiple POs; enforce remaining quantities. Supplier quote comparison includes total landed cost, delivery, quality and payment terms.
- PO approval before issue/acceptance. Partial goods receipts consume remaining approved PO line quantities; invoice matching compares ordered, received and billed quantities/prices; tolerances are explicit. Vendor invoices/accounts payable and supplier payment ledger require additional migrations before claiming full accounting.
- Stock is an append-only movement ledger by warehouse/item. Reserve before delivery if stock-tracked; service items never affect inventory. Lock balance keys in deterministic order, check available stock = on hand - active reservations, prevent overselling, and write shipment/release/reservation consumption atomically. Transfers have paired movements. Stock adjustments require reason and approval above thresholds.
- Add stock balance lock table, receipt line matching, serial/lot tracking, reorder thresholds, average-cost/valuation policy and supplier bills before inventory production rollout; initial schema contains movement/reservation foundation only.

### Approval engine
- Configure rule by document kind, currency, amount, SBU/branch in later migration; choose highest priority match deterministically. Snapshot rule on submission. Sequential or parallel approval steps with quorum; prohibit self-approval where policy requires. Verify actor's active membership and role for each step; duplicate decisions blocked. Reject/return with reason; never allow generic status PATCH to bypass workflow.
- Delegate approvals with expiry (future migration). SLA escalation through outbox worker, not by auto-approving. Separate document status from approval request state.

### Intelligence and automation
- Analytics by employee, branch, SBU, stage, month and currency. Distinguish data freshness and filter period. Forecast from stage-weighted open pipeline; show assumptions.
- Alert on overdue payments, stale deals, missing next tasks, pending approvals, low stock, overdue deliveries, and duplicate records. Rules-based before ML.
- AI assistant later uses authorized read-only queries, citations to records, PII redaction and structured proposed actions. Never auto-approve, pay, send email or post financial documents. Require human confirmation for writes and track model/version.

## 5. UI/UX
- Global record search and command palette, collapsible navigation, detail drawers, saved views, column configuration, filter chips, keyboard navigation, bulk actions with review, helpful empty/error states and accessible contrast.
- Every details view shows linked records, next action, owner, timeline and financial summary. Keep context while editing. Mobile navigation and form breakpoints.
- Dashboard charts derive from records; distinguish sample data and live metrics; no fictional AI prediction claims.

## 6. Security and quality gates
Tenant isolation tests with two tenants; cross-tenant FK rejection; no untrusted tenant GUC; own/team/all permission matrix; revoked member sessions; role escalation; SQL injection; XSS; CSRF; file authorization; rate limits; logs redaction; dependency scanning; backup recovery and incident runbook.
Concurrency cases: two conversions -> one deal; two approval decisions by same actor -> one; two invoices against remaining quantity -> no overbilling; two payments against same due -> no overpayment; two shipments -> no negative available stock; duplicate webhooks/jobs -> one effect; stale writes -> conflict.
Financial cases: zero/negative inputs, 100% discount, rounding boundaries, tax precision, partial/multi-invoice payment, reversal, cross-currency rejection, expired quote, locked revisions, credit note. Test migration from empty PostgreSQL and restoration.
Do not market as production ready until these pass and staging is reviewed.

## 7. Phased delivery
1. Schema migration review and test, identity provisioning, API skeleton, role grants, tenant isolation.
2. Party/contact/catalog CRUD; CRM lead/deal commands, tasks and audit.
3. Quotation revisions/approvals/invoicing/payments; transactional finance tests.
4. Procurement/warehouse/stock concurrency, goods receipts and supplier invoice matching.
5. Reporting, outbox, notification integrations, accessibility and performance.
6. SaaS billing, white labeling, configurable fields, AI, disaster recovery, production security assessment.

The schema in db/001_schema.sql is a baseline, not a full ERP/accounting ledger. Additional migrations must implement explicit rules, stock locks, credit notes, recurring contracts, supplier billing, workflow delegations, attachments and subscription billing. No actual API server or authentication is deployed by this document.
