# UI–API wiring + server RBAC (product step 1)

## UI flow (`backend/trial/legal.js`, appended wrapper layer)
- Demo login / localStorage workspace is the default and is never touched
  until a successful Connect API. Header badge always shows
  `○ Offline · local data` or `● Connected · <role>`.
- **Connect API** dialog: chamber email + password (+ optional workspace
  UUID; blank uses server `MINDCRM_DEFAULT_WORKSPACE` from `GET /v1/config`).
  1. `GET /v1/config` → `supabaseUrl`, `anonKey`, `defaultWorkspace`.
  2. `POST {supabaseUrl}/auth/v1/token?grant_type=password`
     (`apikey: anonKey`) → Supabase access token. Token is kept in
     **sessionStorage only** (`mindlegal-api-token`), never localStorage.
  3. `GET /v1/me` with `Authorization: Bearer …` + `X-Workspace: <uuid>`
     → role + permissions (`permissions: null` = Admin, all allowed;
     `legal:fees` presence drives fee visibility/sync).
  4. Parallel fetch, all with the same two headers:
     `GET /v1/legal/board?limit=100` (One View),
     `GET /v1/legal/clients?limit=100`, `GET /v1/legal/cases?limit=100`,
     `GET /v1/legal/diary?view=month&date=<today>` (diary entries merge
     next hearing date/purpose into cases; Diary page derives from cases).
- Mapping: board/cases → local case shape (handler, locker from
  file_no+place, next action, fees when permitted), clients → local client
  shape. Local-only extras (checklist, billing drafts) are preserved by id.
- **Empty workspace guard:** if the server returns 0 clients/cases/board
  rows, local demo data stays on screen and the badge reads
  `Connected · empty workspace, local shown` — connecting can never blank
  the showcase. Pre-connect local data is snapshotted in sessionStorage;
  **Disconnect** restores it and clears the token.
- **Sync on add** (only when connected; local save always happens first):
  Add client → `POST /v1/legal/clients`; Add case → `POST /v1/legal/cases`
  (`party_id` only when the selected client is a server UUID; fee fields
  only when the member has `legal:fees`). Returned server id replaces the
  local id. Sync failure toasts `Saved locally; server sync failed: …`.
- Silent restore on reload uses the sessionStorage token; any failure
  falls back to the Offline badge with local data intact.

## Server RBAC (verified in code)
Every legal route goes through `transaction()` (Supabase JWT + workspace
membership + RLS tenant scope), then a permission check in the service:
- `legal:read` — board, clients-board, cases/clients/matters/diary/orders/
  documents lists, today, needs-date, conflicts, pull-list, diary, reports
  (non-money), client history, file register, cause-list parity/confirm
  queue, handlers, reminders list, timeline, checklist list, notifications
  list, deadlines/health/brief reads, **legal health** (added in this step;
  previously authenticated-only).
- `legal:write` — create/update clients, cases, matters, diary, orders,
  paper files, documents; dispose/file matter; next-action, handover,
  checklist add/update/seed, notifications create/mark, queue reminders,
  cause-list confirm decide, deadline create/update/generate, hearing
  outcome, retainer/billing creates (with fees, below).
- `legal:fees` — additionally gates every fee figure: fee fields are
  stripped from board/cases/clients/reports/history responses without it,
  fee input on create/update is rejected, `GET /v1/legal/fees` and money
  reports hard-fail, payment notifications and all billing/retainer
  endpoints require it (billing also requires `legal:write` to create).
- Admin role bypasses permission checks (`permissionScope` in `db.ts`);
  `/v1/me` returns `permissions: null` for Admin so the UI treats it as
  full access. Member role permissions come from `role_permissions`.
- Public exceptions: `GET /v1/config`, `GET /v1/health`, and the
  token-scoped client portal `GET /v1/legal/portal/:token` (hashed token,
  revocable, only that client's tell-client cases).

## Not yet wired (next steps)
Edit/delete sync, matters/tasks/files/meetings/HR/expenses fetch, member
management API, real gateway, automated notifications. UI RBAC matrix is
still local; server enforcement above is the authority once connected.
