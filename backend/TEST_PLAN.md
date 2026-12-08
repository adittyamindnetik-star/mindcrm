# Trial acceptance matrix
This is a test plan, not a test result. Use two test users and two workspaces.
- DB: run migrations 001/002/003 from empty PostgreSQL; smoke SQL verifies duplicate lead conversion, payment retry, overpayment and cross-tenant FK/RLS.
- API auth: missing/expired token -> 401; valid token with wrong workspace -> 403; inactive membership -> 403; non-admin without permission -> 403. Ensure no direct runtime grants to browsers.
- End-to-end sales: create organization, contact, lead; assign/qualify, convert, transition deal; draft quote with item, discount, tax; submit; separate approver approves; mark sent and accepted; issue invoice; allocate partial/full payment. Check derived due and audit. Retry payment with same key; reject differing payload or overpayment. Reject self-approval.
- Procurement: create stock-tracked purchasable product; approved requisition -> PO; another approver; accept and receive into warehouse; quote same product -> invoice -> dispatch. Verify exact stock deltas, reject duplicate receipt/dispatch and insufficient stock. Test simultaneous operations and transaction rollback.
- UI: desktop/mobile keyboard navigation, screen reader labels, search and pagination; invalid input and failed network states; password reset/revocation flow before real use.
- Concurrency: use independent DB connections for simultaneous lead conversion, payment against same invoice, approval duplicate and warehouse issue. These multi-session tests are not yet implemented.
- Security: check TLS, credentials rotation, no admin database role, rate limits, audit integrity, API record authorization, CSP, backup/restore and dependency vulnerability review. Own/team access is denied pending implementation.
- Business: sign off regional tax rules and rounding, document templates, partial fulfillment, credit notes, payments reversal, recurring contracts and accounting integration before production.
