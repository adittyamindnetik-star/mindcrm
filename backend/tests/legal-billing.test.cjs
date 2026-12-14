const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('src/legal-billing.ts','utf8');
const migration=fs.readFileSync('db/035_legal_billing.sql','utf8');

test('migration: link table only, composite FKs, RLS, billing view',()=>{
  assert.match(migration,/CREATE TABLE mindcrm\.legal_case_documents/);
  assert.match(migration,/link_kind text NOT NULL CHECK\(link_kind IN \('quotation','invoice'\)\)/);
  assert.match(migration,/UNIQUE \(tenant_id,document_id\)/);
  assert.match(migration,/FOREIGN KEY \(tenant_id,case_id\) REFERENCES mindcrm\.legal_cases\(tenant_id,id\)/);
  assert.match(migration,/FOREIGN KEY \(tenant_id,document_id\) REFERENCES mindcrm\.documents\(tenant_id,id\)/);
  assert.match(migration,/CREATE VIEW mindcrm\.legal_case_billing WITH \(security_invoker=true\)/);
  assert.match(migration,/invoice_balances/);
  assert.match(migration,/FORCE ROW LEVEL SECURITY/);
  assert.match(migration,/GRANT SELECT,INSERT,UPDATE ON mindcrm\.%I TO mindcrm_runtime/);
  // No parallel billing tables.
  assert.doesNotMatch(migration,/CREATE TABLE mindcrm\.legal_(invoices|payments|quotations)/);
});
test('reuses existing commercial engine and numbering',()=>{
  assert.match(src,/next_document_number/);
  assert.match(src,/quotation:'QT',invoice:'IN',payment:'RC'/);
  assert.match(src,/INSERT INTO mindcrm\.documents/);
  assert.match(src,/INSERT INTO mindcrm\.document_lines/);
  assert.match(src,/INSERT INTO mindcrm\.payments/);
  assert.match(src,/mindcrm\.allocate_payment/);
  assert.match(src,/invoice_balances/);
});
test('fee gate on every exported function, write gate on creates',()=>{
  for(const fn of ['createCaseQuotation','createCaseInvoice','recordCasePayment',
                   'caseBilling','clientBilling','feeReceiptData'])
    assert.match(src,new RegExp('export async function '+fn+'\\(c:Context'));
  assert.match(src,/async function gate\(c:Context,write=false\)\{\s*if\(write\)await allow\(c,'legal:write'\);\s*await allow\(c,'legal:fees'\);/);
  assert.equal((src.match(/await gate\(c,true\)/g)||[]).length,3);
  assert.equal((src.match(/await gate\(c\);/g)||[]).length,3);
});
test('partial payment: oldest-first allocation, overpayment rejected, cache updated',()=>{
  assert.match(src,/ORDER BY d\.issue_date,d\.created_at,d\.id FOR UPDATE OF d/);
  assert.match(src,/exceeds outstanding/);
  assert.match(src,/fee_received=fee_received\+\$3/);
  assert.match(src,/idempotency_key/);
});
test('defaults: quotation from fee_agreed, direct invoice from outstanding fee',()=>{
  assert.match(src,/const amount=v\.amount\?\?String\(kase\.fee_agreed\)/);
  assert.match(src,/outstandingFee>0\?outstandingFee:kase\.fee_agreed/);
  assert.match(src,/status='accepted'/);
});
test('audit on every write',()=>{
  for(const action of ['legal.quotation.create','legal.invoice.create','legal.payment.record'])
    assert.ok(src.includes("audit(c,'"+action+"'"),action);
});
