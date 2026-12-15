'use strict';
// Offline prototype. Inject a provider verifier and an atomic durable store before integration.
function minorUnits(value){
  if(typeof value!=='string'||!/^\d{1,12}(?:\.\d{1,2})?$/.test(value))return null;
  const [whole,fraction='']=value.split('.');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
}
function identifier(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(value);}
async function handleWebhook({body,contentType},deps){
  const reply=(status,result)=>({status,result});
  if(typeof body!=='string'||Buffer.byteLength(body)>16384||
    !/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(contentType||''))return reply(400,'invalid');
  const form=new URLSearchParams(body);
  if([...new Set(form.keys())].some(k=>form.getAll(k).length!==1))return reply(400,'invalid');
  const reference=form.get('tran_id'),validationId=form.get('val_id');
  if(!identifier(reference)||!identifier(validationId))return reply(400,'invalid');
  if(!deps?.merchantId||typeof deps.verifyTransaction!=='function'||
    typeof deps.findAttempt!=='function'||typeof deps.applyVerified!=='function')return reply(503,'unavailable');
  try{
    // The injected verifier must call the approved provider validation API using server credentials.
    // It returns normalized trusted fields, never values copied from the callback.
    const verified=await deps.verifyTransaction(validationId);
    const attempt=await deps.findAttempt(reference);
    if(!verified||!attempt||verified.validationId!==validationId||
      verified.reference!==reference||attempt.reference!==reference||
      verified.merchantId!==deps.merchantId||attempt.merchantId!==deps.merchantId||
      verified.currency!=='BDT'||attempt.currency!=='BDT'||
      minorUnits(verified.amount)===null||minorUnits(verified.amount)===0n||minorUnits(verified.amount)!==minorUnits(attempt.amount)||
      verified.status!=='VALID'||verified.riskLevel!=='0'||
      !identifier(verified.transactionId))return reply(409,'review_required');
    // Store must atomically lock the invoice, recheck the attempt, enforce unique provider
    // transaction ID, and post once. It returns applied, duplicate or conflict.
    const outcome=await deps.applyVerified({attemptId:attempt.id,workspace:attempt.workspace,
      reference,transactionId:verified.transactionId,amount:verified.amount,currency:'BDT'});
    if(outcome==='applied'||outcome==='duplicate')return reply(200,'accepted');
    return reply(409,'review_required');
  }catch{
    // A retry must re-verify and use the same idempotency key.
    return reply(503,'unavailable');
  }
}
module.exports={minorUnits,handleWebhook};
