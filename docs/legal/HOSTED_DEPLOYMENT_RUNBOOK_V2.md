# Hosted deployment runbook v2

Operator checklist for a separately approved release. This document does not deploy, provision or migrate anything. Use an isolated staging environment first. Free plans have changing quotas and may be unsuitable for confidential chamber data.

## Choose the database topology

| Option | Auth | Database | Gate |
| --- | --- | --- | --- |
| Render + Supabase | Supabase Auth | Supabase Postgres | Verify project roles, TLS, pooling and backups |
| Render + Neon | Supabase Auth | Neon Postgres | Verify schema and role compatibility, issuer/subject mapping, extensions, network and TLS independently |

Use one authoritative application database per environment. Do not split a transaction across both databases or assume Supabase database policies transfer to Neon. The current backend calls Supabase Auth and uses DATABASE_URL for PostgreSQL. Keep staging identities and secrets separate from production.

## Preflight

- Pin the exact commit and review the migration inventory, API routes and environment reference. Disable automatic deploys until approval. Confirm a rollback owner and maintenance window.
- Verify the database version and required extensions against the SQL. Create a restricted mindcrm_runtime role and a separate migration owner. Runtime must not be superuser, table owner or BYPASSRLS.
- Confirm backups include the database and private object storage. Restore to an isolated target and verify checksums, tenant isolation and access controls.
- Review provider quotas, region, data-processing terms, retention and costs in the current dashboard. Use fictional data for free-tier rehearsals until confidentiality and hosting review is approved.

## Environment and connection

Set DATABASE_URL to the restricted runtime connection, SUPABASE_URL and SUPABASE_ANON_KEY to the intended Auth project, NODE_ENV=production and the host-provided PORT. Set PG_CA_CERT where required by the trusted CA configuration. Keep migration credentials separate. Review deploy/ENVIRONMENT.md for conditional variables. Store secrets in the host secret manager and rotate on exposure.

The current db.ts falls back to rejectUnauthorized=false for some remote SSL connections when PG_CA_CERT is absent. Treat verified TLS as a release gate and verify the actual connection configuration and certificate chain in staging. A URL containing sslmode alone does not prove certificate verification.

Keep notification dry-run enabled, external AI and platform operator features disabled, and private storage disabled until approved. Review MFA policy and rate-limit behavior behind the actual proxy. Do not put privileged keys into browser assets. Confirm the pool mode supports the transaction-local settings used by db.ts.

## Migration and startup

1. Rehearse reviewed migrations in numeric order on an isolated restored database. Compare the applied ledger with the release inventory, including 035–039 where present. Review each file and prerequisites. Never use a fresh installer on an existing schema.
2. Inspect backend/scripts/migrate-fresh.sh before use. It loops over numbered SQL files and does not itself enforce an approved migration allowlist. Use it only for an approved disposable fresh target after reviewing every file.
3. Apply approved missing migrations as the migration owner with ON_ERROR_STOP. Record each result and stop on error. Do not rerun blindly.
4. Verify RLS, grants, role membership, schema and application smoke checks. Configure Render health checks for /v1/health after confirming the route in the release. Check an authenticated board request separately.

## Cold start and operations

Render documents idle spin-down for free web services. Neon compute can also suspend. Rehearse after idle and record observed wake time. Show a retry message, use bounded retries for safe reads and avoid retrying writes without idempotency. Do not use artificial keep-alive traffic to bypass provider limits. Keep documents outside ephemeral web storage. Set quota alerts and an owner for backups.

## Rollback

Stop promotion and assess write integrity. If the schema is backward compatible, restore the last approved application revision through the host's authorized rollback process. For incompatible schema changes, pause writes, preserve a backup and rehearse restoration into a separate database. Reconcile intervening writes before any cutover. Never overwrite the active database as a shortcut. Recheck auth, tenant isolation, fee privacy and pending jobs.

## References and verification

- [Render free services](https://render.com/docs/free), [health checks](https://render.com/docs/health-checks), [environment variables](https://render.com/docs/configure-environment-variables)
- [Supabase database connections](https://supabase.com/docs/guides/database/connecting-to-postgres), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Neon connection and backup FAQ](https://neon.com/faqs)

Reviewed 15 December 2026. No hosted services, TLS connections, migrations, restores or wake times were tested for this runbook.
