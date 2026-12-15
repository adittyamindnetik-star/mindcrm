const test=require('node:test'),assert=require('node:assert/strict');
const {createLegalApi}=require('../trial/legal-api.js');
const {createController,render}=require('../trial/legal-work-files-preview.js');
test('routes work, files and documents through client with workspace',async()=>{
 const calls=[];
 const api=createLegalApi({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'fake'}}})}},getWorkspaceId:'test',fetchImpl:async(url,opts)=>{
  calls.push([url,opts]);return {ok:true,text:async()=>JSON.stringify(url.includes('file-register')?{files:[]}:[])};}});
 const c=createController(api);await c.load('work',{q:'test'});await c.load('files',{status:'out'});await c.load('documents');
 assert.deepEqual(calls.map(x=>x[0]),['/v1/legal/board?limit=50&offset=0&q=test','/v1/legal/file-register?limit=50&offset=0&status=out','/v1/legal/documents?limit=50&offset=0']);
 assert.equal(calls[0][1].headers['X-Workspace'],'test');assert.equal(c.getState().status,'ready');
});
test('escape data, reject invalid filters and show denied state',async()=>{
 const c=createController({routes:{getLegalBoard:async()=>{throw {status:403};}}});
 await c.load('work');assert.equal(c.getState().status,'denied');
 await assert.rejects(c.load('checklist',{caseId:'bad'}));
 assert.ok(!render({page:'files',status:'ready',rows:[{title:'<script>'}]}).includes('<script>'));
});
test('late response cannot replace newer page',async()=>{
 let finish;const c=createController({routes:{getLegalBoard:()=>new Promise(r=>finish=r),getLegalFileRegister:async()=>({files:[]})}});
 const pending=c.load('work');await c.load('files');finish([]);await pending;assert.equal(c.getState().page,'files');
});
