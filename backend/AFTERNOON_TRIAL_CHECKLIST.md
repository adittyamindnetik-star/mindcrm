# MindCRM V10 — controlled trial handoff, 9 December 2026
No real hosting or database project has been provisioned. Use a fresh test workspace and synthetic data. Do not use or share the original portal credentials; rotate them if still active.

## Before connecting services
- Confirm the latest GitHub validation is green, including browser and backup-restore steps.
- Select the exact main-branch commit for trial. Do not use the public GitHub Pages URL as the authenticated workspace.
- Sign in to Supabase and Render in your own browser. No production passwords, DB URLs, access tokens or service-role keys in GitHub, chat, frontend code or screenshots.
- Create a fresh Supabase test project and two distinct confirmed Auth users. Restrict public signup. Note project URL, publishable/anon key and confirmed Auth subject UUIDs.
- Set Supabase Site URL and exact recovery redirect after the Render URL is known: https://YOUR-TRIAL-HOST/?recovery=1. Test real recovery email and reset; keep original default recovery-email template for the implemented implicit flow unless separately updated and tested.

## Database
1. Use privileged migration operator (not API credentials). Create mindcrm_runtime LOGIN role with unique generated password and NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE. Confirm no privileged role membership.
2. Apply numbered migrations 001 through 030 in ascending order on a fresh database; stop if any fails. Do not rerun already-applied DDL or run synthetic test suite against real data. Keep a migration log and exact git commit.
3. Bootstrap two trial users using db/bootstrap_trial.sql with verified issuer and user UUIDs. Use db/provision_member.sql for additional already-verified Auth subjects. Save workspace UUID. Configure distinct sales and approval accounts and default approval rules.
4. Confirm database connection using the least-privileged runtime role over verified TLS. Test SELECT 1, no cross-tenant visibility with missing tenant context, no BYPASSRLS.
5. Use pg_dump and pg_restore with the same major version as the source database. Make encrypted backup; restore and test a separate database before importing data.

## Application
- Render web service root backend, build npm install --no-audit --no-fund && npm run build, start npm start. Set DATABASE_URL (runtime DB role only), SUPABASE_URL, SUPABASE_ANON_KEY; configure PG_CA_CERT or provider trusted CA as required. Verify TLS, no disabling certificate checks.
- Use free tier only if currently eligible; free services may sleep and have quotas. No claim of guaranteed availability or $0 for optional AI or third-party providers.
- Leave optional AI and external integration flags OFF. Never set OpenAI or gateway keys until the organization explicitly authorizes provider processing and billing.
- Validate /v1/health and actual root app over HTTPS. Sign in separately as employee and approver. Browser smoke: create customer, lead, deal, quote; approve with separate account; generate invoice; post/reverse payment; supplier receipt and stock transfer; verify tenant isolation with second workspace.
- Validate password recovery against actual provider, email delivery, role restrictions, mobile usability, logs and attachments. Attachments default to disabled. For synthetic fixtures only, explicitly set MINDCRM_ATTACHMENT_MODE=trusted_test; for authorized real files use scan mode and a tested local ClamAV socket. Scalable external object storage is not implemented.
- Agree acceptance criteria; record defects. A controlled trial with synthetic data is not commercial release certification.

## Business policy decisions to confirm
- Tax and currency settings, rounding and document templates; quantity-level partial billing and fulfillment with exact gross/net/tax reconciliation; rounding-drift splits are rejected.
- Credit notes and reversals are record corrections. Confirmed external customer refunds can be recorded with a credit note; no bank transfers are initiated. Supplier bills match full goods-receipt snapshots exactly; no variance tolerance.
- Recurring service invoice generation and lead assignment support manual and opt-in batch execution; the one-shot worker is not scheduled or enabled by default. Moving weighted-average inventory costing, lot/serial traceability and original-cost stock returns are implemented with documented boundaries; validate business-specific accounting and tax policies.
- User invitation is operator-managed via identity provider. Public self-signup, automated subscription collection, direct provider OAuth adapters and tenant-wide super-admin remain separate work.

## Rollback
If trial checks fail, stop trial onboarding; retain logs with sensitive data removed. Roll back API to last known green compatible commit only when schema-compatible. Do not blindly reverse migrations with existing records. Restore to an isolated database and verify before pointing an app at it.

V8 additions and limitations are documented in [V8_RELEASE_NOTES.md](V8_RELEASE_NOTES.md). Lot-bound reservations must match dispatch; legacy unbound reservations should be reviewed. No new hosting or external provider credentials have been configured.

V9: see [V9 release notes](V9_RELEASE_NOTES.md). Apply migrations 001–030. Redesigned authenticated login and official Mindnetik logo URL reference; verify real provider login, recovery, and logo rendering during integration. No new hosting or external credentials configured.

V10: see [V10 release notes](V10_RELEASE_NOTES.md). Apply numbered migrations 001–030. MindAdmin's separate local operator process, private storage, invitations and MFA options require explicit configuration. Check latest CI before trial; no authenticated server has been provisioned.
