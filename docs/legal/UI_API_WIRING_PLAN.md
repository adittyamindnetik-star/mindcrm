# Legal UI to API wiring plan

Implementation plan for a separately authorized integration branch. The protected legal.html and backend files are unchanged by this plan. Verify route contracts against the pinned release before connecting each screen.

## Session and transport

Use Supabase Auth for sign-in and refresh. Select a workspace from verified memberships, then call /v1/me with the bearer token and X-Workspace header. The server verifies identity and membership on every request. Clear in-memory data and cancel requests on sign-out or workspace switch. On 401 refresh once through the auth client or require sign-in. Treat 403 as denied access. Never fall back to local data as if it were live. Keep tokens out of URLs and logs.

Reuse legal-api.js and its error mapping. Use abort signals and request generations to discard stale results. Show loading, empty, denied, offline and retry states. Limit page size, reset offset on filter changes and use server ordering. Retry safe reads with bounded backoff. Retry writes only with an endpoint-supported idempotency mechanism or after verifying the outcome.

## Page map

Paths below are under /v1. Writes require separate approval and server validation.

| Page | Read mapping | Actions and acceptance |
| --- | --- | --- |
| One View | GET /legal/board, /legal/clients-board | Filter and page on server. Open detail by ID. The existing read-only preview covers these views. |
| Today | GET /legal/today | Use tenant date. Open source diary or case records. Never derive legal deadlines from a local clock. |
| Diary | GET /legal/diary, /legal/cause-list/today, /legal/cause-list/confirm | Review source and confirm through POST /legal/cause-list/confirm/:id only after explicit review. Validate date and outcome. |
| Cases | GET /legal/cases, /legal/board, /legal/cases/:id/timeline, /legal/cases/:id/checklist | Map next action PATCH, handover POST and checklist actions to their specific routes. Validate version and permissions. |
| Matters | GET /legal/matters, /legal/conflicts | POST /legal/matters and /legal/matters/:id/file after conflict review. Name matches require human assessment. |
| Work | GET /records/tasks | Verify task resource shape and permissions before connecting POST /tasks/:id/complete. |
| Clients | GET /legal/clients-board, /legal/clients/:id/history | POST /legal/clients and PATCH /legal/clients/:id. Portal link issue/revoke requires explicit confirmation. |
| Chamber | GET /legal/file-register, /legal/handlers, /legal/case-health | Open source case actions. Verify paper-file writes against /legal/paper-files. |
| Reminders | GET /legal/reminders, /legal/notifications | Create drafts via POST /legal/notifications. Review recipient, consent and fee authorization. Do not equate queued with delivered. |
| Activity | GET /legal/cases/:id/timeline | Show case history. GET /audit requires audit:read and is limited to 100 events. Label coverage. |
| Reports | GET /legal/reports, /legal/fees | Validate report parameters and permissions. Suppress restricted fee data and review exports. |

Generic resource operations and specialized routes have different payloads. Confirm schemas in the current source and OpenAPI before enabling writes. Avoid mapping unsupported UI controls to guessed endpoints.

## Rollout

1. Pin a release and verify CSP, authentication, workspace isolation and fee privacy in staging.
2. Enable read-only One View and Cases behind a reviewed flag. Compare fictional fixtures and pagination.
3. Wire remaining reads page by page. Keep legacy local mode visibly separate.
4. Enable one mutation at a time with permission checks, conflict handling and audit verification. Ask the user to resolve uncertain writes.
5. Test keyboard, Bangla, mobile, print and session expiry. Record acceptance evidence per page. Roll back by disabling the flag and preserving server records.

No live API integration or browser acceptance was performed for this plan.
