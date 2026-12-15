# Gateway reconciliation preview

The standalone comparator accepts normalized, workspace-scoped settlement and ledger exports and returns matches and review issues. It performs no network requests or database writes. Run `node --test backend/tests/gateway-reconciliation-preview.test.cjs`.

Inputs require workspace, transactionId, orderReference, currency BDT and a decimal amount string. Ledger entries additionally require invoiceId. Only settlements with status settled can match. Duplicate transaction IDs, mismatched amounts or references, refunds and pending records require review. Amounts are compared in integer paisa.

A production adapter must authenticate exports, verify provider settlement identity and time windows, detect missing pages, account for fees/refunds separately and reconcile bank statements. The prototype compares gross amounts only. It does not validate provider signatures, currency conversion, settlement completeness or invoice balances. No automatic posting is authorized. Keep existing cash/bank/cheque records intact and obtain finance approval for any accounting adjustment. Store review evidence with restricted access and avoid raw payment payloads in logs.
