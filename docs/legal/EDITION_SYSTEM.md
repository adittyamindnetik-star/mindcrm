# Workspace edition design (standalone)

`backend/src/edition.ts` describes `chamber`, `trading` and `both` editions,
module visibility, baseline permission bundles and a permission-filtered nav
descriptor generator. The module is **not wired** to `main.ts`, the UI, tenant
provisioning or route authorization. Hiding a nav item is not an authorization
check; each API must continue to enforce its existing authenticated
permission.

## Visibility matrix

| Module | Chamber | Trading | Both | Permission gate used by nav helper |
|---|---:|---:|---:|---|
| Dashboard | ✓ | ✓ | ✓ | `dashboard:read` |
| Clients | ✓ | ✓ | ✓ | `legal:read` / `organizations:read` |
| Cases, matters, court diary, court lists | ✓ | — | ✓ | `legal:read` |
| Chamber operations | ✓ | — | ✓ | `legal:read` |
| Legal billing | ✓ | — | ✓ | `legal:fees` |
| Leads, deals, quotations, invoices, catalog, suppliers, warehouses | — | ✓ | ✓ | Existing read permission for each module |

The matrix is a product/navigation description. It does not claim all UI
screens are integrated with the edition selector. Shared clients use different
existing read permissions in the two product areas.

## Permission bundles

- Trading member baseline mirrors `031_default_member_role.sql`; this module
  does not write `role_permissions`.
- Chamber member baseline contains `dashboard:read`, `legal:read` and
  `legal:write`. `legal:fees` remains a separate privileged permission.
- `both` is the union of the baseline capabilities. It grants no permissions
  and does not override existing route authorization.

## Migration draft 036 — not applied

`backend/db/036_edition.sql` remains a draft and is not applied in this task.
It creates `workspace_editions` with tenant-scoped forced RLS, a check-constrained
edition, and an `edition_source` marker. Backfill classifies a tenant as
`chamber` if legal client/matter/case/diary/order/file/document/portal,
cause-list, checklist, notification or legal billing-link data exists; tenants
without those records become `both`. Backfill rows are marked
`migration_backfill`. A future reviewed admin edit must set `edition_source` to
`admin`, which the idempotent backfill preserves. The migration makes no role
permission changes and grants runtime only select/insert/update on the table.

The script uses `CREATE TABLE IF NOT EXISTS`, adds the marker column safely for
the earlier draft shape, checks the marker constraint, replaces the tenant
policy deterministically, and upserts inferred rows. Rerunning it will refresh
only rows still marked as migration-derived. It does not make the migration
safe to apply to an unreviewed production database: test against the exact
schema and verify every referenced legal table exists after 035.

### Review and rollback notes

1. Review as a database owner and check prerequisites 001–035, runtime role,
   RLS helper, policy names, and every union source table against the target
   schema. The deployment pack skips 036 by default.
2. On a disposable PostgreSQL database, apply 036 twice and verify the second
   run leaves rows/permissions intact; inspect tenant A/B visibility as
   `mindcrm_runtime`; verify legal tenants are `chamber`, empty tenants `both`,
   and a row marked `admin` remains unchanged after rerun.
3. Back up and test restore before any approved live application. Review
   production tenant classification with the chamber owner.
4. No automatic down migration is supplied. Rollback after writes requires
   an approved data export and impact review. Only while no edition changes or
   dependent consumers exist may an owner take a verified backup and manually
   drop the table/policy; dropping loses the workspace settings. Do not roll
   back by deleting rows while application consumers are active.
5. Add a permission-checked, audited admin update route and tenant provisioning
   default before exposing a UI control. The route must set `edition_source`
   to `admin`, update version/timestamp, and reject stale versions.

## Verification limits

Tests check helper behavior and static migration safeguards only. No migration
was applied, and tenant classification, RLS policy, cross-tenant access,
rollback, route integration and new-tenant provisioning remain unverified.
