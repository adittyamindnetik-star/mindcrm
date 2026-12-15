# Gateway sandbox readiness checklist

This checklist prepares an authorized sandbox test. No credentials, merchant approval, network transactions or production activation are included. Keep production payment records in their existing cash, bank and cheque workflows until an approved accounting design is implemented.

## Before testing

- [ ] Obtain written chamber approval, a finance reviewer and provider sandbox access. Use fictional invoices in an isolated workspace.
- [ ] Obtain current merchant-specific documentation, test credentials, approved callback URLs and refund procedures. Store secrets outside Git and browser code.
- [ ] Create a pending attempt with workspace, invoice version, unique reference, expected amount in poisha and BDT currency. Verify client ownership and outstanding balance server-side.
- [ ] Require verified HTTPS, request limits, redacted logs and an allowlist of provider hosts. Disable live credentials and live posting.

## SSLCOMMERZ

- [ ] Confirm session, IPN and validation procedures against the current provider contract. The public v4 documentation describes separate test and live environments.
- [ ] Create a sandbox session server-side and redirect to the approved hosted checkout.
- [ ] Receive IPN, validate as specified and call the Order Validation API. Match merchant, transaction reference, amount, currency, status and risk indicators.
- [ ] Hold mismatches, pending and risky results for review. Never mark paid from the browser return alone.

## bKash

- [ ] Request the merchant sandbox contract directly from bKash. Confirm authentication, create/execute/query, callback verification and refund rules.
- [ ] Implement only against that contract. Public tokenized checkout terms do not establish the API details for this merchant.
- [ ] Use provider-hosted collection. Never collect PINs or OTPs in MindCRM.
- [ ] Query uncertain outcomes before retrying. Keep tokenized checkout disabled pending separate consent and review.

## Test and reconcile

- [ ] Exercise success, cancellation, failure, delayed callback, replay, mismatched amount, wrong tenant and concurrent callbacks.
- [ ] Verify one ledger posting per verified provider transaction. Lock the invoice during allocation and reject overpayment.
- [ ] Compare gross, fees, net and settlement references with provider reports. Queue discrepancies and record approved refunds as linked adjustments.
- [ ] Record redacted evidence, provider contract version, reviewer and unresolved issues. Stop if any sandbox event reaches production.

## Sources

- [SSLCOMMERZ v4 integration documentation](https://developer.sslcommerz.com/doc/v4/) describes session, IPN and validation steps.
- [bKash business](https://www.bkash.com/en/business) and [tokenized checkout terms](https://www.bkash.com/en/page/tokenized_checkout) describe public offerings and account binding.

Provider-specific contracts, fees, settlement timing and sandbox behavior remain unverified until onboarding and testing.
