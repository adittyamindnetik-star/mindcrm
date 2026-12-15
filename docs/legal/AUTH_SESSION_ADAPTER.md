# Auth session adapter

`backend/trial/legal-auth-session.js` is a standalone adapter. Supply a Supabase client and an `authorizeWorkspace(id, userId)` function backed by a trusted membership lookup. Server-side membership checks remain mandatory.

Call `selectWorkspace(id)` after sign-in. The adapter refreshes near-expiry sessions, coalesces refreshes, clears the selected workspace on sign-out and rejects stale workspace responses. Use `getSession` as the auth method supplied to the Legal API client and `getWorkspaceId` as its workspace getter. Wrap the transport with `scopedFetch(fetch)`. The adapter does not persist tokens or log them. Supabase manages its own session storage according to host configuration.

The scoped transport discards responses after a context change. An already-sent mutation can still complete on the server. Reconcile writes before retrying. The adapter is not wired into the preview page. Call `dispose()` when tearing down the host.

Run `node --test backend/tests/legal-auth-session.test.cjs`. Live Supabase refresh, membership lookup and multi-tab behavior remain unverified.
