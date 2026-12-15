# Client dashboard security test specification

Release gate for the proposed client dashboard. Run only in an authorized isolated environment with fictional clients, two workspaces and separate staff identities. This specification does not establish that a portal is deployed.

## Setup

Create A and B workspaces, two clients in A, and one client in B. Give a junior limited permissions. Prepare published and private documents, a fee-bearing case and expiring and revoked links. Capture redacted request IDs and responses. Never record raw tokens in test evidence.

| ID | Action | Expected result |
| --- | --- | --- |
| P01 | A client requests B's case, invoice or download ID | Denied without revealing existence |
| P02 | A client substitutes the other A client's IDs | Denied even within the same workspace |
| P03 | Open expired, revoked, unknown or reused invitation | Denied; no client information |
| P04 | Revoke access during an active session | Subsequent reads and downloads denied |
| P05 | Request private draft, internal notes or unshared fee fields | No private content or metadata returned |
| P06 | Junior without legal:fees requests board, exports and billing | Fees absent or access denied according to route |
| P07 | Inject HTML, script-shaped names and quotes into notes | Rendered as text; no execution |
| P08 | Submit repeated token guesses and excessive requests | Rate limited; no token disclosure |
| P09 | Reuse download link after revocation or expiry | Denied; private storage is not publicly readable |
| P10 | Submit cross-site state-changing request with session cookies | Rejected by CSRF protections |
| P11 | Replay payment callback or alter amount and merchant | No duplicate posting; mismatches rejected |
| P12 | Inspect URLs, logs, cache and browser history | No credentials, raw tokens or private cached responses |

## Additional checks

Test session cookie Secure, HttpOnly and SameSite settings, session rotation, invitation expiry and generic error messages. Inspect referrer policy and cache-control for private pages. Check audit entries for issue, read and revocation without storing secrets. Exercise parallel requests and a multi-process deployment behind the real proxy.

Existing SQL legal_portal_view permits a NULL expiry and returns fee due for tell_client cases. Review whether that behavior meets the proposed dashboard policy. The one-time session exchange and immediate session revocation in the design require separate implementation verification.

## Evidence

Record app SHA, migration checksums, role, test ID, redacted response, expected and actual results. Block release on disclosure, unauthorized writes or ineffective revocation. Static inspection cannot replace authenticated staging tests. No live security tests were run for this specification.
