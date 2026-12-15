# Billing PDF prototype

Open `backend/trial/legal-billing-pdf.html` over a local HTTP server. The page loads fictional examples and generates files in the browser. It has no API connection, persistent storage, document issuance or payment action.

`buildPdf('receipt', data)` accepts the receipt response shape from `GET /legal/payments/:id/receipt`. The invoice prototype accepts `{chamber, client:{name}, case_ref, invoice:{number,currency,total,issue_date,due_date,title,status,paid,outstanding}}`. Supply an invoice from the authorized billing response and the appropriate client context. Optional fields may be omitted.

The small PDF writer uses built-in Helvetica and ASCII text. It rejects unsupported characters. Print / save as PDF uses the browser and installed fonts for Bangla and other Unicode text. Check shaping, page breaks and output before sharing. Both paths use A4 page sizing. The prototype displays supplied amounts and allocations without calculating or reconciling balances.

Only cash, bank and cheque receipts are accepted. The host must obtain fee-authorized data and enforce access controls before supplying it. A generated file is not an issued receipt or proof of payment. Verify numbering, payment state, amounts and any required chamber or tax details with the responsible advocate and accountant.

Run `node --test backend/tests/legal-billing-pdf.test.cjs`. Tests check PDF offsets, escaping, pagination and input rejection. Browser print and PDF viewer rendering remain unverified.
