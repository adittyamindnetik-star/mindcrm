# Read-only API preview

The preview in `backend/trial/legal-next.html` uses `legal-api.js` for One View and Cases. Other screens retain the existing local workspace behavior. The preview never writes API records into the local workspace.

The host must set `window.MINDCRM_LEGAL_PREVIEW` before the preview UI loads. Supply `supabase` with an `auth.getSession()` method and `getWorkspaceId` as a workspace ID or a function returning one. The API client sends the current access token and workspace header. Use the existing hosted authentication integration to establish the session. Never put tokens in HTML, URLs, or this configuration.

The Connect API preview button starts the read-only view. Without host configuration, the page displays a connection message. The server remains responsible for workspace membership and fee permissions. The preview shows only fields returned by the server and does not calculate fee totals from local data.

One View requests `/legal/board` and `/legal/clients-board`. Cases requests `/legal/cases` through the generic resource wrapper. Search and pagination are sent to the API. Counts describe the current page. Other page controls and the original local sign-in are outside this prototype’s API authentication flow.

Run `node --test backend/tests/legal-next-api-ui.test.cjs` from the repository root. The tests use a fake fetch implementation. Browser integration with a real Supabase session and server remains unverified.
