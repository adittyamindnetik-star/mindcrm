# Bangladesh payment gateway research

Public documentation reviewed 15 December 2026. This is integration planning, with no commercial or compliance claim.

## SSLCOMMERZ

The public v4 documentation describes hosted checkout, IPN notifications and transaction validation. It instructs merchants to validate the transaction and amount with the validation API and describes risk indicators. Use these as inputs to the proposed verification flow. Confirm the current merchant-specific integration contract, sandbox access, callback verification procedure and risk handling with the provider before implementation.

Source — [SSLCOMMERZ integration documentation](https://developer.sslcommerz.com/doc/v4/).

## bKash

The public tokenized checkout terms describe binding a bKash account to a merchant customer ID with consent. This does not establish the API contract for this chamber. Prefer a provider-hosted flow and obtain current merchant documentation, credentials, callback verification rules and sandbox access directly from bKash. Tokenized checkout is out of scope until consent, revocation and merchant requirements are reviewed.

Sources — [bKash business](https://www.bkash.com/en/business) and [Tokenized Checkout terms](https://www.bkash.com/en/page/tokenized_checkout).

## Verification boundaries

No live credentials, transactions, pricing, merchant approval or settlement timing were verified. Provider terms may change. Obtain written commercial terms and review local legal, privacy and accounting obligations with qualified advisers. Keep provider records separate from existing cash, bank and cheque entries pending an approved accounting design.
