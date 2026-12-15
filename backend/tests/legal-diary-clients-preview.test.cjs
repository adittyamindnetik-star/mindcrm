'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createLegalApi}=require('../trial/legal-api.js');
const {createController,render,validDate}=require('../trial/legal-diary-clients-preview.js');
const id='00000000-0000-0000-0000-000000000001';
const json=(v,status=200)=>new Response(JSON.stringify(v),{status});
test('diary, client search and history use authenticated routes',async()=>{
  const calls=[];
  const api=createLegalApi({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}},
    getWorkspaceId:'workspace',fetchImpl:async(url,opts)=>{
      calls.push([url,opts]);
      if(url.includes('/diary'))return json({entries:[{purpose:'<img>'}],from:'2026-12-15',to:'2026-12-15'});
      if(url.includes('/history'))return json({client:{client_name:'A&B'},summary:{cases_total:2,fee_due:'secret'}});
      return json([{client_id:id,client_name:'<client>'}]);
    }});
  const c=createController(api,{pageSize:2});
  await c.load('diary',{date:'2026-12-15',view:'week'});
  assert.match(render(c.getState()),/&lt;img&gt;/);
  await c.load('clients',{q:'name',offset:2});
  assert.match(render(c.getState()),/&lt;client&gt;/);
  await c.load('history',{clientId:id});
  assert.match(render(c.getState()),/A&amp;B/);assert.doesNotMatch(render(c.getState()),/secret/);
  assert.deepEqual(calls.map(x=>x[0]),['/v1/legal/diary?view=week&date=2026-12-15',
    '/v1/legal/clients?limit=2&offset=2&q=name','/v1/legal/clients/'+id+'/history']);
  assert.ok(calls.every(x=>x[1].headers.Authorization==='Bearer fake'&&x[1].headers['X-Workspace']==='workspace'));
});
test('invalid dates and IDs rejected before requests',async()=>{
  assert.equal(validDate('2026-02-30'),false);assert.equal(validDate('2028-02-29'),true);
  const c=createController({routes:{}});
  await assert.rejects(c.load('history',{clientId:'../other'}));
  await assert.rejects(c.load('diary',{date:'2026-02-30'}));
});
test('late results and errors do not reveal stale data',async()=>{
  let finish;
  const c=createController({routes:{getLegalDiary:()=>new Promise(r=>{finish=r;}),getLegalClients:async()=>{throw {status:403};}}});
  const old=c.load('diary');await c.load('clients');finish({entries:[{purpose:'private'}]});await old;
  assert.equal(c.getState().status,'denied');assert.doesNotMatch(render(c.getState()),/private/);
  c.dispose();await assert.rejects(c.load('diary'));
});
