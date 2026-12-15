'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {buildPdf,receiptLines,invoiceLines}=require('../trial/legal-billing-pdf.js');
const receipt={receipt_no:'RC-1',chamber:'Example',client:{name:'Fictional (A) \\ B'},payment:{amount:'1200.5',currency:'BDT',method:'cheque'},allocations:[{invoice_number:'IN-1',allocated_amount:'1200.5'}]};
test('PDF has valid byte offsets and escaped text',()=>{
  const s=Buffer.from(buildPdf('receipt',receipt)).toString('ascii');assert.ok(s.startsWith('%PDF-1.4'));
  assert.match(s,/BDT 1200\.50/);assert.ok(s.includes('\\(A\\)'));assert.ok(s.includes('\\\\ B'));
  const offset=Number(/startxref\n(\d+)/.exec(s)[1]);assert.equal(s.slice(offset,offset+4),'xref');
  const entries=s.slice(offset).split('\n');const count=Number(entries[1].split(' ')[1]);
  for(let i=1;i<count;i++){const n=Number(entries[2+i].slice(0,10));assert.ok(s.slice(n).startsWith(i+' 0 obj'));}
});
test('large allocation lists paginate',()=>{
  const data={...receipt,allocations:Array.from({length:100},(_,i)=>({invoice_number:'IN-'+i,allocated_amount:'1'}))};
  const s=Buffer.from(buildPdf('receipt',data)).toString();assert.match(s,/\/Count [2-9]/);assert.match(s,/Page 2 of/);
});
test('invoice fields and allowed methods are validated',()=>{
  assert.throws(()=>buildPdf('receipt',{...receipt,payment:{...receipt.payment,method:'card'}}),/method/);
  assert.throws(()=>buildPdf('receipt',{...receipt,payment:{...receipt.payment,amount:'-1'}}),/amount/);
  const invoice={client:{name:'Example'},invoice:{number:'IN-2',currency:'BDT',total:'100',paid:'0',outstanding:'100'}};
  assert.ok(invoiceLines(invoice).includes('Outstanding: BDT 100.00'));assert.ok(buildPdf('invoice',invoice).length>100);
});
test('Bangla is preserved for browser printing and refused by the ASCII PDF writer',()=>{
  const data={...receipt,client:{name:'নমুনা'}};
  assert.throws(()=>buildPdf('receipt',data),/unsupported characters/);
  assert.ok(receiptLines(data,{unicode:true}).some(s=>s.includes('নমুনা')));
});
