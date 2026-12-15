# Server RBAC enforcement specification

Proposed server contract for the legal integration. Changes to protected server files require separate authorization. This specification does not implement enforcement.

## Request boundary

Verify the bearer identity with the configured identity provider. Resolve the workspace from X-Workspace and verify active membership and active tenant. Set tenant context transaction-locally and use tenant predicates and RLS. Deny unknown, inactive or cross-tenant resources. Never trust a role, tenant or fee flag supplied in a request body.

The current Admin role bypasses permission checks. The legal allow helper requires all scope. Role labels such as Counsel and Junior do not create case-level restrictions. If own/team legal access is required, implement object-level authorization and verify every list, detail, search, export and mutation before granting it.

## Permission contract

| Operation | Required authorization |
| --- | --- |
| Legal register, diary, case and client reads | legal:read, workspace membership and any document visibility restrictions |
| Legal mutations, handover, checklist and cause confirmation | legal:write plus resource and state validation |
| Fee fields, billing, payment and retainer actions | legal:fees plus legal:write and applicable commercial permissions for writes |
| Notification creation | legal:write, verified client/case relationship and channel consent; payment content also requires legal:fees |
| Notification reads and updates | Check permissions and redact or deny restricted bodies and send links, including historical payment messages |
| Role and member administration | Authorized Admin under current server rules, explicit privilege-change audit |
| Audit review | audit:read, tenant scope and restricted report access |
| Public portal | Scoped token validation, expiry and revocation checks, approved shared fields only |

This table states the target contract. Verify the actual route-specific checks and commercial permissions before implementation. The admin role registry must support intended legal permissions before provisioning custom roles.

## Disclosure checks

Review nested fields, aggregate totals, exports, search, message bodies, send links and error responses. The current notification list returns stored bodies and send links under legal:read. Test whether a restricted member can read fee-bearing messages and close any disclosure before release. A permission check at creation alone cannot protect later reads.

Bind every linked case, client, document and invoice to the same workspace and permitted relationship. Reject mismatched client and case IDs. Recheck permissions on every request and after role changes. Use generic denial responses where existence would disclose information.

## Test matrix

Use two fictional tenants, Admin, restricted member and fee-authorized member. Exercise unauthenticated, revoked, cross-tenant and insufficient-permission requests. Test direct HTTP requests with UI controls bypassed. Include concurrent updates, stale versions, revoked invitations and pooled connection reuse.

Test fee-bearing notifications created by an authorized user then read by a restricted user. Verify no amounts or private links leak through reports, portal responses or nested objects. Record route, identity class, expected and actual results with redacted evidence. Block release for unauthorized disclosure or writes.

No live authorization tests were performed for this specification.
