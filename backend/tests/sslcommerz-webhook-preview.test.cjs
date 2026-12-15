'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {minorUnits,handleWebhook}=require('../scripts/sslcommerz-webhook-preview.cjs');
const request={contentType:'application/x-www-form-urlencoded',body:'tran_id=ref1&val_id=val1'};
function fixture(overrides={}){
  const attempt={id:'attempt1',workspace:'tenant1',reference:'ref1',merchantId:'merchant1',currency:'BDT',amount:'12.50'};
  const verified={validationId:'val1',reference:'ref1',merchantId:'merchant1',currency:'BDT',
    amount:'12.50',status:'VALID',riskLevel:'0',transactionId:'tx1',...overrides};
  const posted=new Set();
  return {merchantId:'merchant1',verifyTransaction:async()=>verified,findAttempt:async()=>attempt,
    applyVerified:async({transactionId})=>{if(posted.has(transactionId))return 'duplicate';posted.add(transactionId);return 'applied';},posted};
}
test('decimal conversion avoids floating point and rejects invalid amounts',()=>{
  assert.equal(minorUnits('12.5'),1250n);assert.equal(minorUnits('0.01'),1n);
  for(const n of ['1e2','-1','1.001',12,'NaN'])assert.equal(minorUnits(n),null);
});
test('verified replay posts only once under atomic store contract',async()=>{
  const deps=fixture();const results=await Promise.all([handleWebhook(request,deps),handleWebhook(request,deps)]);
  assert.ok(results.every(r=>r.status===200));assert.equal(deps.posted.size,1);
});
test('mismatches and risky results do not post',async()=>{
  for(const override of [{merchantId:'other'},{reference:'other'},{amount:'12.51'},
    {currency:'USD'},{amount:'0.00'},{status:'FAILED'},{riskLevel:'1'},{validationId:'other'}]){
    const deps=fixture(override);assert.equal((await handleWebhook(request,deps)).status,409);assert.equal(deps.posted.size,0);
  }
});
test('malformed requests and unavailable verification fail closed',async()=>{
  const deps=fixture();
  assert.equal((await handleWebhook({...request,body:'tran_id=ref1&tran_id=ref2&val_id=val1'},deps)).status,400);
  assert.equal((await handleWebhook({...request,body:'x'.repeat(16385)},deps)).status,400);
  assert.equal((await handleWebhook(request,{...deps,verifyTransaction:async()=>{throw Error('private');}})).status,503);
  assert.equal(deps.posted.size,0);
});
