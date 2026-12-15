'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {handleCallback,minorUnits}=require('../scripts/bkash-webhook-preview.cjs');
function fixture(overrides={}){
  const attempt={id:'a1',workspace:'w1',paymentId:'pay1',merchantId:'m1',orderReference:'order1',currency:'BDT',amount:'25.50'};
  const verified={paymentId:'pay1',merchantId:'m1',orderReference:'order1',transactionId:'trx1',
    currency:'BDT',amount:'25.50',status:'completed',...overrides};
  const posted=new Set();
  return {merchantId:'m1',findAttempt:async()=>attempt,verifyPayment:async()=>verified,
    applyVerified:async({transactionId})=>{if(posted.has(transactionId))return 'duplicate';posted.add(transactionId);return 'applied';},posted};
}
test('completed verification posts once across concurrent callbacks',async()=>{
  const deps=fixture();
  const results=await Promise.all([handleCallback({paymentId:'pay1',status:'untrusted'},deps),handleCallback({paymentId:'pay1'},deps)]);
  assert.ok(results.every(r=>r.status===200));assert.equal(deps.posted.size,1);
});
test('mismatches, pending and failed verification never post',async()=>{
  for(const change of [{merchantId:'other'},{paymentId:'other'},{orderReference:'other'},
    {amount:'25.51'},{currency:'USD'},{transactionId:''},{amount:'0.00'},{status:'pending'},{status:'failed'}]){
    const deps=fixture(change);const r=await handleCallback({paymentId:'pay1'},deps);
    assert.notEqual(r.status,200);assert.equal(deps.posted.size,0);
  }
});
test('invalid input, missing dependencies and verification timeout fail closed',async()=>{
  const deps=fixture();
  assert.equal((await handleCallback({paymentId:'../bad'},deps)).status,400);
  assert.equal((await handleCallback({paymentId:'pay1'},{})).status,503);
  const r=await handleCallback({paymentId:'pay1'},{...deps,timeoutMs:10,verifyPayment:()=>new Promise(()=>{})});
  assert.equal(r.status,503);assert.equal(deps.posted.size,0);
  assert.equal(minorUnits('1.01'),101n);assert.equal(minorUnits('1e2'),null);
});
test('store conflict and errors are not accepted',async()=>{
  const deps=fixture();
  assert.equal((await handleCallback({paymentId:'pay1'},{...deps,applyVerified:async()=> 'conflict'})).status,409);
  assert.equal((await handleCallback({paymentId:'pay1'},{...deps,verifyPayment:async()=>{throw Error('secret');}})).status,503);
});
