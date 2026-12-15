# Work and files preview

Standalone browser module `backend/trial/legal-work-files-preview.js` accepts the authenticated client from `legal-api.js`. Mount into a host element with `MindCrmWorkFilesPreview.mount(element, api)` and call the returned cleanup on navigation. No protected page is modified.

Work shows the case board's next actions, files shows the file register with status filters, documents uses the document register, and checklist reads case checklist items. This preview is read-only. Existing server permissions and private-document filtering remain authoritative. The generic document list returns only records visible to the caller. The file register returns aggregate totals and a paged files array. Confirm the deployed board response envelope and checklist response against staging before integration. No binary upload or physical checkout is implemented.

Requests are cancelled on navigation and stale responses ignored. Use a signed-in test workspace for integration checks. Avoid recording names, notes or tokens in browser logs.
