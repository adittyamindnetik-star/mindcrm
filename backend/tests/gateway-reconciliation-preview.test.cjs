const test=require('node:test'),assert=require('node:assert/strict');
const {reconcile,paisa}=require('../scripts/gateway-reconciliation-preview.cjs');
const base={workspace:'w1',transactionId:'tx1',orderReference:'o1',currency:'BDT',amount:'12.30'};
const ledger={...base,invoiceId:'i1'},settlement={...base,status:'settled'};
const run=(s,l)=>reconcile({workspace:'w1',settlements:s,ledger:l});
test('matches exact minor units and leaves inputs unchanged',()=>{
 const input=[{...settlement,amount:'12.3'}],copy=JSON.stringify(input);
 assert.deepEqual(run(input,[ledger]).matches,[{transactionId:'tx1',invoiceId:'i1',amountPaisa:'1230'}]);
 assert.equal(JSON.stringify(input),copy);assert.equal(paisa('1e2'),null);
});
test('duplicates and mismatches require review',()=>{
 for(const [s,l,kind] of [[[settlement,settlement],[ledger],'duplicate_settlement'],
   [[settlement],[ledger,ledger],'ambiguous_ledger'],[[{...settlement,amount:'12.31'}],[ledger],'mismatch'],
   [[{...settlement,status:'refund'}],[ledger],'unsettled_or_adjustment']]){
   const r=run(s,l);assert.equal(r.matches.length,0);assert.ok(r.issues.some(x=>x.kind===kind));
 }
});
test('reject foreign data and invalid amounts, identify ledger only',()=>{
 const r=run([{...settlement,workspace:'w2'},{...settlement,amount:'-1'}],[ledger]);
 assert.equal(r.matches.length,0);assert.ok(r.issues.some(x=>x.kind==='ledger_only'));
 assert.throws(()=>reconcile({workspace:'',settlements:[],ledger:[]}));
});
