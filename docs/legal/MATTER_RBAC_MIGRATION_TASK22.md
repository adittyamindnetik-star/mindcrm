# Matter RBAC migration design

Status: design for review. No migration is applied and no existing authorization is changed. The current legal:read/write/fees permissions and tenant isolation remain necessary gates.

## Proposed data model

Use tenant-scoped `legal_matter_grants` with (tenant_id, matter_id, member_id, access_level, granted_by, granted_at, revoked_at, version). Composite foreign keys reference legal_matters and members. Keep one current grant per member/matter, with a separate append-only audit trail for changes. Proposed levels are read, contribute and manage. Fees remain separately gated by legal:fees. A grant never expands tenant membership or overrides private-document ownership.

Cases with matter_id inherit the matter policy. Cases without a matter require a separate case grant model or an explicit reviewed migration into matters. Do not infer access from a matching client name. Define scope for linked diary entries, checklist, documents, paper files, notifications, billing, reports, portal and exports. Records linked to multiple matters require access to all linked matters; unlinked or ambiguous records go to an owner review queue. Shared client identity and history need separate redaction rules.

## Enforcement and migration

1. Inventory matter/case links, members, orphan records and current permissions. Snapshot counts and back up before any change. Review cross-tenant foreign keys and duplicate links.
2. Add tables and indexes with tenant RLS and least-privilege grants. Match the repository's verified session tenant mechanism. Test with the actual runtime role, including table owner and RLS bypass behavior. Keep enforcement behind a disabled flag.
3. Backfill proposed grants into a review report. Responsible counsel is a candidate, subject to active membership. Require explicit approval for shared access and legacy unlinked records. Avoid broad automatic grants. Record provenance and audit each change.
4. Implement server-side authorization on every read/write and nested relation. Apply predicates before pagination, aggregation and search. Enforce both source and destination access when relinking records. Check write level and base permissions independently. Prevent privilege escalation in grant management.
5. Run shadow comparisons with restricted test accounts. Review unexpected denials and exposures. Enable only after all legacy records have a reviewed disposition. Revoke access immediately on membership suspension and invalidate permission caches.
6. Pilot one workspace, monitor denied requests without logging client details, then expand after sign-off.

## Rollback and verification

Disable the new feature flag only through an approved rollback decision because it restores broader legacy access. Retain grant and audit tables for investigation. If confidentiality is at risk, suspend affected access until repaired. Restore from an isolated backup only after verifying recovery scope.

Test tenant A/B, assigned/unassigned counsel, read-only writes, revoked grants, fee redaction, case without matter, private documents, reports, search, exports, portal tokens and concurrent revocation. Verify SQL views and background workers cannot bypass predicates. This design needs schema and legal/privacy review before implementation.
