# MindCRM Legal — administrator deployment runbook

This is a controlled deployment checklist, not evidence of a live deployment. Do not point the trial UI or a seed fixture at a production chamber.

## 1. Preflight

- Review the exact release commit, migration diffs and route wiring. `backend/CHAMBER_OPS.md` says chamber routes still require registration in `src/main.ts`; do not assume the module functions are reachable from HTTP.
- Require PostgreSQL 15 or later. Provision the least-privileged `mindcrm_runtime` role before applying schema; it must not be superuser, `BYPASSRLS`, `CREATEDB` or `CREATEROLE`.
- Use TLS with certificate verification for remote database connections. Keep credentials in the hosting secret store, never in `.env` committed to Git or in a browser bundle.
- Restore a backup into a separate database and exercise login, tenant isolation, fee restrictions, portal expiry/revocation and audit access before go-live.

## 2. Migration path

### New isolated database

1. Create the database and restricted runtime role using the reviewed provider procedure.
2. Set trusted PostgreSQL connection variables for `psql`; use the correct CA and `sslmode=verify-full` when remote.
3. From `backend/`, run `bash scripts/migrate-fresh.sh`. It checks PostgreSQL 15+, refuses an existing `mindcrm` schema and checks the runtime role. It applies the numbered `db/001_*.sql` through `db/034_*.sql` files in order.
4. Inspect the output and migration state; provision verified users/workspaces separately. The migration runner deliberately does not create user accounts or load demo data.

### Existing database

1. Take a verified backup and rehearse the change on a restored copy.
2. Confirm the current applied migration number from the operator's migration ledger/release records. Do not run the fresh installer against an existing schema.
3. Apply only missing reviewed migrations in numeric order with the migration-owner connection: `032_legal.sql`, `033_cause_list.sql`, then `034_chamber_ops.sql` where absent. Respect each file's transaction; stop on any error and inspect before retrying.
4. Verify runtime grants, RLS policies, `legal_portal_view`, `legal_case_board`, unique constraints and migration completion before deploying application code.

**Bundling caveat:** at base commit `e06a407`, `scripts/bundle-migrations.cjs` hard-codes a 30-migration count and therefore refuses a 001–034 tree. Do not use that bundler until its count/validation is updated and reviewed. The fresh installer uses a numbered glob; it is still fresh-schema-only.

## 3. Application configuration

Start from `backend/.env.example`, then configure only values required for the selected environment. The existing example includes:

- `DATABASE_URL` — runtime database URL; keep secret and TLS-verified.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` — authentication configuration used by the API integration.
- `PORT` — service listen port.
- `MINDCRM_MFA_POLICY` — review the selected `enrolled`/`required` policy with the identity setup.
- `MINDCRM_RATE_LIMIT_PER_MINUTE` — per-process limit; account for replicas because the documented limiter is process-local.
- `MINDCRM_ATTACHMENT_MODE` — leave `disabled` unless scanning/storage controls are configured and verified.
- Optional `MINDCRM_AD_COURT_IDS` and `MINDCRM_HCD_COURT_IDS` — cause-list bench identifiers; HCD labels remain unresolved placeholders without maintained mapping.

Do not enable platform-operator, gateway, OpenAI, invite, scanning or object-storage settings unless the separate operator/security procedure is approved. The `.env.example` contains the current reference list; verify it against the release build.

## 4. Build and test gate

From `backend/`, use Node 22+ as specified by `package.json`, install from the reviewed lockfile when present, run `npm run build`, then `npm test`. Integration tests that require PostgreSQL/auth services need an isolated test database and test credentials; do not point them at production. Capture test output and database migration verification in the release record.

At the time of this runbook, no claim is made that a production database, SMTP, WhatsApp Business API or SMS provider exists. The chamber outbox/deep links are manual-send flows; automatic message delivery is not included in the handoff.

## 5. Cause-list evening job

1. Review Supreme Court site terms/robots policy and obtain any required written permission before automated commercial fetching. That review is explicitly open in `backend/CAUSE_LIST.md`.
2. Build the service (`npm run build`) so `dist/cause-list.js` exists. Give the one-shot job a restricted `DATABASE_URL` suitable for the documented ingest; keep secrets in the scheduler environment.
3. Configure the scheduler timezone as `Asia/Dhaka`. The documented suggestion is 17:00, 19:00, 21:00 and 23:00 Sunday–Thursday, fetching tomorrow's lists. Default bench discovery uses Appellate Division IDs 1, 4, 89, 126 and an HCD scan range; verify/cap this configuration with the Judiciary's permission and current bench map.
4. Invoke `node scripts/cause-list-job.cjs` with a polite delay (default 1000 ms). Use `--date YYYY-MM-DD` only for controlled runs. The script records per-bench results; check logs and tenant errors. It exits nonzero on configuration/database failure and tenant errors, but individual bench fetch failures may be recorded without aborting the entire job.
5. No evening digest or automated client alert sender is documented as implemented. Monitor the pending fuzzy confirmation queue and verify each exact/connected match against the official list and order sheet.

## 6. Backup and restore

- Use `bash scripts/backup.sh /private/path/name.dump` from a trusted operator host. It refuses overwrite, checks `psql`/`pg_dump`/`pg_restore` major versions against the server, creates a custom-format dump for schema `mindcrm`, and sets restrictive file permissions.
- Encrypt and access-control backups; never commit, email or place them in public object storage. The database dump covers schema data only. If private object storage contains attachment bytes, back up and restore those objects separately and validate their references.
- Restore to a separate isolated PostgreSQL instance using compatible `pg_restore`; inspect errors, run application smoke checks, test RLS with runtime roles, and record recovery time. A successful dump is not a tested restore.
- Set retention and deletion schedules with the organization's legal/privacy owner; do not invent a universal retention period.

## 7. Go-live checks

- Routes for chamber board, clients board, checklist, notifications, reminders, handlers, handover and timeline are confirmed registered and ordered before generic resource routes.
- `legal:fees` is absent from general Member permissions; a non-fee user cannot retrieve fee amounts or create a message that reveals them.
- Client portal responses contain only approved fields; raw portal token shown once; expired/revoked links fail closed.
- Cause-list disclaimer appears wherever a match is displayed, official URLs are accessible, and fuzzy matches require confirmation.
- Accessibility, A4 print output, backup restore, audit-log access and incident contacts are checked on the actual deployment.
