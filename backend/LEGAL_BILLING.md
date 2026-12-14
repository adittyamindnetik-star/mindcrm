# Legal billing bridge — quotation, invoice, partial payments

Migration `db/035_legal_billing.sql`, module `src/legal-billing.ts`.
Chambers bill through the **existing MindCRM commercial engine** — no
parallel billing system:

| Chamber need | Existing engine reused |
|---|---|
| Fee quotation | `documents` kind `quotation` + `document_lines`, number `QT-YYYY-MM-…` |
| Fee invoice | `documents` kind `invoice` status `issued`, number `IN-…`, `source_document_id` → quotation |
| Partial payment | `payments` (`RC-…`) + `payment_allocations` via `allocate_payment()` |
| Paid / outstanding | `invoice_balances` view |
| Numbering | `next_document_number(kind, period)` in tenant timezone |

Migration 035 only adds `legal_case_documents` (tenant, case, document,
link_kind quotation/invoice, created_by; composite FKs, unique document,
RLS forced + `tenant_scope`, runtime grants) and the `legal_case_billing`
rollup view (quoted/invoiced/paid/outstanding per case, security_invoker).

## Permissions
Every function requires `legal:fees` (money is owner-visible, same as
legal.ts/chamber.ts); creates also require `legal:write`. Every write audits
(`legal.quotation.create`, `legal.invoice.create`, `legal.payment.record`).

## Functions
- `createCaseQuotation(c, caseId, body?)` — lines default to one
  "Professional fee — {case ref}" line at `fee_agreed` (or `amount`).
  Body: `{title?, lines?, amount?, due_date?, expires_on?, status? draft|sent|accepted (default sent)}`.
- `createCaseInvoice(c, caseId, body?)` — from `quotation_id` (copies its
  lines, marks quotation accepted, bills the quoted total) or direct:
  lines default to outstanding fee (`fee_agreed − fee_received`, else
  `fee_agreed`) or `amount`. Status `issued`, returns `paid/outstanding`.
- `recordCasePayment(c, caseId, {amount, method?, invoice_id?,
  external_reference?, idempotency_key?})` — partial payment allocated
  oldest-open-invoice first (or the specified invoice), locked
  `FOR UPDATE`, overpayment rejected before any row is created,
  `allocate_payment()` re-checks per invoice. Increments the
  `legal_cases.fee_received` cache (preserves pre-bridge manual receipts;
  payment reversal is the existing commercial flow and does not decrement
  the cache — reconcile from `legal_case_billing.paid_total`).
- `caseBilling(c, caseId)` — case + summary + quotations + invoices
  (paid/outstanding) + payment history with allocations.
- `clientBilling(c, clientId)` — per-case billing, totals, aging buckets
  0–30/31–60/61–90/90+ by due (else issue) date, open invoice count.
- `feeReceiptData(c, paymentId)` — receipt number, chamber, client,
  payment, allocations with case ref + invoice outstanding (feeds the
  fee-receipt template).

Case must have a client (`party_id`) before billing. Currency follows the
case. Money is decimal strings, dates `YYYY-MM-DD`.

## Routes to register in main.ts (integration step, not done here)
```ts
import * as legalBilling from './legal-billing';
// inside Api controller, same header pattern as legal routes; register
// before generic legal/:resource:
@Post('legal/cases/:id/quotations') legalCaseQuotation(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalBilling.createCaseQuotation(c,parse(uuid,id),b));}
@Post('legal/cases/:id/invoices') legalCaseInvoice(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalBilling.createCaseInvoice(c,parse(uuid,id),b));}
@Post('legal/cases/:id/payments') legalCasePayment(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Body() b:unknown){return transaction(a,t,c=>legalBilling.recordCasePayment(c,parse(uuid,id),b));}
@Get('legal/cases/:id/billing') legalCaseBilling(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalBilling.caseBilling(c,parse(uuid,id)));}
@Get('legal/clients/:id/billing') legalClientBilling(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalBilling.clientBilling(c,parse(uuid,id)));}
@Get('legal/payments/:id/receipt') legalFeeReceipt(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string){return transaction(a,t,c=>legalBilling.feeReceiptData(c,parse(uuid,id)));}
```

## Verification (2026-12-14, real Postgres 16, seed Writ Petition 4521/2026,
fee agreed 150,000 / received 100,000, rolled back after)
- Migration 035 applied clean on 001–034.
- Quotation `QT-2026-12-100001` sent, total 150,000.00 (default from fee_agreed).
- Invoice from quotation `IN-2026-12-100001` issued, outstanding 150,000.00.
- Partial payment 30,000 (bKash) → receipt `RC-2026-12-100001`, allocated to
  the invoice, `fee_received` cache 100,000 → 130,000, outstanding 120,000.00.
- Overpayment 999,999 rejected: "exceeds outstanding 120000.00".
- `caseBilling` / `clientBilling` (aging 0–30 = 120,000) / `feeReceiptData`
  all returned correct figures. Seed untouched (transaction rolled back).
- `tsc --noEmit` clean; tests in `tests/legal-billing.test.cjs`.
- Unverified: HTTP layer (routes not registered), payment reversal cache
  decrement, credit notes against legal invoices (existing commercial flow).
