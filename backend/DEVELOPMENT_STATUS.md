# MindCRM — pre-hosting product development status
Development batch: V10. No new hosting or database provisioning was performed. The public GitHub Pages demo is separate; source changes target the authenticated trial under backend/trial.

| Phase | Source implementation | Remaining / limitations |
|---|---|---|
| 4 UI/UX | Search across authorized records and modules, compact navigation, light/dark, responsive layouts, CSV import/export, role/settings, new financial and stock actions | React migration, visual/accessibility review, detail drawer, user-configured table/dashboard layouts (current vanilla JS trial UI retained) |
| 5 Business logic | Versioned edits, scoped CRM, lead qualification/scoring and explicit workload assignment, quotation revision, selected-line milestone invoices, reversal, credit notes, multi-invoice payments, recurring service schedule, task completion and action center | Partial quantities within one line, refund/return workflows, fully autonomous scheduling and external notifications, full accounting policy |
| 6 Procurement / inventory | Line-based partial receipt/delivery, warehouses, transfers, reservation/consumption/release, reorder alerts, exact supplier invoice matching and payables | Serial/lot tracking, inventory valuation, variance handling, returns, reservations expiry worker |
| 7 Admin/security | Tenant isolation, selected own/team scopes, role creation/editing, member hierarchy, independent configurable approval, audit, basic rate limits, feature flags, private bounded files, recovery interface, operator-managed user provisioning | Full record-level permission coverage, provider invitation and recovery verification, malware scanning, larger secure object storage, distributed rate limits, operational backup policy and independent audit |
| 8 Analytics | Stage-weighted pipeline by currency, receivable aging, team outcomes, overdue and low-stock counts, date-filtered operational reports and sales targets | Historical point-in-time reporting, margin/profitability, executive report templates, chart UX |
| 9 MindIQ | Deterministic scoring and read-only optional model summaries from aggregate metrics | Real model service credentials and approved data processing, model validation, proposal generator |
| 10 Integrations | Validated CSV import/export, review/export of integration payloads, opt-in signed HTTPS gateway adapter | Direct provider-specific OAuth/API adapters, actual gateway implementation, accounting mappings and external end-to-end tests |
| 11 SaaS | Workspace branding, platform-set plan labels, feature controls and daily usage limits | Subscription collection, billing portal, self-serve customer onboarding, global superadmin, domain verification |
| 12 QA | GitHub Actions compilation, PostgreSQL migration/smoke suite, API and Chromium desktop/mobile smoke tests with a mock identity provider, non-owner runtime DB role, concurrent payments and backup/restore check | Real Supabase integration, broader browser/device testing, additional concurrent stock/approval cases, security/performance testing and live provider backup recovery |
| 13 Hosting | Intentionally excluded | Do not provision until requested |

Financial decisions: process complete source lines rather than splitting quantities; credits cannot exceed unpaid outstanding and do not refund or return stock; recurring billing only from accepted service-catalog quotations; provider integrations disabled by default. Scope is enforced on supported CRM resources; other actions fail closed unless all-record permissions are present. No claim of full ERP compliance, production certification or complete external integration. 

## Validation
See repository Actions for results of the latest commit. A green test run means the covered build, migration, smoke and API integration checks passed, not a security audit. Tests use synthetic data and a simulated identity provider. Do not deploy real customer records before outstanding release checks.

V6 handoff: [Afternoon trial checklist](AFTERNOON_TRIAL_CHECKLIST.md). Keep hosting and actual identity/email service configuration deferred until requested.

## V6 release-hardening additions
- UI: sortable, filterable current-page records, local column preferences, detail drawer, permission-aware navigation, follow-up creation, collapsible sections and data-driven management charts. Retains existing vanilla JS; React migration and independent design/accessibility review are not done. Manrope is preferred if installed, with a system font fallback; no external font request.
- API: least-privileged runtime role startup guard; bounded lock and idle transaction timeouts; faster lookup indexes (not a measured performance benchmark); currency-separated overview; audited stock correction and no-negative-available-stock rule.
- Automation: administrator-approved rules, manual execution, one-shot scheduler entry point, and run history. Worker deployment/scheduling not performed. See AUTOMATION.md.
- QA: PostgreSQL restore regression now uses the database container's matching client; successful restore test at run 48195847664. Automation tests passed at 48196036873. Subsequent commits must be checked separately; see Actions.
- Remaining commercial gates: full within-line quantity splitting and accounting/returns, inventory valuation and lot/serial tracking, provider-backed auth and recovery tests, secure scalable object storage and scanning, direct external integrations, provider-validated AI, self-service onboarding and subscription collection, cross-browser load/security/accessibility audit. These are not completed or certified.

## V7 development additions (source and CI status)
- Quantity-level invoice, PO receipt and dispatch splits preserve original gross/net/tax; no penny drift accepted. Active full-line stock reservations must be released before a smaller dispatch. Credit notes remain whole invoice lines; dispatched stock must be fully returned first.
- Moving weighted-average inventory valuation in tenant base currency, excluding recoverable tax; explicit cost for positive adjustments, carry cost on transfers, original cost on physical returns. Older uncosted history is unknown, not zero. One lot/serial per item per movement, serial movement one unit, no lot-specific reservation or multi-lot aggregate operation yet.
- Tenant-scoped lot balances, expiry dispatch guards, stock returns and return-adjusted customer contribution. Contribution is not accounting profit; excludes service costs/overheads and timing differences.
- Operator-only subscription contract records and plan change audit, read-only tenant subscription info, approved-quote proposal preview. No automatic subscription collection, self-service signup or global web superadmin.
- Customer refunds record already-completed external refunds against original payment allocation, atomically with whole-line credit notes. No money is transferred. Scanner defaults to disabled; trusted-test mode is synthetic only; scan mode requires a real ClamAV socket and current signatures, tested separately.
- Direct provider OAuth/payment adapters, hosted scanner and scalable object storage, real identity provider, scheduling, production load and independent security review are not verified. Existing JavaScript UI retained; no claim of React migration. See V7_RELEASE_NOTES.md and current CI for exact results.

V8 additions and limitations are documented in [V8_RELEASE_NOTES.md](V8_RELEASE_NOTES.md). Lot-bound reservations must match dispatch; legacy unbound reservations should be reviewed. No new hosting or external provider credentials have been configured.

V9: see [V9 release notes](V9_RELEASE_NOTES.md). Apply migrations 001–030. Redesigned authenticated login and official Mindnetik logo URL reference; verify real provider login, recovery, and logo rendering during integration. No new hosting or external credentials configured.

V10: see [V10 release notes](V10_RELEASE_NOTES.md). Apply numbered migrations 001–030. MindAdmin's separate local operator process, private storage, invitations and MFA options require explicit configuration. Check latest CI before trial; no authenticated server has been provisioned.
