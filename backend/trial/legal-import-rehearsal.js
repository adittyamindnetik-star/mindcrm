/* In-memory rehearsal only. This module has no transport or live write path. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./legal-import-mapper.js'):root.MindCrmLegalImportMapper);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.MindCrmImportRehearsal=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(mapper){
  'use strict';
  const stores=new WeakMap(),runs=new WeakMap();
  const canonical=v=>v&&typeof v==='object'?(Array.isArray(v)?'['+v.map(canonical).join(',')+']':
    '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'):JSON.stringify(v);
  function createMemoryStore({failKey=null}={}){
    const store=Object.freeze({});stores.set(store,{records:new Map(),keys:new Map(),counter:0,failKey});return store;
  }
  function state(store){const s=stores.get(store);if(!s)throw TypeError('Only a rehearsal store is accepted');return s;}
  function create(s,key,payload){
    const signature=canonical(payload),prior=s.keys.get(key);
    if(prior){
      if(prior.signature!==signature)throw Error('Idempotency conflict');
      return {id:prior.id,replayed:true};
    }
    if(key===s.failKey)throw Error('Simulated failure');
    const suffix=String(++s.counter).padStart(12,'0');
    const id='00000000-0000-4000-8000-'+suffix;
    s.records.set(id,{key,payload});s.keys.set(key,{id,signature});return {id,replayed:false};
  }
  function simulateImport(plan,store,{existingIds={}}={}){
    const s=state(store);
    if(!plan?.dryRun||!Array.isArray(plan.items))throw TypeError('A dry-run mapping plan is required');
    const resolved={...existingIds},results=[],created=[];
    for(const item of plan.items){
      if(!item.key||item.issues.length){results.push({key:item.key,status:'review'});continue;}
      try{
        const payload=mapper.materialize(item,resolved);
        const r=create(s,item.key,payload);
        resolved[item.key]=r.id;
        if(!r.replayed)created.push(r.id);
        results.push({key:item.key,id:r.id,status:r.replayed?'replayed':'created'});
      }catch(e){
        results.push({key:item.key,status:'failed',reason:e.message});break;
      }
    }
    const report={dryRun:true,results,created:created.length,stopped:results.some(r=>r.status==='failed')};
    runs.set(report,{store,created:[...created]});return report;
  }
  function rollback(report,store){
    const s=state(store),run=runs.get(report);
    if(!run||run.store!==store)throw Error('Unknown rehearsal run');
    const removed=[],blocked=[];
    for(const id of [...run.created].reverse()){
      const record=s.records.get(id);if(!record)continue;
      const referenced=[...s.records.values()].some(r=>r!==record&&Object.values(r.payload).includes(id));
      if(referenced){blocked.push(id);continue;}
      s.records.delete(id);s.keys.delete(record.key);removed.push(id);
    }
    run.created=run.created.filter(id=>s.records.has(id));
    return {dryRun:true,removed,blocked};
  }
  function inspect(store){return {recordCount:state(store).records.size};}
  return {createMemoryStore,simulateImport,rollback,inspect};
});