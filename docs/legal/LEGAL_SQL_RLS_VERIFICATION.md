# Legal SQL migration verification and RLS test specification

Use an isolated disposable PostgreSQL database with fictional tenants A and B. This checklist does not execute migrations or tests. Obtain database-owner approval before any environment change.

## Migration review

- Pin the release SHA. Inventory numbered SQL files and compare against the actual applied migration ledger. Review dependencies and transactions in 032 legal, 033 cause list, 034 chamber operations, 035 billing, 036 edition, 037 legal logic, 038 subscription and 039 legal indexes where present.
- Inspect each file for data backfills, locks, privileges, views and function security. Confirm the edition backfill preserves explicit decisions. Check index build impact and rollback compatibility.
- Verify a restorable backup and rehearse on an isolated copy. Apply only approved missing files in order with psql ON_ERROR_STOP. Record checksums and results. Stop on error and inspect the transaction state.
- Verify all expected tables, constraints, indexes, grants and policy definitions. Review runtime role membership and ownership. The runtime role must lack superuser and BYPASSRLS privileges.
- Check security_invoker on tenant-facing views and explicit grants on SECURITY DEFINER functions. Cause-list entries and fetch runs are intentionally global public reference data, while matches are tenant scoped.

## Read-only inspection examples

Run these with a reviewed connection. Inspect definitions and privileges against the migration files, including inherited grants.

```sql
SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
FROM pg_roles WHERE rolname = 'mindcrm_runtime';

SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'mindcrm' AND c.relkind IN ('r','p')
  AND (c.relname LIKE 'legal_%' OR c.relname IN
       ('cause_list_matches','workspace_editions'))
ORDER BY c.relname;

SELECT tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'mindcrm'
ORDER BY tablename, policyname;
```

## Behavioral tests

Seed two fictional tenants with separate members, cases, documents and invoices. Use the runtime role for RLS tests and separate authenticated users for HTTP tests. Establish transaction-local context using the same pattern as db.ts. Roll back test writes.

| Test | Expected result |
| --- | --- |
| Tenant A selects B cases, diary, checklist and billing links | No B rows |
| Tenant A inserts or changes tenant_id to B | Denied by policy or constraints |
| Missing tenant context | No tenant rows returned; writes denied |
| Runtime role attempts to bypass RLS or alter policies | Denied |
| Cross-tenant foreign key | Rejected |
| Junior without legal:fees reads board and exports | No fee fields or amounts |
| Authenticated A supplies B workspace header | Membership check denies access |
| Portal token is expired or revoked | No client data returned |
| Runtime updates append-only ledger entries | Denied where append-only grants apply |
| Transaction ends and pooled connection is reused | Previous tenant context does not persist |

Test views and SECURITY DEFINER entry points separately. A SQL session that sets tenant context is a policy test, and does not verify HTTP authentication. Verify portal functions return only explicitly shared data and inspect their effective owner privileges.

## Evidence and release gate

Record SHA, PostgreSQL version, role, migration checksums, test IDs and redacted results. Include negative tests and concurrent requests. Any unexpected disclosure or write blocks release. No live PostgreSQL rehearsal was performed for this specification.
