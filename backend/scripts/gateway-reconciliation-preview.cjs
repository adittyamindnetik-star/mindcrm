'use strict';
// Offline comparison of normalized gateway settlement evidence and ledger exports.
function id(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);}
function paisa(v){
  if(typeof v!=='string'||!/^\d{1,12}(?:\.\d{1,2})?$/.test(v))return null;
  const [whole,fraction='']=v.split('.');
  return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
}
function reconcile({workspace,settlements,ledger}){
  if(!id(workspace)||!Array.isArray(settlements)||!Array.isArray(ledger)||
    settlements.length>100000||ledger.length>100000)throw new TypeError('Invalid input');
  const issues=[],matches=[],index=new Map(),counts=new Map(),seen=new Set();
  function valid(r){return r&&r.workspace===workspace&&id(r.transactionId)&&id(r.orderReference)&&
    r.currency==='BDT'&&paisa(r.amount)!==null&&paisa(r.amount)>0n;}
  for(const r of ledger){
    if(!valid(r)||!id(r.invoiceId)){issues.push({kind:'invalid_ledger'});continue;}
    const k=r.transactionId;
    if(index.has(k)){index.set(k,null);issues.push({kind:'duplicate_ledger',transactionId:k});}
    else index.set(k,r);
  }
  for(const r of settlements)if(valid(r))counts.set(r.transactionId,(counts.get(r.transactionId)||0)+1);
  for(const r of settlements){
    if(!valid(r)){issues.push({kind:'invalid_settlement'});continue;}
    const k=r.transactionId;
    if(seen.has(k))continue;
    seen.add(k);
    if(counts.get(k)>1){issues.push({kind:'duplicate_settlement',transactionId:k});continue;}
    if(r.status!=='settled'){issues.push({kind:'unsettled_or_adjustment',transactionId:k});continue;}
    const l=index.get(k);
    if(!l){issues.push({kind:index.has(k)?'ambiguous_ledger':'unmatched',transactionId:k});continue;}
    if(l.orderReference!==r.orderReference||paisa(l.amount)!==paisa(r.amount)){
      issues.push({kind:'mismatch',transactionId:k});continue;
    }
    matches.push({transactionId:k,invoiceId:l.invoiceId,amountPaisa:paisa(r.amount).toString()});
  }
  for(const [k,l] of index)if(l&&!seen.has(k))issues.push({kind:'ledger_only',transactionId:k});
  return {matches,issues,mode:'preview'};
}
module.exports={reconcile,paisa};
