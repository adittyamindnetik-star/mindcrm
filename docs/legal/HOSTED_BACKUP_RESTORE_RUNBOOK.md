# Hosted backup and restore runbook

For authorized operators. Rehearse in an isolated database before relying on recovery. This runbook does not execute a backup or restore. Never paste connection strings, tokens or client records into tickets.

## Prepare

- Record the release SHA, database provider, PostgreSQL version, database size, backup owner and approved recovery point and recovery time objectives.
- Use a dedicated trusted operator connection with verified TLS. Confirm the provider's direct or session connection supports pg_dump and pg_restore. Keep credentials in a protected secret store or restricted PostgreSQL service/passfile configuration.
- Inventory data outside the mindcrm schema, including Supabase Auth identities, private object storage, object versions and configuration. The repository backup script dumps only the mindcrm schema. Arrange separate approved backups and restoration procedures for other required resources.
- Choose encrypted offsite storage, retention and access controls. Confirm provider backup windows and quotas. A provider snapshot alone does not establish an independent recoverable copy.

## Backup

1. Schedule an approved backup window and check available space. Use a dedicated restricted directory on durable operator storage.
2. Review deploy/scripts/backup.sh and its retention behavior. It uses pg_dump custom format for the mindcrm schema and prunes matching local files older than RETENTION_DAYS. Confirm the directory and retention policy before running it.
3. Run the approved backup procedure with DATABASE_URL supplied securely to the operator environment. Avoid shell tracing. Connection arguments may be visible to local process observers, so use a trusted isolated operator host.
4. Verify pg_restore --list succeeds and compute a checksum. Copy the archive and checksum to encrypted offsite storage. Verify the copied checksum and record backup time, size, owner and location without credentials.
5. Alert on failure or missed backup. Confirm object storage backup and identity recovery separately. Test restoration on the agreed schedule.

## Restore rehearsal

1. Obtain approval and provision an empty isolated target with compatible PostgreSQL, required extensions and roles. Never point the restore at the active database. Confirm the target independently with a second operator.
2. Retrieve and decrypt the approved backup in restricted storage. Verify its checksum and archive listing. Review ownership, grants, policies and dependencies.
3. Review deploy/scripts/restore.sh. It requires MINDCRM_RESTORE_CONFIRM=RESTORE-TO-EMPTY-DB and interactive confirmation. Its schema check is an additional guard and cannot identify the correct environment. Supply the isolated target only.
4. Restore required private objects and identity configuration through their approved procedures. Verify data counts, constraints, RLS, runtime grants and sample synthetic file checksums. Run authenticated legal smoke checks and negative tenant tests.
5. Record elapsed recovery time and data loss window against agreed objectives. Destroy the rehearsal environment and temporary decrypted files according to policy.

## Incident recovery

Pause writes if integrity is uncertain. Preserve the current state and identify changes since the backup. Restore to an isolated target, reconcile intervening writes and obtain approval for a controlled cutover. Verify access, pending jobs and audit continuity. Keep rollback ownership and communications explicit.

No hosted restore, backup schedule or recovery objective has been verified by this document.
