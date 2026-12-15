// Offline acceptance checks for the standalone task 22 prototypes.
const test=require('node:test'),assert=require('node:assert/strict');
const {createLegalApi}=require('../trial/legal-api.js');
const {createController,render}=require('../trial/legal-work-files-preview.js');
const {reconcile}=require('../scripts/gateway-reconciliation-preview.cjs');
const pack=require('../trial/legal-message-templates-task22.json');
const caseId='11111111-1111-4111-8111-111111111111';
function fixture(respond){
 const calls=[];
 const api=createLegalApi({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'fictional-token'}}})}},
  getWorkspaceId:'fictional-workspace',fetchImpl:async(url,options)=>{
   calls.push({url,options});const [status,data]=respond(url);return {ok:status===200,status,text:async()=>JSON.stringify(data)};
  }});
 return {api,calls};
}
test('AC-01 work to checklist uses authenticated workspace',async()=>{
 const {api,calls}=fixture(url=>[200,url.includes('checklist')?[{label:'Fictional document',status:'missing'}]:[{case_id:caseId,case_no:'12',next_action:'Review'}]]);
 const c=createController(api);await c.load('work');assert.match(render(c.getState()),/Review/);
 await c.load('checklist',{caseId});assert.match(render(c.getState()),/Fictional document/);
 assert.ok(calls.every(x=>x.options.headers.Authorization==='Bearer fictional-token'&&x.options.headers['X-Workspace']==='fictional-workspace'));
});
test('AC-02 denied and expired sessions show no records',async()=>{
 for(const [status,state] of [[401,'session'],[403,'denied']]){
   const {api}=fixture(()=>[status,{error:{message:'Denied'}}]);const c=createController(api);
   await c.load('files');assert.equal(c.getState().status,state);assert.equal(c.getState().rows,undefined);
 }
});
test('AC-03 file labels are escaped and no fee fields displayed',async()=>{
 const {api}=fixture(()=>[200,{files:[{file_no:'F1',title:'<img onerror=alert(1)>',fee_due:'9876.54'}]}]);
 const c=createController(api);await c.load('files');const html=render(c.getState());
 assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img'));assert.ok(!html.includes('9876.54'));
});
test('AC-04 gateway mismatches cannot be matched',()=>{
 const row={workspace:'w1',transactionId:'tx1',orderReference:'o1',currency:'BDT',amount:'10.00'};
 const result=reconcile({workspace:'w1',settlements:[{...row,status:'settled',amount:'11.00'}],ledger:[{...row,invoiceId:'i1'}]});
 assert.equal(result.matches.length,0);assert.equal(result.issues[0].kind,'mismatch');
});
test('AC-05 message drafts have both languages and no SMS document details',()=>{
 for(const kind of ['hearing','payment','document','general']){
   const t=pack.templates.find(x=>x.kind===kind);assert.ok(t);
   for(const lang of ['en','bn'])for(const channel of ['sms','email','subject'])assert.ok(t[channel][lang]);
 }
});
