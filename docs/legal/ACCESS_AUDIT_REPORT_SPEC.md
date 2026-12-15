# Legal access audit and report specification

This is a proposed review workflow. The current GET /v1/audit requires audit:read and returns up to 100 recent events for the workspace. It is not a complete historical export. Validate access and retention in staging.

## Evidence sources

- GET /v1/me provides the current workspace role and permissions. Admin returns a null permissions list because of its bypass.
- Existing audit events include actor, action, entity type, entity ID and timestamp. Role creation and update, invitation creation/revocation/claim and legal mutations have audit calls. Confirm event coverage with integration tests.
- A current membership/role snapshot is needed to review effective grants. Event history alone cannot establish current access. Check role changes and Admin bypass separately.

## Review report

Restrict access to approved reviewers. Include workspace, generated time and zone, reviewer, coverage window, role, membership state, permissions, scope and exceptions. Summarize invitation state, recent privilege changes and missing evidence. Separate observed facts from reviewer decisions.

For each event show timestamp, actor ID, action, target ID and decision reference. Display a clear partial-history warning when using the current 100-event endpoint. Do not infer that an absent event never occurred. Future full exports need bounded pagination, date filters and consistent ordering.

## Workflow

1. Verify reviewer access and record the review period.
2. Compare active members and role grants against owner-approved access. Flag Admin membership, fee grants, pending invitations and inactive staff.
3. Review privilege changes and unusual access with the owner. Record approval, exceptions, remediation owner and due date.
4. Recheck revoked membership and invitations in an isolated test. Record evidence without raw tokens or confidential case details.

## Security and retention

Do not export passwords, tokens, message bodies, fee amounts or client documents. Limit report recipients and store evidence privately. Define retention and deletion with the chamber's approved policy. Existing mutation events do not establish comprehensive read-access logging. Read auditing, export authorization and tamper resistance need separate design and verification.

## Acceptance checks

Use two fictional workspaces. Deny cross-workspace reports and unauthorized audit reads. Test role changes, revoked invitations and missing history. Confirm restricted values are absent from exports and access to the report is reviewed. No live audit report or database test was run for this specification.
