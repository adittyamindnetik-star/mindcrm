# Legal v1.1 acceptance evidence

Run the offline checks from the repository root with Node.js 20 or newer.

```sh
node --test backend/tests/legal-work-files-preview.test.cjs backend/tests/gateway-reconciliation-preview.test.cjs backend/tests/legal-message-templates-task22.test.cjs backend/tests/legal-v1-1-acceptance.test.cjs
```

The checks cover the standalone preview, workspace headers, denied/expired responses, escaping, reconciliation mismatches and bilingual drafts. They use fictional data and fake fetch responses.

## Integrated acceptance gates

| Gate | Evidence required | Status |
| --- | --- | --- |
| Matter access | Two tenants, unassigned counsel, read-only and revoked grants; verify search, exports, fees and portal paths | Pending server implementation |
| Work and files | Authenticated staging board, status filters, pagination, checklist and private documents | Pending staging |
| Gateway | Provider sandbox verification, duplicate callbacks, settlement and refund reconciliation | Pending merchant approval |
| Notifications | Consent and opt-out enforcement, provider review, Bangla rendering and delivery receipts | Pending provider setup |
| Pilot metrics | Independently counted sample, timezone boundary, zero denominator, privacy and freshness | Pending instrumentation |
| Operations | Backup restore, rollback rehearsal, incident ownership and sign-off | Pending owner evidence |

Record revision, environment, tester, date and evidence link for each gate. Use fictional or approved test data. Stop release on tenant isolation or financial integrity failures. The release owner and chamber sponsor decide go, revise or stop after reviewing evidence. No deployment or production payment is part of these checks.
