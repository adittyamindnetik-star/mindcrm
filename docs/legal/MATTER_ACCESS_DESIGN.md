# Matter-level access design

Proposed design for a separately approved server and database change. Current legal:read/write checks require all scope and Admin bypasses permission checks. Role labels and the existing tenant RLS policy do not establish matter-level confidentiality.

## Model

Propose tenant-scoped access groups and explicit grants linking a matter or case to a member or group. Each grant carries allowed actions, effective dates, grantor, reason and version. Enforce composite tenant foreign keys and uniqueness. Maintain group membership separately. A case filed from a matter inherits a reviewed snapshot of grants in the same transaction. Resolve conflicting grants explicitly.

Start with deny by default. Require active membership, the route's legal permission and an active object grant. Fee access remains a separate legal:fees check. Do not infer access from a display name or responsible_id alone. Decide whether a privileged break-glass role is permitted. If so, require time-limited approval, reason and audit. The existing Admin bypass needs an explicit migration decision.

## Enforcement

- Apply a shared authorization predicate to lists, details, search, counts, exports, reports and mutations. Filter before aggregation and pagination.
- Check linked clients, documents, diary entries, notifications, billing and file downloads against the same matter access. Define access for records linked to multiple matters. Deny ambiguous cases pending review.
- Recheck grants in the write transaction. Lock or version the grant and record to prevent stale authorization during reassignment. Revoke sessions or invalidate permission caches promptly.
- Retain tenant RLS as a separate boundary. Review security-definer functions and views for bypasses. Public portal access must use a distinct, explicitly published scope.
- Return generic denial or not-found responses consistently. Avoid leaking inaccessible titles, counts, snippets and fee values.

## Rollout

Inventory existing routes and data. Dry-run a backfill with chamber owners, including unassigned and closed matters. Review exceptions before enforcing. Provide a controlled access review and rollback plan that preserves the original grants. Never silently broaden access on a missing grant.

## Acceptance

Use two tenants and multiple members in the same tenant. Test denied direct IDs, search, nested data, client history, reports, fee notifications and exports. Test grant expiry, group removal, concurrent revocation, case filing and reassignment. Verify audit events and emergency access review. Require independent security review before enabling.
