# Matter-level authorization design

Proposed extension to the [existing design](MATTER_ACCESS_DESIGN.md). Current legal checks use workspace permissions. This document does not change permissions or create database objects.

## Decision model

Require active workspace membership, the operation permission and an active grant for the matter or case. Grants identify a member or access group, allowed actions, effective interval, approver, reason and version. Enforce tenant-scoped references. Use deny by default for missing or ambiguous grants. Fee visibility also requires legal:fees. Keep professional assignment separate from authorization.

Define explicit inheritance when a matter becomes a case. Copy reviewed grants in the same transaction and record provenance. For documents linked to several matters, require access to all linked matters unless a separately reviewed publication policy permits otherwise. Restrict unlinked records until classified.

## Enforcement points

- Use a shared predicate before filtering, counting, searching, sorting and pagination. Apply it to direct reads, writes, exports, reports, history, notifications and downloads.
- Recheck grants inside mutations. Lock or version grants and records during concurrent reassignment and revocation.
- Retain tenant RLS and review security-definer functions and views. Define a time-limited, approved and audited emergency access path if the chamber requires one. Resolve the current Admin bypass explicitly.
- Public portal access needs its own published scope and revocation checks. Never expose internal grant membership.

## Rollout and acceptance

Inventory records and dry-run a grant backfill with chamber owners. Review unassigned and closed records. Compare proposed visibility per member before enabling enforcement. Keep an approved rollback and access-review record without silently broadening access.

Test two tenants and multiple members in one tenant. Verify direct IDs, nested results, counts, search, fee messages and exports. Test expiry, group removal, concurrent revocation, case filing and reassignment. Require independent security review before activation.
