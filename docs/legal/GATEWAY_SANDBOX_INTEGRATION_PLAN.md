# Gateway sandbox integration plan

Engineering plan only. No payment integration, credentials or live transaction is enabled. Keep existing cash, bank and cheque records intact. Merchant eligibility, current contracts, fees and settlement terms require provider confirmation.

## Shared preparation

1. Obtain written chamber approval for a sandbox evaluation and nominate a finance reviewer. Use a separate staging workspace and fictional invoices.
2. Request provider sandbox access through the official channel. Store credentials in the secret manager, separate from live credentials. Restrict callback endpoints to HTTPS and record the provider contract version.
3. Design a pending attempt record with workspace, invoice, unique reference, expected BDT amount in minor units and status. Check portal identity, invoice ownership and outstanding balance on the server.
4. Define an idempotent verification and posting transaction, with a unique provider transaction reference and invoice lock. Keep provider settlement metadata separate from current payment methods until accounting approves a mapping.

## SSLCOMMERZ

1. Review the [official v4 integration documentation](https://developer.sslcommerz.com/doc/v4/) and request sandbox store credentials. Confirm the current session, IPN and validation contract with the provider.
2. Create a sandbox session server-side using the expected amount, currency, unique reference and approved return/IPN URLs. Redirect only to an approved provider checkout host.
3. Receive IPN within request limits. Validate the notification as specified and call the server-side Order Validation API. Compare transaction reference, merchant, amount, currency, status and risk indicators with the pending attempt.
4. Treat browser redirects as informational. Hold pending or risky results for review. Post only a verified successful transaction once. Return a response consistent with the provider's retry contract.
5. Exercise success, failure, cancellation, delayed IPN, duplicate IPN, mismatched amount, risk hold, timeout and concurrent callbacks. Reconcile sandbox settlement reports against the internal attempt and invoice.

## bKash

1. Contact [bKash business](https://www.bkash.com/en/business) for merchant onboarding, sandbox access and current API documentation. The public [tokenized checkout terms](https://www.bkash.com/en/page/tokenized_checkout) describe account binding. They do not establish a merchant API contract.
2. Obtain the provider's documented authentication, checkout, execution, query, callback and refund procedures. Record the approved endpoints, credential rotation and verification requirements. Do not infer these from third-party examples.
3. Implement a sandbox-only adapter against that contract. Prefer provider-hosted collection. Never collect PINs or OTPs in MindCRM. Keep tokenized account binding out of scope until separately approved.
4. Verify the transaction server-side and bind it to the pending attempt. Query uncertain results before retrying execution. Apply the same idempotent posting and reconciliation controls as above.
5. Test successful, cancelled, expired, duplicate, uncertain and mismatched results using provider-approved sandbox scenarios. Review provider settlement and refund reports with finance.

## Reconciliation and exit

Compare gross, fees, net and deposit references independently. Queue discrepancies for review. Record approved refunds and chargebacks as linked adjustments. Retain redacted evidence and reconcile before closing the pilot.

Block production until security review, merchant approval, verified TLS, financial reconciliation and a separate release authorization are complete. No sandbox credentials or provider calls were available for this plan.
