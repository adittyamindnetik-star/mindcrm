# MindCRM Legal v1.1 roadmap

Proposed scope based on chamber requirements captured in the recent design and pilot packs. Priorities require owner approval. This roadmap commits to no delivery dates or pricing. Confirm the current integrated build before estimating work.

## Release gates

| Priority | Requirement and scope | Acceptance criteria | Dependencies |
| --- | --- | --- | --- |
| P0 | Counsel terminology | Advocate-only labels use Counsel in EN/BN; mixed staff use Assigned member; IDs and permissions remain stable | Advocate and translation review |
| P0 | Security and hosted operations | Two-tenant denial, fee privacy, portal revocation and backup restore pass in staging; deployment and rollback evidence recorded | SQL/RLS verification and hosting review |
| P1 | Client dashboard | Authorized client sees only published information; revoked access fails immediately; access is audited | Portal session and security design |
| P1 | Client expenses | Receipt-backed expense can be submitted, approved and allocated once; rejected or duplicate allocations cannot be billed | Finance permissions and expense model |
| P1 | Meetings and deadlines | Time zones and consent are explicit; stale reminders are cancelled; conflicting calendar edits require review | Calendar adapter and notification approval |
| P1 | Archive | Holds block disposal; verified scans link to the correct matter; search excludes revoked records | Retention policy and access-filtered indexing |
| P2 | HR attendance, leave and payroll | Approved effective-dated rules reproduce a reviewed payroll snapshot; unauthorized users cannot read salaries; payments reconcile | Bangladesh employment and tax review |
| P2 | Gateway sandbox | Verified callbacks post once; forged, duplicate and mismatched events do not create receipts; settlement differences enter review | Merchant sandbox contract and finance approval |
| P2 | AI file summary | Authorized source-linked EN/BN drafts pass evaluation; hostile document instructions have no effect; Counsel approves before sharing | Privacy approval and broader evaluation |

## Sequencing

1. Establish the exact baseline, verify existing workflows and close P0 security issues.
2. Review requirements with chamber owner and assign acceptance reviewers. Deliver P1 in independently reviewed increments.
3. Start P2 only after policy, provider and privacy gates are met. Keep external payment and AI features disabled until separately authorized.
4. Run an isolated pilot with approved data. Collect evidence against each criterion and record exceptions and rollback ownership.

## Traceability

- [Terminology sweep](COUNSEL_TERMINOLOGY_SWEEP.md) and [Counsel manual](COUNSEL_EXPENSE_REPORTING_EN_BN.md)
- [Hosted runbook](HOSTED_DEPLOYMENT_RUNBOOK_V2.md), [RLS checklist](LEGAL_SQL_RLS_VERIFICATION.md), [dashboard security](CLIENT_DASHBOARD_SECURITY_TEST_SPEC.md)
- [Expense and HR models](CLIENT_EXPENSE_HR_MODELS.md), [calendar design](APPOINTMENTS_CALENDAR_SYNC.md), [archive policy](ARCHIVE_RETENTION_DIGITIZATION.md)
- [Gateway plan](GATEWAY_SANDBOX_INTEGRATION_PLAN.md), [AI evaluation](AI_SUMMARY_EVALUATION.md)

## Decision record

For each item record owner, approved scope, evidence, unresolved risks and go/no-go decision. Requirements are proposals until accepted. The existence of a design document does not establish a working integration.
