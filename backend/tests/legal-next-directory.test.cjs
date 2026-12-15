'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createLegalApi}=require('../trial/legal-api.js');
const {createDirectory,renderDiary,renderClients}=require('../trial/legal-next-directory.js');
const id='11111111-1111-4111-8111-111111111111';
function setup(reply){
  const calls=[];
  const api=createLegalApi({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}},
    getWorkspaceId:'workspace',fetchImpl:async(url,options)=>{calls.push({url,options});return {ok:true,status:200,text:async()=>JSON.stringify(reply(url))};}});
  return {calls,d:createDirectory({getApi:()=>api,limit:2})};
}
test('diary requests the selected range and escapes returned text',async()=>{
  const {d,calls}=setup(()=>({date:'2026-12-15',from:'2026-12-15',to:'2026-12-15',entries:[{case_ref:'<script>',entry_date:'2026-12-15'}]}));
  d.setDiary('2026-12-15','week');await d.load('diary');
  assert.equal(calls[0].url,'/v1/legal/diary?view=week&date=2026-12-15');
  assert.equal(calls[0].options.headers['X-Workspace'],'workspace');
  assert.ok(renderDiary(d.states().diary).includes('&lt;script&gt;'));
});
test('client search and history use separate authenticated endpoints',async()=>{
  const {d,calls}=setup(url=>url.includes('/history')?{client:{legal_name:'Example'},cases:[],next_actions:[]}:[{id,legal_name:'Example'}]);
  d.setClients('Example',2);await d.load('clients');await d.openHistory(id);
  assert.equal(calls[0].url,'/v1/legal/clients?limit=2&offset=2&q=Example');
  assert.equal(calls[1].url,'/v1/legal/clients/'+id+'/history');
  assert.ok(renderClients(d.states().clients,d.states().history,2).includes('Client history'));
});
test('invalid client IDs and diary views are rejected',()=>{
  const {d}=setup(()=>[]);
  assert.throws(()=>d.openHistory('local-id'));
  assert.throws(()=>d.setDiary('2026-12-15','year'));
});
test('old directory responses cannot overwrite a newer search',async()=>{
  let release;
  const slow=new Promise(resolve=>release=resolve);
  const api={routes:{getLegalClients:({query})=>query.q==='old'?slow:Promise.resolve([{id,legal_name:'New'}])}};
  const d=createDirectory({getApi:()=>api});
  d.setClients('old');const old=d.load('clients');d.setClients('new');await d.load('clients');
  release([{legal_name:'Old'}]);await old;
  assert.equal(d.states().clients.data[0].legal_name,'New');
});