# Security hardening checklist for free-tier hosting

**Scope:** Render + Neon style staging/showcase. Checked 14 Dec 2026. Free tiers are not approved here for real chamber/client data, privileged papers, production fee records or critical deadlines. Render says its free services are for preview/testing rather than production. Re-check provider terms and plan limits before each showcase.

## 1. Environment and data boundary

- [ ] Use a separate staging workspace, project/database and auth tenant; record the exact environment owner and URL.
- [ ] Populate only fictional names, case details, dates, fees and contacts. Search exports, seed files, browser autofill, logs and screenshots for accidental real data.
- [ ] Verify deployed branch and DATABASE_URL target from protected server configuration without printing credentials.
- [ ] Do not store uploads, SQLite, secrets or persistent records on Render Free filesystem; it is ephemeral across restarts/redeploys/spin-down.
- [ ] Do not mistake CORS, hidden UI controls or a client-supplied X-Workspace header for tenant authorization.
- [ ] Confirm attachment mode remains disabled unless private storage ACL, malware handling, authorization and deletion are separately tested.

## 2. Secrets and authentication

- [ ] Store database, Supabase/auth, provider, webhook and signing secrets only in the provider secret store; never in HTML, JavaScript bundles, Git, localStorage, URL, screenshots, issue/ticket or shell history.
- [ ] Use a unique, least-privileged database runtime role; no superuser, BYPASSRLS, CREATEDB or CREATEROLE. Rotate credentials after any suspected exposure.
- [ ] Enable MFA for hosting, GitHub, database, identity-provider and chamber-admin accounts; use named accounts and a recovery owner.
- [ ] Verify access tokens expire and can be revoked; sign out on shared devices. Do not use the trial UI's manual token prompt for a public showcase without review.
- [ ] Apply rate limits to authentication, conflict search, exports, portal links and webhook paths; verify limits are shared across replicas if applicable.
- [ ] Keep production provider sending disabled/dry-run. Confirm notification jobs cannot send to real recipients from staging.

## 3. PostgreSQL, tenant isolation and fee privacy

- [ ] Apply only reviewed migrations in an isolated test database and record schema version.
- [ ] Inspect RLS enable/force policies and grants for every legal table under the actual mindcrm_runtime role.
- [ ] Run positive and negative two-tenant tests as runtime role—not as database owner or superuser. Test cross-tenant reads and writes for client, case, matter, diary, document, file, checklist, order, notification, report and attachment metadata.
- [ ] Verify the authorized workspace comes from the authenticated membership; tampering with X-Workspace returns no foreign data.
- [ ] Test legal:fees restrictions on case/client board, history, billing, notifications, search, reports, CSV and print output. Do not rely on frontend hiding.
- [ ] Confirm every write emits the expected tenant-scoped audit event and that logs do not contain secrets, portal tokens, message bodies or unnecessary personal data.
- [ ] Verify version conflicts reject stale writes rather than overwriting newer records.

## 4. Backups and recovery

- [ ] Render Free Postgres currently publishes a 1 GB limit, 30-day expiry, a 14-day upgrade grace, and no backups. Do not use it as the only copy of any data.
- [ ] Keep a verified encrypted local/offsite export for synthetic demo data; test restore into an isolated database. Never put live data dumps in source control.
- [ ] Check Neon project's active quota, storage, egress and restore window; provider point-in-time restore is not an independent export.
- [ ] Set an expiry alert before the earliest provider free-tier limit; test owner mailbox/alert delivery.
- [ ] Document data owner, backup custodian, restore approver, retention, deletion and emergency contact.
- [ ] Run restore and application smoke tests; record results and missing files. A DB dump does not recover document objects unless separately copied.

## 5. Browser and operator hygiene

- [ ] Use a dedicated demo browser profile and device; apply screen lock and disable shared autofill/password-manager popups.
- [ ] Ensure browser cache, localStorage and downloaded workspace exports contain only synthetic data. Clear/reset after demo under policy.
- [ ] Do not use browser localStorage as a secure store for case data or auth tokens. Review trial UI's monolithic mindlegal object before any API-connected use.
- [ ] Use HTTPS and verify the certificate; avoid unknown Wi-Fi or an unapproved hotspot for credentials.
- [ ] Do not expose admin, dashboard, database or build consoles on the projector or recording.
- [ ] Review screen share and recording with a second person; redact contact data and screen alerts.

## 6. Go/no-go before opening to attendees

- [ ] Synthetic-data check signed by verifier.
- [ ] Two-tenant RLS and fee privacy evidence recorded from runtime roles.
- [ ] Secret scan and browser storage check complete.
- [ ] Backup/export preview and restore rehearsal pass.
- [ ] No live notification provider, production DB or real client workspace attached.
- [ ] Incident owner, escalation path and offline fallback ready.
- [ ] Unknown, failed or unreviewed control means stay in offline synthetic presentation mode.

## Provider sources checked

- Render free services and limitations: https://render.com/docs/free
- Neon free quota and restore FAQs: https://neon.com/faqs
- Repository security/privacy checklist: docs/legal/SECURITY_PRIVACY.md
- Repository security tests: docs/legal/SECURITY_TESTS.md

Render's published free Postgres page says the free database expires after 30 days, has no backups and may be deleted after its grace period; free web services spin down after inactivity and have an ephemeral filesystem. Neon publicly describes free compute/storage/egress limits and an idle scale-to-zero behavior. Validate exact current dashboard settings before use.

**Unverified:** deployment resource layout, current provider quotas at this account, identity/MFA config, database grants/RLS state, backup delivery, restore evidence, attachment access, plan terms, breach-response owners and any applicable legal/data-location requirements.