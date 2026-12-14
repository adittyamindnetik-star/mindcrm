# MindCRM V2
Open index.html directly for local demonstration. All records are synthetic. For a static web server use ?demo=1 (demo persistence is local). This is not a production deployment. Backend API contract in upgrade.js is not implemented; do not use for real customer data. Browser print provides PDF output. Approval and finance rules are independent design choices, not verified against the reference system.

## Production backend foundation

- [Architecture and business rules](backend/ARCHITECTURE.md)
- [Initial PostgreSQL schema](backend/db/001_schema.sql)
- [Transactional commands](backend/db/002_commands.sql)
- [Database smoke tests](backend/db/tests/smoke.sql)

These are draft source artifacts, not a running database or deployed API. Test on a disposable PostgreSQL 15+ instance before granting runtime access. No credentials or actual customer data belong in this public repository.

The static demonstration remains at https://adittyamindnetik-star.github.io/mindcrm/?demo=1.

## Authenticated trial application (V3)

- [Trial setup and limitations](backend/TRIAL_SETUP.md)
- [NestJS API](backend/src/main.ts)
- [Transactional sales commands](backend/src/commands.ts)
- [Procurement and delivery](backend/src/fulfillment.ts)
- [Trial web UI](backend/trial/index.html)
- [Render deployment blueprint](render.yaml)

The trial is a separate server-hosted frontend and API, backed by the relational PostgreSQL schema, with Supabase Auth verification. It is not deployed just by committing this source. Run builds, migrations and tests before provisioning a free-tier trial. The original GitHub Pages demo is unchanged. No secrets or real customer records should be committed.

## V4 pre-hosting development

See [development status and remaining release gates](backend/DEVELOPMENT_STATUS.md) and [optional services](backend/OPTIONAL_SERVICES.md). All numbered migrations (001–030) must be applied in order for a fresh database. The authenticated frontend remains separate from the GitHub Pages prototype. No new hosting was requested or provisioned.

## V5 trial handoff

See [controlled trial setup checklist](backend/AFTERNOON_TRIAL_CHECKLIST.md) and [current feature boundaries](backend/DEVELOPMENT_STATUS.md). The application has new supplier payable, multi-invoice allocation, attachment, action center, account recovery, reporting and role editing code. GitHub Actions includes a Chromium smoke test and disposable PostgreSQL restore verification. Review the latest actual run before connecting a live test workspace. Hosting remains unprovisioned.

## V6 release hardening

[Automation guide](backend/AUTOMATION.md) · [Updated trial handoff](backend/AFTERNOON_TRIAL_CHECKLIST.md) · [Development status](backend/DEVELOPMENT_STATUS.md)

Apply migrations 001–030. No hosting or optional paid services were activated. Existing GitHub Pages demo is separate from the authenticated application. Review the latest green CI run before starting a controlled trial.

## V7 operational completeness

[Release notes](backend/V7_RELEASE_NOTES.md) · [Trial checklist](backend/AFTERNOON_TRIAL_CHECKLIST.md). Fresh database migrations 001–030. No new server, live credentials, paid services or external transfers were activated.

## V8 workspace experience and controls

See [V8 release notes](backend/V8_RELEASE_NOTES.md) and [trial handoff](backend/AFTERNOON_TRIAL_CHECKLIST.md). Apply migrations 001–030 in order. All live hosting remains unprovisioned. Review the exact latest CI run before integration.

V9: see [V9 release notes](backend/V9_RELEASE_NOTES.md). Apply migrations 001–030. Redesigned authenticated login and official Mindnetik logo URL reference; verify real provider login, recovery, and logo rendering during integration. No new hosting or external credentials configured.

V10: see [V10 release notes](backend/V10_RELEASE_NOTES.md). Apply numbered migrations 001–030. MindAdmin's separate local operator process, private storage, invitations and MFA options require explicit configuration. Check latest CI before trial; no authenticated server has been provisioned.

## Legal / chamber edition (in progress, branch legal/mvp-tonight)

Bangladesh advocate chamber layer on MindCRM: court-aware cases, matters,
diary, expiring orders, conflict check, fee privacy, client portal links,
paper files, and Supreme Court cause-list ingest. See `backend/LEGAL.md`,
`backend/CAUSE_LIST.md`, migrations `032_legal.sql` / `033_cause_list.sql`,
and the working UI at `backend/trial/legal.html`. Not deployed; migrations
must be smoke-tested on a disposable PostgreSQL before any real chamber data.
