'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {diaryPreview,createFakeCauseApi}=require('../trial/legal-cause-rehearsal.js');
const {controller}=require('../trial/legal-cause-review.js');
const match={id:'m1',case_id:'k1',status:'pending',tier:'fuzzy',list_date:'2026-12-16',court_label:'Example court',heading:'Hearing',serial_no:4};
test('preview follows listed diary fields',()=>{
  const p=diaryPreview(match);assert.equal(p.entry_date,match.list_date);assert.equal(p.source,'listed');assert.equal(p.may_create,true);
  assert.equal(diaryPreview({...match,status:'rejected'}),null);
});
test('confirmation creates one simulated diary entry and removes the pending row',async()=>{
  const api=createFakeCauseApi([match]),c=controller(api);await c.load();await c.decide('m1','confirm');
  assert.equal(c.get().total,0);assert.equal(api.inspect().diary.length,1);
  let conflict=false;try{await api.request('POST','/legal/cause-list/confirm/m1',{body:{decision:'confirm'}});}catch(e){conflict=e.status===409;}
  assert.ok(conflict);
});
test('rejection and an existing diary link create no new diary entries',async()=>{
  const api=createFakeCauseApi([match,{...match,id:'m2',diary_entry_id:'existing'}]);
  await api.request('POST','/legal/cause-list/confirm/m1',{body:{decision:'reject'}});
  const r=await api.request('POST','/legal/cause-list/confirm/m2',{body:{decision:'confirm'}});
  assert.equal(r.diary_created,false);assert.equal(api.inspect().diary.length,0);assert.equal(api.inspect().audit.length,2);
});