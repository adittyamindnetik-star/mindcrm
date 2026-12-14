# Legal trial UI → API wiring plan

**Baseline inspected:** commit 9f81631, 14 Dec 2026. Read-only review of backend/trial/legal.html, backend/LEGAL.md, backend/CHAMBER_OPS.md and docs/legal/openapi.yaml. The OpenAPI file describes version 0.1.0-reference and instructs operators to verify the deployed build. This document is a plan; no UI/API code was changed.

## What exists at the inspected baseline

The trial screen initializes a single browser object named DB from localStorage key mindlegal, falling back to seeded records. Its local record collections are clients, cases, matters, orders, tasks, docs, files, holidays, notifications and team. UI preferences are separate keys: mindlegal-nav-groups, mindlegal-theme, mindlegal-onboard-dismissed, mindlegal-lang, mindlegal-last-backup-at, mindlegal-autobackup and mindlegal-autolock.

The Connect API action currently prompts for a workspace UUID and bearer token in the browser, then GETs clients?limit=100, cases?limit=100, matters?limit=100 and orders?limit=100. It maps those four responses into the local DB, calls save(), and renders the page. Its error message says local workspace remains unchanged on failure. It does not keep that token in localStorage. The other UI collections and edits remain local in this code path; the single local save stores data back under mindlegal.

The current UI sign-in/role controls and this manual API token prompt are not evidence of an integrated authenticated workspace session. Treat the data as a local demo until a tested auth/session flow and write path exist. The localStorage object is not an authorization boundary.

## Authenticated request contract

The documented API base is /v1/legal. The OpenAPI reference declares bearer authentication and X-Workspace, a tenant/workspace UUID header. Documented permission scopes include legal:read, legal:write and legal:fees. A client must never choose a workspace by arbitrary prompt after login; derive the active workspace from the authenticated membership/session and validate membership on the server. Client-side role hiding is not security.

Target flow:

1. Authenticate with the configured identity provider using the application’s approved login/session client. Obtain the short-lived access token from its session API; do not invent a new credential endpoint.
2. Resolve active workspace from the authenticated user's authorized memberships, then set Authorization: Bearer <access token> and X-Workspace: <authorized workspace UUID> for each legal request.
3. Keep the token in the provider-supported in-memory/session mechanism, not mindlegal, URL, export, debug logs or long-lived localStorage. Refresh/revoke through the identity provider. On sign-out, clear memory and cached server rows.
4. Handle 401 by refreshing once or returning to sign-in; 403 by showing an access-denied state; 409 by reloading the server row and asking the user to resolve a stale update; 5xx/network errors by preserving unsaved work as an explicit encrypted draft only if that capability has been designed and approved.
5. Apply pagination, filters and fee permissions on the server response. Never infer authorization from UI role chips.

## Page and collection mapping

All paths below are relative to /v1/legal. Resource CRUD methods are limited to the documented resources: matters, cases, diary, orders, paper-files and documents. Confirm request/response fields and route registration against the exact release before implementation.

| UI page / local collection | Read target | Write/action target | Migration notes and gaps |
|---|---|---|---|
| Command / Today | GET /today, /reminders, /board, /clients-board; optional /cause-list/today. | Page actions should call the underlying case, diary, next-action or notification operation, not save the entire DB. | Dashboard aggregates must respect legal:fees. |
| Cases / cases | GET /board for handler/file/next-action summary; GET /cases with filters for register; GET /cases/{id}/timeline. | POST/PATCH /cases; PATCH /cases/{id}/next-action; POST /cases/{id}/handover; POST /cases/{id}/dispose; GET/POST/PATCH /cases/{id}/checklist and /checklist/{id}; GET billing endpoints only for fee-authorized roles. | Local IDs such as k1 are not server UUIDs. Build explicit ID crosswalk, preserve party_id, responsible_id, and version. Do not copy fee fields to local storage. |
| Matters / matters | GET /matters; GET /conflicts?q= before accepting/opening a matter. | POST/PATCH /matters; POST /matters/{id}/file when approved and ready. | Conflict search is advisory; owner/advocate resolves hits. |
| Diary / diary | GET /diary?date&view&court_system&handler_id&client_id; GET /today as needed. | POST /diary and PATCH /diary/{id} through documented generic resource routes. | Confirm date/timezone, source and relation validation. Avoid silent conversion of local dates. |
| Court Lists / listed entries | GET /cause-list/today; GET /cause-list/confirm. | POST /cause-list/confirm/{id}; POST /cause-list/run is Admin-only. | Matching must remain a review/confirmation flow. Do not claim a cause-list entry is an order. |
| Clients / clients | GET /clients and GET /clients-board; GET /clients/{id}/history. | POST/PATCH /clients. | API client ID is party ID. Confirm search and pagination semantics. |
| Files / files / docs | GET /file-register, /pull-list and generic /paper-files or /documents; case checklist endpoints for requested/received status. | POST/PATCH /paper-files or /documents; checklist endpoints. | File metadata/location is not necessarily binary document upload/download. Verify attachment route, storage ACL, size limits and private access before surfacing documents. |
| Work / tasks | GET /reminders, /handlers, /board and case timelines for due work/ownership. | PATCH /cases/{id}/next-action and POST /cases/{id}/handover. | The OpenAPI generic resource enum does not include tasks. No dedicated task CRUD route appears in the reference. Keep the local tasks page in demo mode or design/review a contract before wiring task writes. |
| Chamber / team | GET /handlers and relevant reports. Identity membership/roles from the configured identity/admin surface. | Team/role administration through the existing authorized identity/admin flow. | No legal team CRUD route is documented; do not invent one. |
| Reminders / notifications | GET /reminders and GET /notifications. | POST /notifications creates a draft; PATCH /notifications/{id} marks status. POST /reminders/hearings queues idempotent hearing reminders. | API docs specify manual send-link where supported; no live external send implied. Avoid sensitive body and unauthorized fee details. |
| Activity / history | GET /cases/{id}/timeline and GET /clients/{id}/history. | Mutations should generate audited server events. | No separate global activity-list endpoint appears in the documented path list; do not map local activity to a guessed URL. |
| Reports | GET /reports?kind&from&to&...; GET /fees with legal:fees; GET /cause-list/parity when authorized. | No report mutation path. | Fee aging and fee fields require server permission. Download only approved report columns. |
| Holidays / holidays | No dedicated holidays path appears in the reference. | Keep as reviewed reference data or propose a separate API contract/migration. | Do not sync user-maintained local holidays to a guessed resource. |
| Local preferences | Keep nav expansion, theme, language and onboarding preferences local if product/privacy review approves. | Local preference actions only. | Never keep canonical client/case/work data, access tokens or authorization state here. |

## Page-by-page migration sequence

1. **Inventory and backup:** export a synthetic/demo workspace and record collection counts. For a real tenant, use an approved server backup/export and recovery process. Preserve a read-only source snapshot; do not assume local browser export contains server data.
2. **Define schema adapter:** document each local field to API field mapping, date/number/status conversions, null behavior, UUID identity and fee permission. Create a crosswalk for every old local ID to a server ID. Report collisions; never merge on name alone.
3. **Identity first:** replace local role-only access with the authenticated identity session and authorized workspace selection. Test 401, 403, sign-out, session expiry and workspace tampering before data migration.
4. **Read-only pilot by page:** clients and cases first; then matters/conflicts, diary, file register/checklist, handlers/work, notification drafts and reports; cause lists after human confirmation workflow. Compare source/API counts and selected records without showing fees to unauthorized roles.
5. **Write one page at a time:** add server writes and optimistic version handling for that page. Validate audit event, tenant scope, role permissions, related IDs and error recovery. Do not dual-write full snapshots to API and localStorage.
6. **Cut over canonical reads:** only after parity and access tests, have the page read server data. Keep local export as a separately controlled migration snapshot, not as the active fallback database.
7. **Retire local canonical records:** after owner sign-off and export verification, remove or quarantine mindlegal data from the production workflow. Keep only approved interface preferences. Define cleanup/retention and shared-device sign-out.
8. **Rollback:** stop writes to the failing surface, return to last known-good application version in read-only mode, and reconcile any server mutations using audit/version data. Never overwrite newer server records with an older local snapshot.

## Readiness gates

- [ ] Exact API routes and schemas verified against deployed build, not only this reference.
- [ ] Auth token and X-Workspace derive from membership, not user-supplied arbitrary values.
- [ ] Fee visibility verified in API payloads, browser memory, cache, exports and reports.
- [ ] Every local collection has an explicit mapped route, documented gap or approved local-only status.
- [ ] Pagination beyond 100, search filters, empty responses and network retry tested.
- [ ] Duplicate/import crosswalk reviewed by chamber owner.
- [ ] Audit, RLS, version conflict and restore tests pass in isolated staging.
- [ ] Real-data cutover and rollback are separately approved.

**Unverified:** deployed API route registration and schemas, identity-provider session integration, complete auth behavior in trial controls, task CRUD route, global activity endpoint, holidays endpoint, binary file attachment routes, and migration safety for any real chamber dataset.