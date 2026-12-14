# Hosted authentication UI integration

`backend/trial/legal-auth.html` is an isolated sign-in/workspace-select page. Configure it at runtime with `window.MINDCRM_AUTH_CONFIG` before the page script executes:

- `supabaseUrl`: public project URL.
- `supabaseAnonKey`: public anon/publishable key only; never a service-role key.
- `resolveWorkspaces(session)`: application-owned membership resolver returning `[{id,name,role}]` only after verifying membership for the signed-in user. This is intentionally an injected adapter because the current legal route inventory has no verified workspace-discovery endpoint.
- `onWorkspaceSelected({workspaceId,role,session})`: route into the hosted app. The API client must obtain a fresh SDK session and set `X-Workspace`; server-side membership and permissions remain authoritative.

The page uses Supabase email/password sign-in, displays role information from the resolver, listens for sign-out/token refresh, and provides an explicit sign-out control. Session expiry requires sign-in again. Role text is informational; hiding a UI control is not authorization.

The page references the Supabase JS v2 CDN. For production, pin an approved exact SDK version and self-host it under your CSP; the floating major URL is convenient for isolated preview only. Add allowed origins/redirect URLs in the Supabase project, enforce email/password policy and MFA where supported by the workspace policy, and serve only over HTTPS. No recovery flow is included; link to the team's verified recovery page when one exists. Do not put access tokens in query strings, localStorage outside Supabase SDK storage, logs, screenshots or support tickets.
