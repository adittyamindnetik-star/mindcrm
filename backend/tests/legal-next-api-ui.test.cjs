'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {createLegalApi}=require('../trial/legal-api.js');
const {createPreview,renderPage}=require('../trial/legal-next-api-ui.js');
function fixture(handler){
  const calls=[];const api=createLegalApi({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'fake-token'}}})}},getWorkspaceId:'fake-workspace',fetchImpl:async(url,options)=>{calls.push({url,options});return handler(url,options);}});
  return {calls,preview:createPreview({api})};
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
test('One View fetches board and client rows with workspace authentication',async()=>{
  const {calls,preview}=fixture(url=>json(url.includes('clients-board')?[{client_name:'Client'}]:[{case_ref:'Case 1'}]));
  const s=await preview.load('board','test',0);assert.equal(s.status,'ready');assert.equal(s.clients.length,1);assert.equal(s.records.length,1);
  assert.deepEqual(calls.map(c=>c.url),['/v1/legal/board?limit=50&offset=0&q=test','/v1/legal/clients-board?limit=50&offset=0&q=test']);
  for(const c of calls){assert.equal(c.options.headers.Authorization,'Bearer fake-token');assert.equal(c.options.headers['X-Workspace'],'fake-workspace');}
});
test('Cases uses the generic cases route and escapes untrusted values',async()=>{
  const {calls,preview}=fixture(()=>json([{case_type:'<img>',case_no:'1',client_name:'A&B'}]));
  const s=await preview.load('cases','',50);assert.equal(calls[0].url,'/v1/legal/cases?limit=50&offset=50');
  const html=renderPage('cases',s);assert.match(html,/&lt;img&gt;/);assert.match(html,/A&amp;B/);assert.doesNotMatch(html,/<img>/);
});
test('errors show a retry state without displaying server details',async()=>{
  const {preview}=fixture(()=>json({message:'private'},401));const s=await preview.load('cases');
  assert.equal(s.status,'error');assert.match(renderPage('cases',s),/session expired/);assert.doesNotMatch(renderPage('cases',s),/private/);
});
test('stale responses cannot replace a newer search',async()=>{
  let release;const slow=new Promise(resolve=>release=resolve);
  const {preview}=fixture(url=>url.includes('q=old')?slow:json([{case_no:'new'}]));
  const old=preview.load('cases','old');await new Promise(resolve=>setImmediate(resolve));
  await preview.load('cases','new');release(json([{case_no:'old'}]));await old;
  assert.equal(preview.state('cases').records[0].case_no,'new');
});
