# MindCRM V10 — critical and high-priority hardening

## Development source
- Supabase MFA: enforce verified second factor for enrolled users by default; optional required policy includes TOTP enrollment and challenge. The server checks the assurance claim only after the identity provider authenticates the bearer token. Live provider verification is still necessary.
- MindAdmin: separate loopback-only platform console with mandatory verified MFA, explicit operator UUID allowlist and a restricted PostgreSQL role. Company metadata, aggregate counts, subscription contract edits and audited events. No access to customer names or individual records; no automated billing or public platform access. See PLATFORM_ADMIN.md.
- Ledger: draft journal entries from issued positive base-currency invoices and credit notes, with explicit account mapping, source deduplication and independent reviewer posting. Period-based account summaries use posted journals only. Not a full automatic accounting system or certified financial statements. Receipts, refunds, supplier transactions, cost of goods and foreign exchange still need agreed accounting policies and posting integration.
- CSV migration: expanded to contacts, supplier contacts, leads, warehouses, departments and branches; preview checks actual database constraints in rollback-only savepoints. Entire batch rolls back on errors, capped at 100 rows. No automatic duplicate merging or cross-system connector import.
- Private S3-compatible object archival: copy, readback and integrity checks, authenticated retrieval, existing file-size and quota limits. Disabled by default, no bucket provisioned. Object storage and scanner require live-provider validation; separate bucket backup is mandatory if used. See OBJECT_STORAGE.md.
- Existing verified identity-provider users can claim a single-use, 48-hour, email-matched invitation for a non-admin role. Codes are shown once and stored only as hashes. No public signup, automatic Auth account creation or email sending. Disabled by default until operator configuration.

## Validation
Baseline V9: 48287309744 succeeded. MFA batch 48288013640 succeeded. Combined platform database role isolation, source journals and CSV imports passed in 48289130711. An attachment SQL string quoting error in 48289544585 was corrected; re-check the exact latest CI run, including storage and invitations, before trial. Test doubles are not live provider certification.

## Integration prerequisites
Fresh controlled trial database: apply migrations 001–030. Platform provisioning is separate and optional (db/platform_access.sql). Never use platform or migration-owner credentials in the tenant API. Keep invitations, storage, external gateway, optional model and worker disabled until selected, configured and explicitly authorized. Require verified HTTPS, provider login and MFA/recovery, real access tests and acceptance testing before customer data.

## Remaining critical and high-priority work
- Commercial self-service organization creation and verified payment-provider checkout, webhooks, billing enforcement, refunds and tax/commercial terms; actual provider selection required.
- Full accounting rules, automated posting for all business events, financial statement completeness, historical period close and qualified accounting review.
- Direct Gmail, Outlook, WhatsApp, calendar and accounting provider OAuth adapters. Current reviewed draft queue and generic gateway are not direct connections.
- External model integration/evaluation and advanced predictive modelling; current local recommendations and stage-weighted forecast are deterministic.
- Full duplicate merge and cross-system migration; larger import/export and dataset performance verification.
- Real object storage and scanner deployment, provider-specific retention/backup, full accessibility review, production load testing, independent penetration test and live identity-provider acceptance.
No live hosting, customer data, paid subscriptions or external sending was activated.
