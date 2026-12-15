# Client portal and payment gateway design

Proposal only. No gateway, portal endpoint, payment method or live merchant account is enabled by this design. Obtain chamber approval, provider onboarding and security review before implementation.

## Portal access

An authorized Counsel issues a random, high-entropy, scoped invitation for a specific workspace and client. Store only a token hash, expiry, purpose, revocation status and audit reference. Exchange a one-time invitation for a short-lived secure, HttpOnly, SameSite session. Remove the invitation from browser history and suppress referrers. Rate-limit exchange attempts and revoke sessions when access is withdrawn. Require re-verification for sensitive actions.

Expose only explicitly published documents, approved status updates and authorized invoices. Check workspace, client and resource permissions on every request. Exclude internal notes, privileged drafts and other clients' records. Use short-lived authorized downloads and audit access. Provide a way to revoke access immediately.

## Checkout and reconciliation

1. The server verifies the portal session and invoice ownership, then calculates the outstanding amount in integer minor units. Create a pending payment attempt with an opaque unique reference, invoice version, currency and expected amount.
2. Redirect to a provider-hosted checkout. Never collect PINs, OTPs or card details in MindCRM. Do not trust the browser return URL as proof of payment.
3. Receive the provider notification on a dedicated HTTPS endpoint. Limit body size and rate, validate the provider-prescribed authentication mechanism and independently verify the transaction through the provider's approved server API. Bind the result to the configured merchant, reference, amount and currency. Reject mismatches and hold risky or pending transactions for review.
4. Persist the verified event and apply an idempotent ledger transaction under an invoice lock. Enforce uniqueness on provider transaction ID and prevent duplicate receipts. Handle partial payments and concurrent attempts without silently overpaying. Record provider settlement references separately from existing cash, bank and cheque accounting methods until a reviewed mapping is approved.
5. Reconcile daily against provider settlement reports. Compare gross amount, fees, net settlement and bank deposit separately. Queue missing, duplicated or reversed items for an authorized reviewer. Record refunds or chargebacks as linked adjustments with approval and audit history, never by deleting a receipt.

Use a durable retry queue with bounded backoff. Restrict outbound validation to configured provider hosts. Keep secrets in a secret manager and rotate them. Redact tokens, personal payment details and raw callback bodies from logs. Acknowledge only after durable receipt or a recoverable failure response consistent with the provider contract.

## Acceptance and open questions

Test forged callbacks, replay, wrong merchant or currency, stale invoice totals, concurrent callbacks, partial payment, delayed settlement, refunds, revoked portal access and cross-workspace requests. Reconcile sandbox fixtures before any production approval. Merchant eligibility, fees, refund procedures, exact callback authentication and settlement schedules remain unverified.
