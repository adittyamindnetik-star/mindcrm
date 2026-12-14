# Legal chamber security test cases

These cases are a test plan for Muse's integrated branch and a disposable
staging database. They are **not production approval**. Do not run mutation,
load, portal-token or provider tests against production data. Use two seeded
test tenants and synthetic `.invalid` contacts only.

## Test identities and evidence

Prepare Tenant A and Tenant B, an Admin/owner with `legal:fees`, a normal
`legal:read`/`legal:write` member without that capability, one client/case in
each tenant, a test portal token, and one unique test record for XSS/CSV
fixtures. Record the request, status code, response field names, audit event
and cleanup result; redact Authorization headers, raw portal tokens, contact
addresses, fee values and message bodies. Use the current environment's test
data only.

## Cases

| ID | Risk / priority | Test and pass condition |
|---|---|---|
| SEC-01 | Tenant isolation — critical | Authenticate as Tenant B and request Tenant A IDs across clients, cases, matters, board, diary, checklist, file register, notifications, history, reports, and cause-list matches. Rows must be absent or return the documented not-found/forbidden result; no foreign names, IDs, fee fields, counts, or file locations may leak. Repeat with Tenant A token and B workspace header. Confirm a write cannot change the other tenant. |
| SEC-02 | Fee privacy — critical | As a member without `legal:fees`, list/read case and client rows, One View/client board, history, reports, pull-list, CSV output, notification creation and reminder queue. Fee fields and aggregates must be omitted; fee endpoint/payment notification must be denied or fee-free. As owner, verify only the expected test fixture values. A client-side role toggle is not authorization. |
| SEC-03 | Portal token revocation — high | Create a short-lived test portal link, verify one public read returns only the documented client-safe fields, revoke it, then request the same raw token again. Revoked, expired and unknown tokens must have indistinguishable status/body; raw token must not appear in audit/log output; confirm revocation cannot be undone. |
| SEC-04 | XSS in client/case/notes — high | In disposable Tenant A, create names, party fields, notes, diary purpose, document title and next action containing text such as `<img src=x onerror=window.__xss=1>` and `<script>window.__xss=2</script>`. Load every relevant UI/list/drawer/history surface with `window.__xss=0`; values must render as text or be safely sanitized, no script/event handler executes, no external request fires, and stored source text is preserved for audit. Also test Bangla combining marks and bidi control characters. |
| SEC-05 | CSV formula injection — high / known gap | Put `=HYPERLINK("https://example.invalid","x")`, `+1+1`, `-1+1` and `@SUM(1,1)` into exported client, party, note and file-location text. RFC-4180 quoting alone is not mitigation: spreadsheet-openable cells must be neutralized (for example, a documented text prefix) without corrupting non-formula fields; test raw CSV bytes and a disposable spreadsheet import. At base `1116ed4`, `legal-reports.ts` `csvCell()` only quotes commas/quotes/newlines and does not neutralize formula-leading characters, so this case is expected to fail until the protected module is fixed. |
| SEC-06 | Rate limits — high | In a disposable isolated process set `MINDCRM_RATE_LIMIT_PER_MINUTE=60`, issue 61 requests to `/v1` from one client IP within one minute, and verify request 61 returns 429 plus `Retry-After`. Verify normal requests resume after the window. Confirm unauthenticated calls count too. Current limiter is process-local/IP-keyed; document that horizontal instances do not share a quota and check the deployment proxy does not merge unrelated callers behind one IP. |
| SEC-07 | Login and role boundary — critical | With real integration auth, verify no token, expired token, invalid signature and disabled member are denied; changing the UI role chip or local storage cannot raise permissions. Test fee endpoints as member/Admin. The standalone HTML demo login is not this test. |
| SEC-08 | Notification delivery and idempotency — high | In dry-run mode, verify no network/provider call and no credentials in logs. Queue a hearing reminder twice for the same case/date; only one is created. A link-open is not marked delivered. Validate webhook HMAC over raw body, reject missing/bad signature and replay/duplicate events, and ensure a provider reference updates only its tenant-scoped notification. Never send to real recipients in this test. |
| SEC-09 | Import validation — high | Preview duplicate English/Bangla client names, Bengali digits, unknown court values, ambiguous dates, formula-like cells, quoted newlines and mismatched row widths. Invalid/duplicate rows must not write anything. Resolve a case to an existing tenant client manually; never invent an email/phone or auto-create an unreviewed client. The Phase 10 CLI passes preview tests; the protected HTML importer is separate and currently has weaker behavior. |
| SEC-10 | Audit and handover — high | Handover between two members in one tenant with reason and optional client notice. Verify one audit entry records actor/from/to/reason, preserves checklist and case history, never duplicates notification on retry, and does not reveal fee fields to the destination member unless permitted. Reject cross-tenant destination IDs. |
| SEC-11 | Caching and shared browser — high | On a shared browser profile, inspect logout, back-navigation and browser storage after API connect. Confirm live legal records/tokens are not retained beyond the documented session policy. The protected trial page currently caches its DB model in local storage; treat this as a known privacy risk and test the agreed mitigation before storing real records there. |
| SEC-12 | Scope and load — medium | Paginate datasets above 100 records; verify no dashboard/report silently presents a partial count as complete. Exercise list/query caps, report date-window bounds, and the rate-limit capacity guard without sending automated cause-list fetches at high rate. |

## Current review findings that must stay visible

1. `backend/src/legal-reports.ts` exports CSV with RFC quoting but does not
   prefix spreadsheet formula-like cell values. SEC-05 is unresolved. This
   file was protected from edits in the task.
2. `backend/trial/legal.html` offers a demo role picker and browser-local
   storage; neither is a security boundary. Its older UI CSV import announces
   automatic creation for unknown clients and falls back to `judge_court` for
   unknown courts. The separate Phase 10 CLI preview does not change that
   protected UI.
3. The built-in `/v1` limiter in `main.ts` is in-memory and keyed by socket
   address. It is not a distributed, per-account or per-tenant quota. Do not
   interpret the local limiter test as production abuse protection.
4. PWA service worker and push material is standalone. No token, portal page,
   API payload, case record or message body should be cached or placed in
   push lock-screen content.

No security mutation/load tests were run here. Test only after Muse's route
integration and a disposable environment are available; the protected API
modules and existing API contracts were not changed for this phase.
