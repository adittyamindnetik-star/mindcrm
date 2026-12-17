const fs=require('fs');
let JSDOM,VirtualConsole;
try{({JSDOM,VirtualConsole}=require('jsdom'))}
catch(e){try{({JSDOM,VirtualConsole}=require('/tmp/legal-verify/node_modules/jsdom'))}
catch(e2){console.log('SKIP ui-api-wiring: jsdom not installed');process.exit(0)}}
let html=fs.readFileSync(__dirname+'/../trial/legal.html','utf8');
const css=fs.readFileSync(__dirname+'/../trial/legal-ui.css','utf8');
const js=fs.readFileSync(__dirname+'/../trial/legal.js','utf8');
html=html.replace('<link rel="stylesheet" href="legal-ui.css">','<style>'+css+'</style>')
         .replace('<script src="legal.js"></script>','<script>'+js+'</script>');
const errors=[];const vc=new VirtualConsole();
vc.on('jsdomError',e=>{const m=String(e.message||e);if(!/Not implemented/.test(m))errors.push(m)});
const WS='76ee0b2d-4ea5-4387-8124-dba3acff9971';
const CID='11111111-1111-4111-8111-111111111111',KID='22222222-2222-4222-8222-222222222222';
const MID='33333333-3333-4333-8333-333333333333',TASKID='44444444-4444-4444-8444-444444444444',
 FILEID='55555555-5555-4555-8555-555555555555',DOCID='66666666-6666-4666-8666-666666666666',MEMID='77777777-7777-4777-8777-777777777777';
const calls=[];
let emptyMode=false;
const dom=new JSDOM(html,{url:'https://example.test/legal.html',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,
 beforeParse(w){w.addEventListener('error',e=>errors.push(String(e.message||e.error)));
  w.prompt=()=>'x';w.confirm=()=>true;w.print=()=>{};
  w.URL.createObjectURL=()=>'blob:x';w.URL.revokeObjectURL=()=>{};
  if(!w.HTMLDialogElement.prototype.showModal){w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false}}
  w.fetch=async(url,opts={})=>{calls.push({url,opts});
   const J=(body,status=200)=>({ok:status<300,status,json:async()=>body});
   if(url==='/v1/config')return J({supabaseUrl:'https://proj.supabase.co',anonKey:'anon123',defaultWorkspace:WS});
   if(url.startsWith('https://proj.supabase.co/auth/v1/token')){
     const b=JSON.parse(opts.body);
     if(b.password!=='secret')return J({error_description:'Invalid login credentials'},400);
     return J({access_token:'jwt-abc'})}
   if(!(opts.headers&&opts.headers.Authorization==='Bearer jwt-abc'))return J({message:'unauth'},401);
   if(opts.headers['X-Workspace']!==WS)return J({message:'bad ws'},403);
   if(url==='/v1/me')return J({role:'Admin',permissions:null,tenant:WS});
   if(url.startsWith('/v1/legal/board'))return J(emptyMode?[]:[{case_id:KID,court_system:'high_court',case_type:'writ petition',case_no:'999',case_year:2026,party_a:'Server Client',party_b:'Govt',appear_for:'party_a',court_name:'Court No. 5',status:'running',next_date:'2026-12-20',next_purpose:'For Hearing',next_action:'Server next action',client_id:CID,client_name:'Server Client',handler_name:'Junior — Tanvir',file_no:'MF-099',file_place:'Locker Z',fee_agreed:'200000',fee_received:'50000',tell_client:true,is_own_case:true}]);
   if(url.startsWith('/v1/legal/clients')&&(!opts.method||opts.method==='GET'))return J(emptyMode?[]:[{id:CID,legal_name:'Server Client',client_type:'company',phone:'017',email:'s@x.com',contact_pref:'whatsapp',referred_by:'Ref',active:true,version:1}]);
   if(url.startsWith('/v1/legal/cases')&&(!opts.method||opts.method==='GET'))return J([]);
   if(url.startsWith('/v1/legal/diary'))return J(emptyMode?[]:{entries:[{case_id:KID,entry_date:'2026-12-18',purpose:'For Order'}]});
   if(url.startsWith('/v1/legal/matters?'))return J([{id:MID,title:'Server matter',party_id:CID,opposite_party:'Other Party',nature:'Civil',status:'in_progress',opened_on:'2026-12-01',version:1}]);
   if(url.startsWith('/v1/legal/work-tasks?'))return J([{id:TASKID,title:'Server task',case_id:KID,assignee_id:MEMID,assignee:'Junior — Tanvir',due_date:'2026-12-19',status:'open',version:1}]);
   if(url.startsWith('/v1/legal/paper-files?'))return J([{id:FILEID,file_no:'MF-099',case_id:KID,place:'Locker Z',status:'in_place',version:1}]);
   if(url.startsWith('/v1/legal/documents?'))return J([{id:DOCID,title:'Server document',doc_type:'petition',case_id:KID,party_id:CID,paper_location:'Locker Z',is_private:false,version:1}]);
   if(url==='/v1/legal/hr/staff')return J([{member_id:MEMID,display_name:'Junior — Tanvir',active:true,designation:'Junior',status:'active',monthly_salary:'45000',version:1}]);
   if(url.startsWith('/v1/legal/hr/attendance?'))return J([{member_id:MEMID,display_name:'Junior — Tanvir',work_date:'2026-12-17',status:'present'}]);
   if(url.startsWith('/v1/legal/hr/leave?'))return J([{id:'88888888-8888-4888-8888-888888888888',member_id:MEMID,display_name:'Junior — Tanvir',from_date:'2026-12-22',to_date:'2026-12-23',reason:'Leave',status:'pending',version:1}]);
   if(url==='/v1/legal/hr/summary')return J({});
   if(url==='/v1/legal/clients'&&opts.method==='POST')return J({id:'99999999-9999-4999-8999-999999999999',legal_name:JSON.parse(opts.body).legal_name,version:1});
   if(url==='/v1/legal/cases'&&opts.method==='POST')return J({id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',version:1});
   if(opts.method==='POST'&&url==='/v1/legal/matters')return J({id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',version:1});
   if(opts.method==='POST'&&url==='/v1/legal/work-tasks')return J({id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',version:1});
   if(opts.method==='POST'&&url==='/v1/legal/paper-files')return J({id:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',version:1});
   if(opts.method==='POST'&&url==='/v1/legal/documents')return J({id:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',version:1});
   if(opts.method==='POST'&&url==='/v1/legal/hr/attendance')return J({id:'attendance-1'});
   if(opts.method==='POST'&&url==='/v1/legal/hr/leave')return J({id:'ffffffff-ffff-4fff-8fff-ffffffffffff',version:1});
   if(opts.method==='PATCH'&&url.includes('/legal/'))return J({id:url.split('/').pop(),version:2,status:'done'});
   if(opts.method==='DELETE'&&url==='/v1/legal/clients/'+CID)return J({id:CID,active:false});
   if(opts.method==='POST'&&url.includes('/legal/archive/'))return J({id:url.split('/').pop(),version:2,archived:true});
   return J({message:'not found '+url},404)}}});
const w=dom.window,d=w.document,tick=(ms=30)=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const A=(c,m)=>{if(c){pass++;console.log('PASS '+m)}else{fail++;console.log('FAIL '+m)}};
(async()=>{await tick(80);
 A(d.querySelector('#api-badge')&&/Offline/.test(d.querySelector('#api-badge').textContent),'offline badge default');
 // sign-in has no prefilled demo credentials (pilot); typing seeded member works
 A(d.querySelector('#loginemail').value===''&&d.querySelector('#loginpass').value==='','login not prefilled');
 d.querySelector('#loginemail').value='owner@chamber.example';
 d.querySelector('#loginpass').value='demo1234';
 [...d.querySelectorAll('button')].find(b=>b.textContent.trim()==='Sign in').click();await tick();
 A(d.querySelector('#loginwrap').style.display==='none','typed owner login works');
 A(/Arif Rahman/.test(d.querySelector('#view').textContent),'local demo data shown');
 // wrong password: stays offline, local intact
 let err='';try{await w.eval("connectApiWith('adittya.mindnetik@gmail.com','wrong','')")}catch(e){err=e.message}
 A(/sign-in failed/.test(err),'wrong password rejected: '+err);
 A(/Offline/.test(d.querySelector('#api-badge').textContent),'still offline after failure');
 A(/Arif Rahman/.test(d.querySelector('#view').textContent),'local data intact after failure');
 // connect
 const counts=await w.eval("connectApiWith('adittya.mindnetik@gmail.com','secret','')");
 A(counts.clients===1,'connect counts clients=1');
 A(w.eval('MINDLEGAL_API.connected')===true,'API connected flag');
 A(/Connected/.test(d.querySelector('#api-badge').textContent),'connected badge');
 A(/Server Client/.test(d.querySelector('#view').textContent),'board server case in One View');
 A(w.eval("DB.cases[0].next")==='2026-12-18','diary merged next date');
 A(w.eval("DB.cases[0].handler")==='Junior — Tanvir','board handler mapped');
 A(w.eval("DB.clients[0].name")==='Server Client','clients mapped');
 A(w.eval("DB.matters.some(m=>m.id==='"+MID+"'&&m.status==='In progress')"),'matters fetched and mapped');
 A(w.eval("DB.tasks.some(t=>t.id==='"+TASKID+"'&&t.status==='Open')"),'tasks fetched and mapped');
 A(w.eval("DB.files.some(f=>f.id==='"+FILEID+"'&&f.place==='Locker Z')"),'paper files fetched and mapped');
 A(w.eval("DB.docs.some(x=>x.id==='"+DOCID+"'&&x.type==='petition')"),'documents fetched and mapped');
 A(w.eval("DB.staff.some(s=>s._memberId==='"+MEMID+"'&&s.salary===45000)"),'HR staff and permitted salary mapped');
 A(w.eval("DB.attendance['2026-12-17']['Junior — Tanvir']==='Present'"),'HR attendance fetched');
 A(w.eval("DB.leaveRequests.some(x=>x._apiId&&x.status==='Pending')"),'HR leave fetched');
 w.eval('MINDLEGAL_API.fees=false;MINDLEGAL_API.permissions=[];refreshFromApi()');await tick(60);
 A(w.eval('DB.cases[0].feeAgreed===0&&DB.staff[0].salary===0'),'API role without legal:fees cannot inherit local seeded money');
 w.eval('MINDLEGAL_API.fees=true;MINDLEGAL_API.permissions=null;refreshFromApi()');await tick(60);
 const meCall=calls.find(c=>c.url==='/v1/me');
 A(meCall&&meCall.opts.headers['X-Workspace']===WS,'workspace header sent');
 w.eval("editClientApi('"+CID+"')");await tick();let ecf=d.querySelector('#form');
 ecf.querySelector('[name=name]').value='Edited Server Client';ecf.querySelector('[name=phone]').value='01999';
 ecf.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/clients/'+CID&&c.opts.method==='PATCH'),'client edit PATCH synced');
 w.eval("editCaseApi('"+KID+"')");await tick();let ekf=d.querySelector('#form');
 ekf.querySelector('[name=no]').value='1000';ekf.querySelector('[name=petitioner]').value='Edited Party';
 ekf.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/cases/'+KID&&c.opts.method==='PATCH'),'case edit PATCH synced');
 w.eval("toggleArchiveCase('"+KID+"')");await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/archive/case/'+KID&&c.opts.method==='POST'),'case delete/archive synced');
 w.eval("deactivateClientApi('"+CID+"')");await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/clients/'+CID&&c.opts.method==='DELETE'),'client delete/deactivation synced');
 w.eval("taskStatus('"+TASKID+"','Done')");await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/work-tasks/'+TASKID&&c.opts.method==='PATCH'),'task status sync uses versioned API');
 w.eval("moveFile('"+FILEID+"')");await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/paper-files/'+FILEID&&c.opts.method==='PATCH'),'paper-file location sync');
 w.eval("toggleArchiveFile('"+FILEID+"')");await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/archive/file/'+FILEID&&c.opts.method==='POST'),'paper-file archive sync');
 w.eval("openForm('matter')");await tick();let mf=d.querySelector('#form');
 mf.querySelector('[name=title]').value='New API matter';mf.querySelector('[name=nature]').value='Civil';
 mf.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(50);
 A(calls.some(c=>c.url==='/v1/legal/matters'&&c.opts.method==='POST'),'matter create sync');
 w.eval("openForm('task')");await tick();let tf=d.querySelector('#form');
 tf.querySelector('[name=title]').value='New API task';tf.querySelector('[name=assignee]').value='Junior — Tanvir';
 tf.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(50);
 A(calls.some(c=>c.url==='/v1/legal/work-tasks'&&c.opts.method==='POST'),'task create sync');
 w.eval("openForm('file')");await tick();let ff=d.querySelector('#form');
 ff.querySelector('[name=no]').value='MF-100';ff.querySelector('[name=place]').value='Locker B';
 ff.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(50);
 A(calls.some(c=>c.url==='/v1/legal/paper-files'&&c.opts.method==='POST'),'paper-file create sync');
 w.eval("openForm('doc')");await tick();let df=d.querySelector('#form');
 df.querySelector('[name=title]').value='New API document';
 df.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(50);
 A(calls.some(c=>c.url==='/v1/legal/documents'&&c.opts.method==='POST'),'document create sync');
 w.eval("markAttendance('Junior — Tanvir','Absent')");await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/hr/attendance'&&c.opts.method==='POST'),'HR attendance update sync');
 w.eval("leaveForm()");await tick();d.querySelector('#lv-reason').value='Approved leave';
 d.querySelector('#lvform').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(50);
 A(calls.some(c=>c.url==='/v1/legal/hr/leave'&&c.opts.method==='POST'),'HR leave request sync');
 w.eval("leaveDecision('88888888-8888-4888-8888-888888888888','Approved')");await tick(40);
 A(calls.some(c=>c.url==='/v1/legal/hr/leave/88888888-8888-4888-8888-888888888888'&&c.opts.method==='PATCH'),'HR leave decision sync');
 const oldClient=w.eval('DB.clients[0].name'),oldCaseCount=w.eval('DB.cases.length');emptyMode=true;
 await w.eval('refreshFromApi()');
 A(w.eval('MINDLEGAL_API.empty')===true,'empty-workspace guard identifies empty server');
 A(w.eval('DB.clients[0].name')===oldClient&&w.eval('DB.cases.length')===oldCaseCount,'empty server preserves local fallback');
 emptyMode=false;
 // add client sync
 w.eval("openForm('client')");await tick();
 const f=d.querySelector('#form');
 f.querySelector('[name=name]').value='New Synced Client';
 f.querySelector('[name=email]').value='new@x.com';
 f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(80);
 A(calls.some(c=>c.url==='/v1/legal/clients'&&c.opts.method==='POST'),'client POST synced');
 A(w.eval("DB.clients.some(c=>c.id==='99999999-9999-4999-8999-999999999999')"),'client server id adopted');
 // add case sync
 w.eval("openForm('case')");await tick();
 const cf=d.querySelector('#form');
 cf.querySelector('[name=type]').value='Money Suit';cf.querySelector('[name=no]').value='55';
 cf.querySelector('[name=petitioner]').value='Server Client';cf.querySelector('[name=respondent]').value='Other';
 cf.querySelector('[name=client]').value=CID;
 cf.querySelector('[name=feeAgreed]').value='100000';
 cf.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(80);
 const casePost=calls.find(c=>c.url==='/v1/legal/cases'&&c.opts.method==='POST');
 A(!!casePost,'case POST synced');
 A(casePost&&JSON.parse(casePost.opts.body).party_id===CID,'case party_id uuid sent');
 A(casePost&&JSON.parse(casePost.opts.body).fee_agreed==='100000','case fee sent (Admin fees)');
 A(w.eval("DB.cases.some(k=>k.id==='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')"),'case server id adopted');
 // disconnect restores local snapshot
 w.eval('disconnectApi()');await tick();
 A(/Offline/.test(d.querySelector('#api-badge').textContent),'offline badge after disconnect');
 A(w.eval("DB.clients.some(c=>c.name==='Arif Rahman')"),'local snapshot restored');
 A(errors.length===0,'zero errors '+(errors[0]||''));
 console.log(`\n${pass} pass, ${fail} fail`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
