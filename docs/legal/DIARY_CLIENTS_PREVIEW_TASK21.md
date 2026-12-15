# Diary and Clients standalone preview

Load the existing legal-api.js and legal-diary-clients-preview.js in a separately approved host. Construct the API client with a verified Supabase session and workspace selector, then call MindCrmDiaryClientsPreview.mount(container, client). Call the returned cleanup function on sign-out or workspace change before mounting again.

The preview reads the court diary, client list and client history. Diary dates and views are sent to the server. Client search and paging are server-side. History displays a limited set of summary counts without fee values. The server remains responsible for permission enforcement. The host must handle login and workspace selection.

Run `node --test backend/tests/legal-diary-clients-preview.test.cjs`. Tests use fake fetch. Browser behavior, CSP, live sessions and server authorization remain unverified. No protected page is modified.
