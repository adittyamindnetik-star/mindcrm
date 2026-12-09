# MindCRM — pre-hosting product development status
Development batch: V4. No new hosting or database provisioning was performed. The public GitHub Pages demo is separate; source changes target the authenticated trial under backend/trial.

| Phase | Source implementation | Remaining / limitations |
|---|---|---|
| 4 UI/UX | Search across authorized records and modules, compact navigation, light/dark, responsive layouts, CSV import/export, role/settings, new financial and stock actions | React migration, visual/accessibility review, detail drawer, user-configured table/dashboard layouts |
| 5 Business logic | Versioned edits, scoped CRM, lead qualification/scoring, quotation revision, selected-line milestone invoices, reversal, credit notes, recurring service schedule, task completion | Partial quantities within one line, refund/return workflows, multi-invoice receipt UI, automated scheduling/reminders, automatic lead assignment, full accounting policy |
| 6 Procurement / inventory | Line-based partial receipt/delivery, warehouses, transfers, reservation/consumption/release, reorder alerts | Serial/lot tracking, inventory valuation, vendor invoice matching/payables, returns, reservations expiry worker |
| 7 Admin/security | Tenant isolation, selected own/team scopes, role creation, member hierarchy, independent configurable approval, audit, basic rate limits, feature flags | Full record-level permission coverage, edit role permissions, user invitations/password recovery, secure files, distributed rate limits, backup/recovery and independent audit |
| 8 Analytics | Stage-weighted pipeline by currency, receivable aging, team outcomes, overdue and low-stock counts | Date-filtered KPI targets, margin/profitability, executive report templates, chart UX |
| 9 MindIQ | Deterministic scoring and read-only optional model summaries from aggregate metrics | Real model service credentials and approved data processing, model validation, proposal generator |
| 10 Integrations | Validated CSV import/export, review/export of integration payloads, opt-in signed HTTPS gateway adapter | Direct provider-specific OAuth/API adapters, actual gateway implementation, accounting mappings and external end-to-end tests |
| 11 SaaS | Workspace branding, platform-set plan labels, feature controls and daily usage limits | Subscription collection, billing portal, self-serve customer onboarding, global superadmin, domain verification |
| 12 QA | GitHub Actions compilation, PostgreSQL migration/smoke suite and integration tests with a mock identity provider and non-owner runtime DB role | Real Supabase integration, full browser/device testing, additional concurrent stock/approval cases, security/performance testing, backup restore |
| 13 Hosting | Intentionally excluded | Do not provision until requested |

Financial decisions: process complete source lines rather than splitting quantities; credits cannot exceed unpaid outstanding and do not refund or return stock; recurring billing only from accepted service-catalog quotations; provider integrations disabled by default. Scope is enforced on supported CRM resources; other actions fail closed unless all-record permissions are present. No claim of full ERP compliance, production certification or complete external integration. 

## Validation
See repository Actions for results of the latest commit. A green test run means the covered build, migration, smoke and API integration checks passed, not a security audit. Tests use synthetic data and a simulated identity provider. Do not deploy real customer records before outstanding release checks.
