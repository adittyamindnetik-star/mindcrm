# Hosted legal smoke test specification

The standalone read-only script uses Node 18+ fetch. Run against an approved staging origin. It does not deploy, write records or test browser login. Use a dedicated least-privilege synthetic workspace.

## Checks

| Route | Expected |
| --- | --- |
| GET /v1/health | 200 and status ok; database query succeeds |
| GET /v1/config | 200 with Supabase URL and public anon key fields |
| GET /v1/legal/board without authorization | 401 or 403 |
| GET /v1/legal/today with authorization | 200 with date |
| GET /v1/legal/board with authorization | 200 array |
| GET /v1/legal/diary?view=day with authorization | 200 with entries array |

## Operation

Set BASE_URL to the approved HTTPS origin without a path. Provide SMOKE_API_TOKEN and SMOKE_WORKSPACE_ID through the secret store for authenticated checks. Set SMOKE_REQUIRE_AUTH=true in release gates so skipped authenticated checks fail. Never put tokens in shell history or logs. Local HTTP is allowed for localhost only.

Run `node backend/scripts/hosted-legal-smoke.cjs`. Exit 0 means all executed checks passed, 1 means a check failed or required auth was skipped, and 2 means invalid configuration. A skipped check is not a pass. Each request has a 60-second timeout for cold starts. Redirects are rejected. Results contain labels, pass status and timing only.

Run fake-fetch tests with `node --test backend/tests/hosted-legal-smoke.test.cjs`. For a real release, separately verify login, tenant isolation, fee privacy, portal revocation and the UI. Health alone cannot establish those properties. Record the release SHA and redacted results. No hosted checks are run by the tests.
