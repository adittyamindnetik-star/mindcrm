# Deployment and rollback runbook

This pack is an operator starting point, not a completed production rollout.
Render configuration references an existing PostgreSQL URL and disables
automatic deploys. No service, database or migration was provisioned here.

## Before first deployment

1. Pin this repository branch/commit and review the generated container and
   Render blueprint. Provision managed PostgreSQL separately and confirm TLS,
   capacity, backups and network access.
2. Create the least-privilege `mindcrm_runtime` role through an approved owner
   process. Use a separate migration-owner secret for schema work.
3. Apply only the repository-approved migration sequence using the established
   migration process. `scripts/migrate-fresh.sh` is deliberately limited to
   fresh disposable databases and 001–035; it refuses to apply draft 036.
4. Test restore into an isolated database, verify `/health`, auth, tenant RLS,
   storage and critical legal workflows. Keep notification dry-run enabled.
5. Set secrets in the provider secret manager, not in YAML or images. Confirm
   the app's current required environment variables before launch.

## Routine release

- Back up and verify a restorable copy before schema changes.
- Deploy a reviewed immutable commit to a non-production environment first.
- Run smoke checks and inspect structured platform logs; do not use health alone
  as proof that database access policy or chamber workflows are correct.
- Promote only through the organization's approval process. This document
  provides no automatic deploy command.

## Rollback

1. Stop promotion and record the deployed commit, time window, error category,
   request IDs and affected tenant scope. Do not capture client names or fees in
   the incident record.
2. If only application code changed and the schema remains backward compatible,
   redeploy the last known-good immutable image/commit using the host's reviewed
   rollback procedure.
3. If schema changed, do not assume rolling code back reverses database state.
   Pause writes if integrity is uncertain; take a forensic backup; assess the
   migration's explicit down/recovery plan with the database owner.
4. Restore only to an isolated empty database using `scripts/restore.sh`; verify
   data and access controls, then plan a controlled cutover. Do not overwrite
   the active database as an incident shortcut.
5. Confirm health, tenant isolation, fee privacy, file access and notification
   dry-run status. Document recovery and remaining uncertainty.

No automated reverse migration is supplied because several established SQL
migrations may be data-changing and a universal rollback would risk data loss.
