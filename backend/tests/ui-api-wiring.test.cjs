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
const calls=[];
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
   if(url.startsWith('/v1/legal/board'))return J([{case_id:KID,court_system:'high_court',case_type:'writ petition',case_no:'999',case_year:2026,party_a:'Server Client',party_b:'Govt',appear_for:'party_a',court_name:'Court No. 5',status:'running',next_date:'2026-12-20',next_purpose:'For Hearing',next_action:'Server next action',client_id:CID,client_name:'Server Client',handler_name:'Junior — Tanvir',file_no:'MF-099',file_place:'Locker Z',fee_agreed:'200000',fee_received:'50000',tell_client:true,is_own_case:true}]);
   if(url.startsWith('/v1/legal/clients')&&(!opts.method||opts.method==='GET'))return J([{id:CID,legal_name:'Server Client',client_type:'company',phone:'017',email:'s@x.com',contact_pref:'whatsapp',referred_by:'Ref'}]);
   if(url.startsWith('/v1/legal/cases')&&(!opts.method||opts.method==='GET'))return J([]);
   if(url.startsWith('/v1/legal/diary'))return J({entries:[{case_id:KID,entry_date:'2026-12-18',purpose:'For Order'}]});
   if(url==='/v1/legal/clients'&&opts.method==='POST')return J({id:'33333333-3333-4333-8333-333333333333',legal_name:JSON.parse(opts.body).legal_name});
   if(url==='/v1/legal/cases'&&opts.method==='POST')return J({id:'44444444-4444-4444-8444-444444444444'});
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
 const meCall=calls.find(c=>c.url==='/v1/me');
 A(meCall&&meCall.opts.headers['X-Workspace']===WS,'workspace header sent');
 // add client sync
 w.eval("openForm('client')");await tick();
 const f=d.querySelector('#form');
 f.querySelector('[name=name]').value='New Synced Client';
 f.querySelector('[name=email]').value='new@x.com';
 f.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick(80);
 A(calls.some(c=>c.url==='/v1/legal/clients'&&c.opts.method==='POST'),'client POST synced');
 A(w.eval("DB.clients.some(c=>c.id==='33333333-3333-4333-8333-333333333333')"),'client server id adopted');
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
 A(w.eval("DB.cases.some(k=>k.id==='44444444-4444-4444-8444-444444444444')"),'case server id adopted');
 // disconnect restores local snapshot
 w.eval('disconnectApi()');await tick();
 A(/Offline/.test(d.querySelector('#api-badge').textContent),'offline badge after disconnect');
 A(w.eval("DB.clients.some(c=>c.name==='Arif Rahman')"),'local snapshot restored');
 A(errors.length===0,'zero errors '+(errors[0]||''));
 console.log(`\n${pass} pass, ${fail} fail`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
