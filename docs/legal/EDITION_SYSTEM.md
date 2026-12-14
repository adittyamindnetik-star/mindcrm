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

The matrix is an edition-level product/navigation description. It does not
claim all UI screens are integrated with the edition selector. Shared clients
use different existing read permissions in the two product areas.

## Permission bundles

- Trading member baseline mirrors the existing `031_default_member_role.sql`
  permission list. It is a reference bundle only; the module does not write
  `role_permissions`.
- Chamber member bundle contains `dashboard:read`, `legal:read` and
  `legal:write`. `legal:fees` is deliberately listed as an optional privileged
  capability and is not included in the member bundle. Existing server fee
  gates remain authoritative.
- `both` is the union of the member baselines. It does not automatically
  combine a user's roles, grant permissions, or override existing scoping.

Before adoption, product/security owners must define Admin behavior, custom
roles, existing tenant migration policy and role provisioning for new
tenants. No policy is invented in this draft for those decisions.

## Migration draft 036

`backend/db/036_edition.sql` is a one-time additive **draft**. It creates a
tenant-scoped edition preference and backfills all existing tenants as `both`
to preserve current module availability. It adds RLS and runtime grants but
does not grant feature permissions or change existing role rows.

Safety requirements before application:

1. Confirm the migration owner/runtime roles, exact migration ordering and
   whether this new table fits the repository's migration process.
2. Apply to a disposable PostgreSQL database with current migrations 001–035
   and verify forced RLS, insert/update actor FK, tenant isolation and a
   same-tenant default row for every existing workspace.
3. Take and verify a restorable backup. Confirm all existing tenant editions
   are `both`; no records or existing permissions are deleted or rewritten.
4. Add an authenticated admin-only edition update route with audit/version
   checks before any UI writes to this table. Add tenant provisioning logic
   for new workspaces. Do not assume default privileges provide either.
5. Do not run the draft in the Phase 14 deployment runner by default. The
   current deployment pack intentionally applies only the established
   001–035 migration set until Muse reviews and marks 036 approved.

## Verification limits

Pure helper tests validate edition normalization, matrix membership, bundle
contents, navigation filtering and static migration invariants. No route,
permission guard, UI, PostgreSQL migration, RLS policy or tenant-provisioning
integration was changed or exercised. Permission names in the Trading bundle
are sourced from the current default Member migration; any future permission
catalog additions need explicit review.
