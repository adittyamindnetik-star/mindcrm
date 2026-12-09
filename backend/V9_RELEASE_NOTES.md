# MindCRM V9 — pre-hosting release checkpoint

## Authentication and branding
The authenticated NestJS application serves a redesigned responsive login page at its root. It uses Supabase Auth and validates active workspace membership and permissions on the API. Accounts are provisioned by the authorized operator. No demo credentials or public registration. Password visibility, recovery, sign-out, expired-session handling and a browser-side 30-minute inactivity timeout are included. Tokens stay in browser memory; refreshing requires sign-in. Optional MINDCRM_DEFAULT_WORKSPACE is a public workspace UUID, not a credential. GitHub Pages remains a separate synthetic-data demo.

Official logo reference: https://mindnetik.com/brand/logo-white.svg (header and footer image on https://mindnetik.com/). The login references this unmodified white SVG on a dark surface, with no-referrer and text fallback. The precise image URL is allowed in CSP. The asset could not be retrieved locally for inspection, so actual rendering must be checked on the deployed application. Self-host an approved SVG copy before production if possible.

## Development additions
- Manual double-entry ledger, balanced journals, independent posting, reversal drafts, month closure and trial balance. No automatic posting of CRM transactions; accounting policies require review.
- Manual bank statement entries and exact one-to-one account/amount matching. No bank feed or certified reconciliation.
- MindFlow internal overdue lead/task escalation rules, duplicate protection and opt-in worker. No scheduler or external messages activated.
- Atomic batch fulfillment of up to 20 allocations, each producing an individual traceable goods receipt or challan. Not a consolidated multi-lot document.
- Local rules-based recommendations and 90-day stage-weighted sales outlook, not a trained predictive model.
- Versioned document headings/footer and address/tax-ID display settings; print previews use stored financial data and current layout, not a historical PDF archive.

## Validation and installation
Run 48286782537 passed the complete trial suite before this branding/documentation commit. Review the new exact commit validation before deployment. Apply all numbered migrations 001–026 to a fresh isolated database. Configure DATABASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY and optionally MINDCRM_DEFAULT_WORKSPACE. Use a least-privileged runtime role and verified test users. Configure recovery redirect and verify actual login, password recovery, roles, HTTPS and logo rendering. No authenticated server has been provisioned.

## Remaining commercial work
Automatic ledger posting/accounting policy, direct external integrations, self-service SaaS onboarding and payment collection, dedicated platform admin UI, scalable file storage, independent accessibility/security/load assessment, and live provider acceptance tests. No production certification.
