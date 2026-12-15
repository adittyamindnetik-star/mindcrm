# Read-only RBAC probe

Run `node --test backend/tests/legal-rbac-probe.test.cjs` for fake-fetch tests. The optional `node backend/scripts/check-legal-rbac.cjs` probes an explicitly approved staging origin using GET only.

Supply BASE_URL, RBAC_RESTRICTED_TOKEN, RBAC_WORKSPACE_A and RBAC_WORKSPACE_B through a protected environment. The token must belong to a restricted member of A with legal:read and no legal:fees or membership in B. Seed fictional records. Set RBAC_FEE_CONTROL_TOKEN to a fee-authorized A token and RBAC_FEE_CANARY to a synthetic marker in a fee notification within the queried page, and RBAC_REQUIRE_CANARY=true to make skipping that check fail. The probe verifies the canary is visible to the authorized control before checking the restricted response. Never put tokens in shell history.

This probe checks anonymous denial, cross-workspace denial, fee endpoint denial and board field redaction. The canary is a narrow disclosure check and does not establish complete message privacy. Add separate authorized staging tests for writes, revoked membership, portal links, exports and pagination. Results contain check names and pass/fail only. No live server was tested by the unit tests.
