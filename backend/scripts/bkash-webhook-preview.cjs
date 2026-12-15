'use strict';
// Offline contract only. A merchant-specific adapter must implement verification.
function validId(value){
  return typeof value==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(value);
}
function minorUnits(value){
  if(typeof value!=='string'||!/^\d{1,12}(?:\.\d{1,2})?$/.test(value))return null;
  const [whole,fraction='']=value.split('.');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
}
async function withTimeout(fn,ms){
  const controller=new AbortController();
  let timer;
  try{
    return await Promise.race([
      Promise.resolve().then(()=>fn(controller.signal)),
      new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('timeout'));},ms);})
    ]);
  }finally{clearTimeout(timer);}
}
async function handleCallback(input,deps){
  // paymentId is a normalized, untrusted identifier from the HTTP adapter.
  const reply=(status,result)=>({status,result});
  if(!input||!validId(input.paymentId))return reply(400,'invalid');
  if(!deps?.merchantId||typeof deps.verifyPayment!=='function'||
    typeof deps.findAttempt!=='function'||typeof deps.applyVerified!=='function')
    return reply(503,'unavailable');
  const timeout=deps.timeoutMs??8000;
  if(!Number.isInteger(timeout)||timeout<1||timeout>30000)return reply(503,'unavailable');
  try{
    const attempt=await deps.findAttempt(input.paymentId);
    if(!attempt)return reply(409,'review_required');
    // The adapter must use merchant credentials and the provider's documented
    // verification/query flow. Callback status and amount are never evidence.
    const verified=await withTimeout(signal=>deps.verifyPayment(input.paymentId,{signal}),timeout);
    const amount=minorUnits(verified?.amount);
    if(!verified||verified.paymentId!==input.paymentId||attempt.paymentId!==input.paymentId||
      verified.merchantId!==deps.merchantId||attempt.merchantId!==deps.merchantId||
      !validId(verified.transactionId)||!validId(attempt.orderReference)||
      verified.orderReference!==attempt.orderReference||verified.currency!=='BDT'||
      attempt.currency!=='BDT'||amount===null||amount<=0n||amount!==minorUnits(attempt.amount))
      return reply(409,'review_required');
    if(verified.status!=='completed')return reply(202,'not_posted');
    // This operation must atomically recheck the attempt and invoice, enforce
    // unique provider transaction IDs and post at most once in a durable store.
    const result=await deps.applyVerified({attemptId:attempt.id,workspace:attempt.workspace,
      paymentId:input.paymentId,transactionId:verified.transactionId,
      orderReference:attempt.orderReference,amount:verified.amount,currency:'BDT'});
    if(result==='applied'||result==='duplicate')return reply(200,'accepted');
    return reply(409,'review_required');
  }catch{return reply(503,'unavailable');}
}
module.exports={handleCallback,minorUnits};
