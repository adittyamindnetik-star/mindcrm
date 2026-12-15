'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createLegalApi}=require('../trial/legal-api.js');
const {createController,render}=require('../trial/legal-workspace-preview.js');
const json=(x,status=200)=>new Response(JSON.stringify(x),{status});
test('board and cases use authenticated routes and bounded paging',async()=>{
  const calls=[];
  const api=createLegalApi({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}},getWorkspaceId:'workspace',fetchImpl:async(url,opts)=>{calls.push([url,opts]);return json([{case_no:'1'}]);}});
  const c=createController(api,{pageSize:2});
  await c.load('board','alpha');await c.load('cases','',2);
  assert.equal(calls[0][0],'/v1/legal/board?limit=2&offset=0&q=alpha');
  assert.equal(calls[1][0],'/v1/legal/cases?limit=2&offset=2');
  assert.equal(calls[0][1].headers.Authorization,'Bearer fake');
  assert.equal(calls[0][1].headers['X-Workspace'],'workspace');
  assert.equal(c.getState().status,'ready');
  await assert.rejects(c.load('bad'));c.dispose();
});
test('late response cannot overwrite newer workspace view',async()=>{
  let finish;
  const api={routes:{getLegalBoard:()=>new Promise(r=>{finish=r;}),getLegalResource:async()=>[{case_no:'new'}]}};
  const c=createController(api);const old=c.load('board');await c.load('cases');
  finish([{case_no:'old'}]);await old;
  assert.equal(c.getState().rows[0].case_no,'new');c.dispose();
});
test('errors do not expose server details and rendered values are escaped',async()=>{
  const c=createController({routes:{getLegalBoard:async()=>{throw Object.assign(Error('private'),{status:403});}}});
  await c.load();assert.equal(c.getState().status,'denied');
  assert.doesNotMatch(render(c.getState()),/private/);
  const html=render({page:'cases',q:'<script>',offset:0,status:'ready',rows:[{case_no:'<img onerror=x>',client_name:'A&B',fee_due:123}]});
  assert.match(html,/&lt;img/);assert.match(html,/A&amp;B/);assert.doesNotMatch(html,/123|<script>/);
});
