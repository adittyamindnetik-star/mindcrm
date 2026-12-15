# bKash callback preview

This is an offline contract prototype, not a bKash merchant API implementation. No HTTP endpoint, credentials, payment execution or ledger writes are enabled.

The host must validate the provider-specific callback format and any authentication prescribed by the merchant contract, then pass a normalized paymentId. Treat all callback fields as untrusted. Resolve the local pending attempt and use a server-side merchant adapter to verify the payment under the approved contract. The adapter must establish the merchant, order, transaction, amount, currency and final status from trusted evidence. Confirm whether execution or query is required with bKash before implementing the adapter. Never retry an uncertain execution blindly.

The injected store must lock and recheck the invoice and attempt atomically, enforce unique provider transaction IDs and return duplicate without a second posting. The in-memory test store does not demonstrate database concurrency. Treat timeouts and uncertain outcomes as reconciliation work. Confirm callback response and retry semantics with the provider.

Use a separate sandbox and fictional invoices. Keep PINs, OTPs, credentials and raw callbacks out of logs. Check merchant approval, TLS, refund handling and settlement reconciliation before any activation. Existing cash, bank and cheque records remain unchanged.

The [public bKash checkout terms](https://www.bkash.com/en/page/terms-of-use-checkout) describe checkout behavior. Merchant-specific API details remain unverified. Run `node --test backend/tests/bkash-webhook-preview.test.cjs` for offline tests.
