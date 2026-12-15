# Diary and Clients API preview

The preview in `legal-next.html` adds read-only Diary and Clients views to the Task 11 connection flow. Connect a host-provided authenticated session and workspace as described in PREVIEW_API_UI.md. Other screens retain their existing local behavior.

Diary requests `GET /legal/diary` with the selected date and day/week/month view. An omitted date uses the tenant's server date. Clients uses `GET /legal/clients` with search and pagination. View history requests `GET /legal/clients/:id/history`. The preview displays only selected history fields and does not display fees or write records. Server permissions remain authoritative.

Run `node --test backend/tests/legal-next-directory.test.cjs` from the repository root. Live authentication, browser navigation, date controls and accessibility require integration testing. The service worker cache version was advanced for the new static module.
