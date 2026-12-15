# One View and Cases preview

The standalone module uses the existing legal API client. Load legal-api.js and legal-workspace-preview.js in a separately authorized host page. Establish a Supabase session and verified workspace, then create a client with createLegalApi and pass it to MindCrmWorkspacePreview.mount(container, client). The returned cleanup function cancels requests and clears the view. Mount again after a workspace change.

This preview performs read-only requests. It does not change legal.html, persist records, grant permissions or replace the existing login. Search and paging are server-side. Counts describe the current page. The server remains responsible for authorization and field filtering. A denied or expired session must be resolved through the host authentication flow.

Run `node --test backend/tests/legal-workspace-preview.test.cjs` from the repository root. Tests use fake fetch. Browser, CSP, live authentication and visual acceptance remain unverified.
