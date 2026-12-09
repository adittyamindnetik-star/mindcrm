# MindCRM V8 — workspace customization and operational controls

This release is source code and automated test coverage, not a hosted authenticated production system.

## Implemented
- MindStudio: optional typed custom fields for organizations, leads and open deals; validation, archive, tenant isolation, scoped access and optimistic version checks. No required-field enforcement or universal custom form builder.
- Create new sales pipelines with unique stages, probabilities and won/lost outcomes. The sales board shows up to 100 latest authorized open deals with keyboard-accessible move actions. Existing pipeline structure is not rewritten.
- Personal dashboard card visibility stored per workspace member.
- Personal task/lead/reviewer notifications, read state and default 24-hour approval review target. No email, SMS, autonomous escalation or configurable SLA worker.
- Report builder with allowlisted invoice, credit, receipt, refund, won-deal and supplier metrics, day/month/customer grouping, private saved presets and CSV export. Totals separated by currency. Not historical accrual accounting.
- Lot-specific reservation and matching dispatch; reserved lots cannot be taken by unrelated transfers or corrections. One lot per item per operation remains; use sequential partial operations for multiple identifiers. Legacy unbound reservations remain generic until released/recreated.
- Financial and stock reconciliation: allocation, balance, refund, reservation checks, receivables/payables and valuation summary. Not bank reconciliation, general ledger, or audited financial statements.
- Approval steps and decision history, audited request withdrawal, scheduled lead follow-up date.
- Navigation filtering, skip link, focus styling and reduced-motion support, stale-session response handling. Existing JS frontend retained.
- Chromium smoke suite extended; Firefox smoke and eight concurrent authorized read requests added. Verify the exact CI run before claiming completion.

## Trial gates
Apply all numbered migrations 001–022 in order on a fresh isolated database. Check the actual GitHub Actions results, use least-privileged runtime credentials, and validate real Supabase login and recovery, HTTPS and separate approver accounts. Keep optional AI, external gateway and automatic worker disabled until configured and authorized. Attachments remain disabled unless a specific authorized mode is configured.

## Remaining commercial work
Full accounting/GL and bank reconciliation, multi-lot operations in a single document, visual no-code workflow builder with escalations, broad custom forms/pipeline editing, full design and accessibility review, direct provider OAuth adapters, live model evaluation, self-service signup and subscription collection, graphical platform-admin application, scalable object storage, dependency lockfile and production load/security assessment. Provider-specific functionality requires provider selection, credentials and live verification. No financial or security certification is claimed.
