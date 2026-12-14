# Hosted Legal API client

`backend/trial/legal-api.js` exposes a dependency-free browser/CommonJS client with 64 wrappers derived from the route decorators present in the supplied base commit (`backend/src/main.ts`). Use `createLegalApi({ supabase, getWorkspaceId, baseUrl, onSessionExpired })`; each `routes` function accepts `{params, query, body, signal, headers}`. Base URL defaults to `/v1`. `GET /legal/portal/:token` is the sole public route; other calls obtain the current Supabase session immediately before sending and set `Authorization: Bearer …` plus `X-Workspace`. The server must validate workspace membership; the header is a selector, not proof of access.

Errors expose `status, code, details, requestId, retryable`. No automatic retry is performed. Retry only idempotent reads after connectivity returns; never replay a write from this client automatically.

Offline queue design: keep queued drafts in memory by default, show them as unsent, and let the user review/retry manually. Do not persist access tokens or fee-bearing request bodies in a generic browser queue. A future durable queue requires encrypted storage, server idempotency keys, per-operation replay policy, explicit conflict review, and tenant/session revalidation. Billing payments, notification delivery, cause-list runs, handovers and portal-link actions must not auto-replay.

The route decorator list contains 64 operations; the OpenAPI reference file on this base describes only 48. Reconcile/update the reference spec before using it as a code-generation source. This client manifest follows the actual route decorator list and uses generic request/response shapes because route-specific payload typing is incomplete in the reference.
