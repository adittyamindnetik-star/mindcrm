# Deployed Legal API smoke check

Run from a trusted operator shell with Node 22+:

```sh
LEGAL_API_BASE_URL=https://api.example.invalid \
LEGAL_SMOKE_ACCESS_TOKEN='short-lived-user-session-token' \
LEGAL_WORKSPACE_ID='authorized-workspace-uuid' \
LEGAL_SMOKE_CASE_ID='authorized-case-uuid' \
node backend/scripts/smoke-legal-api.cjs
```

The script requires HTTPS, reads credentials only from environment variables and never prints them. The default flow is read-only: health (also confirms auth/workspace), board, diary, and optional case billing. A degraded health payload is still HTTP 200 in the current health contract; inspect `status` and `reasons` separately if alerting on readiness.

Quotation/invoice mutation is separately gated by `LEGAL_SMOKE_ALLOW_BILLING_WRITES=true`, an explicitly selected case, and `LEGAL_SMOKE_PAYMENT_AMOUNT`; use only an isolated test workspace. Payment is additionally gated by `LEGAL_SMOKE_RECORD_PAYMENT=true` and a unique `LEGAL_SMOKE_IDEMPOTENCY_KEY`. The API docs note an idempotency key, but deployed route behavior must be verified before assuming replay protection. The script has no cleanup/rollback for created billing records. Never run the write path on production data.

No live URL was supplied for this task, so no deployed request was made.
