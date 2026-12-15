# SSLCOMMERZ webhook preview

This standalone handler accepts a form body and injected dependencies. It does not expose an HTTP route, call a provider, or write to a database. It is not a production payment integration.

Run `node --test backend/tests/sslcommerz-webhook-preview.test.cjs`. The tests use synthetic verification responses and an in-memory store.

## Integration gates

- Obtain merchant approval and current provider documentation. Configure a server-side verifier for the official Order Validation API. Validate the provider-prescribed notification authentication and normalize verified fields, including the validation ID and risk status. Never trust callback amounts or browser redirects.
- Enforce HTTP body limits before buffering, HTTPS, content type, rate limits and approved outbound hosts. Never log credentials, raw callback bodies or client data.
- Resolve the attempt in the correct workspace. Implement applyVerified as a database transaction that locks the invoice and attempt, rechecks current amount and state, and enforces a unique provider transaction ID. Replays must return duplicate without posting again. Resolve conflicts manually.
- Map provider settlement metadata to approved accounting records after finance review. Test timeouts, retries, concurrent callbacks, refunds and reconciliation in the provider sandbox.
- Confirm response codes and retry behavior with the merchant contract. The preview's response mapping is provisional.

No bKash API contract is assumed. Obtain its merchant-specific documentation before writing a separate adapter. No real payments were processed.
