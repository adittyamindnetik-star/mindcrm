'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {planBackupImport}=require('../trial/legal-import-mapper.js');
const {createMemoryStore,simulateImport,rollback,inspect}=require('../trial/legal-import-rehearsal.js');
const backup={clients:[{id:'c1',name:'Fictional client'}],matters:[{id:'m1',title:'Example matter',client:'c1'}],
  cases:[{id:'k1',court:'high_court',type:'Writ',no:'12',year:2026,petitioner:'Example A',client:'c1',matter:'m1'}]};
test('creates dependencies in order and replays without duplicates',()=>{
  const store=createMemoryStore(),plan=planBackupImport(backup);
  const a=simulateImport(plan,store),b=simulateImport(plan,store);
  assert.equal(a.created,3);assert.equal(b.created,0);assert.equal(b.results[0].status,'replayed');
  assert.equal(inspect(store).recordCount,3);assert.equal(rollback(b,store).removed.length,0);
  assert.equal(rollback(a,store).removed.length,3);assert.equal(inspect(store).recordCount,0);
});
test('a failed simulated write stops and can be rolled back',()=>{
  const store=createMemoryStore({failKey:'matters:m1'}),run=simulateImport(planBackupImport(backup),store);
  assert.equal(run.stopped,true);assert.equal(run.created,1);
  assert.equal(rollback(run,store).removed.length,1);
});
test('changed payload conflicts with an existing idempotency key',()=>{
  const store=createMemoryStore();simulateImport(planBackupImport(backup),store);
  const run=simulateImport(planBackupImport({...backup,clients:[{id:'c1',name:'Changed'}]}),store);
  assert.equal(run.results[0].reason,'Idempotency conflict');
});
test('rollback does not remove records still referenced by another run',()=>{
  const store=createMemoryStore(),a=simulateImport(planBackupImport({clients:backup.clients,cases:[]}),store);
  const id=a.results[0].id;
  simulateImport(planBackupImport({clients:[],cases:[],matters:[{id:'m2',title:'Other',client:'c1'}]},
    {existingIds:{'clients:c1':id}}),store,{existingIds:{'clients:c1':id}});
  const result=rollback(a,store);assert.equal(result.blocked.length,1);assert.equal(inspect(store).recordCount,2);
  assert.throws(()=>rollback(a,createMemoryStore()));
});