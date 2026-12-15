'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {planBackupImport,materialize}=require('../trial/legal-import-mapper.js');
const clientId='11111111-1111-4111-8111-111111111111',caseId='22222222-2222-4222-8222-222222222222';
const backup={kind:'workspace-backup',db:{
  clients:[{id:'c1',name:'নমুনা ক্লায়েন্ট',type:'Individual',pref:'Email'}],
  matters:[{id:'m1',title:'Fictional matter',client:'c1',status:'In progress'}],
  cases:[{id:'k1',court:'high_court',type:'Writ Petition',no:'12',year:2026,petitioner:'Fictional A',respondent:'Fictional B',client:'c1',matter:'m1',side:'Petitioner',feeAgreed:1200}],
  files:[{id:'f1',no:'F-1',case:'k1',status:'In place'}],
  docs:[{id:'d1',title:'Example',type:'Petition',case:'k1',priv:true}],
  orders:[{id:'o1',case:'k1',type:'Stay',expires:'2026-12-20'}],
  notifications:[{id:'n1'}]
}};
test('maps a real backup envelope in dependency order without writing',()=>{
  const p=planBackupImport(backup);assert.equal(p.dryRun,true);assert.equal(p.errors.length,0);
  assert.deepEqual(p.items.map(i=>i.collection),['clients','matters','cases','orders','files','docs']);
  assert.equal(p.unsupported[0].collection,'notifications');
  const k=p.items.find(i=>i.key==='cases:k1');assert.equal(k.payload.court_system,'high_court');
  assert.equal(k.payload.appear_for,'party_a');assert.equal(k.payload.fee_agreed,undefined);
  assert.throws(()=>materialize(k),/Unresolved/);
  const payload=materialize(k,{'clients:c1':clientId,'matters:m1':caseId});
  assert.equal(payload.party_id,clientId);assert.equal(payload.matter_id,caseId);
  assert.equal(materialize(p.items.find(i=>i.key==='files:f1'),{'cases:k1':caseId}).case_id,caseId);
});
test('fees require explicit opt-in and invalid existing IDs are rejected',()=>{
  const p=planBackupImport(backup,{includeFees:true,existingIds:{'clients:c1':'c1'}});
  assert.equal(p.items.find(i=>i.key==='cases:k1').payload.fee_agreed,'1200');
  assert.match(p.items[0].payload.legal_name,/ক্লায়েন্ট/);
  assert.ok(p.items.find(i=>i.key==='cases:k1').issues.includes('Invalid server ID for party_id'));
});
test('duplicates, missing references, invalid dates and unknown courts require review',()=>{
  const p=planBackupImport({clients:[{id:'c',name:'A'},{id:'c',name:'B'}],cases:[
    {id:'k',court:'unknown',type:'Suit',no:'1',year:2026,petitioner:'A',client:'c',next:'2026-02-30'}
  ]});
  assert.equal(p.errors[0].reason,'Duplicate local ID');
  const k=p.items.at(-1);assert.ok(k.issues.includes('Unresolved party_id'));assert.ok(k.issues.includes('Invalid next_date'));
  assert.throws(()=>materialize(k),/review/);
});
test('rejects malformed envelopes and flags duplicate case fingerprints',()=>{
  assert.throws(()=>planBackupImport({db:{}}),/required/);
  const k=backup.db.cases[0];
  const p=planBackupImport({clients:[],cases:[{...k,id:'a',client:'',matter:''},{...k,id:'b',client:'',matter:''}]});
  assert.ok(p.items[1].issues.some(x=>x.includes('Possible duplicate')));
});
