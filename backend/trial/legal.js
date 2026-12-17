/* MindCRM Legal trial UI — extracted from legal.html inline scripts (order preserved) for CSP script-src 'self'. */
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const todayISO=()=>new Date().toISOString().slice(0,10);
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00');d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const fmt=iso=>iso?new Date(iso+'T00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}):'—';
let SESSION=null;try{SESSION=JSON.parse(sessionStorage.getItem('mindlegal-session'))}catch(e){}
const canFees=()=>window.MINDLEGAL_API?.connected?!!window.MINDLEGAL_API.fees:(!SESSION||SESSION.role==='Owner');
const money=n=>canFees()?'৳'+Number(n||0).toLocaleString('en-IN'):'•••';
function pickRole(b){document.querySelectorAll('#rolechips button').forEach(x=>x.classList.toggle('on',x===b))}
function doLogin(){const email=$('#loginemail').value.trim(),pass=$('#loginpass').value;
 const role=document.querySelector('#rolechips button.on')?.dataset.role||'Owner';
 if(!email.includes('@')||pass.length<4){$('#loginerr').textContent='Enter a valid email and password.';return}
 SESSION={email,role,name:role==='Owner'?'Owner (Advocate)':role==='Junior'?'Junior — Tanvir':'Clerk — Mamun'};
 sessionStorage.setItem('mindlegal-session',JSON.stringify(SESSION));applySession();render();toast('Welcome, '+SESSION.name)}
function doLogout(){SESSION=null;sessionStorage.removeItem('mindlegal-session');
 const p=$('#loginpass');if(p)p.value='';const e=$('#loginemail');if(e)e.value='';
 applySession()}
function applySession(){const w=$('#loginwrap');if(w)w.style.display=SESSION?'none':'grid';
 const who=$('#whoami');if(who)who.innerHTML=SESSION?'<b style="color:#fff">'+esc(SESSION.name)+'</b><br>'+esc(SESSION.role)+' · '+esc(SESSION.email)+'<br>':''}
const COURTS={appellate:'Appellate Division',high_court:'High Court Division',judge_court:'Judge Court',tribunal:'Tribunals'};
const PARTIES={appellate:['Appellant','Respondent'],high_court:['Petitioner','Respondent'],judge_court:['Plaintiff / Complainant','Defendant / Accused'],tribunal:['Applicant','Opposite party']};
function seed(){const t=todayISO();return {
clients:[
{id:'c1',name:'Arif Rahman',type:'Individual',phone:'01700000001',email:'arif@example.com',referred:'Senior chamber',pref:'WhatsApp',notes:''},
{id:'c2',name:'Delta Textiles Ltd',type:'Company',phone:'01800000002',email:'legal@delta.example',referred:'Existing client',pref:'Email',notes:''},
{id:'c3',name:'Nasrin Akter',type:'Individual',phone:'01900000003',email:'nasrin@example.com',referred:'Walk-in',pref:'Phone call',notes:''}],
cases:[
{id:'k1',court:'high_court',type:'Writ Petition',no:'4521',year:2026,petitioner:'Arif Rahman',respondent:'Government of Bangladesh',side:'Petitioner',client:'c1',instructed:'',section:'Article 102',district:'Dhaka',bench:'Court No. 12',filed:addDays(t,-40),next:t,purpose:'For Hearing',status:'Running',feeAgreed:150000,feeReceived:100000,tell:true,own:true,oppAdv:'DAG office'},
{id:'k2',court:'judge_court',type:'Money Suit',no:'118',year:2025,petitioner:'Delta Textiles Ltd',respondent:'Green Traders',side:'Plaintiff',client:'c2',instructed:'',section:'CPC',district:'Gazipur',bench:'Joint District Judge',filed:addDays(t,-120),next:addDays(t,1),purpose:'For Evidence',status:'Running',feeAgreed:300000,feeReceived:120000,tell:true,own:true,oppAdv:'Adv. Karim'},
{id:'k3',court:'appellate',type:'Civil Appeal',no:'88',year:2026,petitioner:'Nasrin Akter',respondent:'City Corporation',side:'Appellant',client:'c3',instructed:'Senior Adv. Chowdhury',section:'',district:'Dhaka',bench:'Appellate Division',filed:addDays(t,-15),next:'',purpose:'',status:'Running',feeAgreed:200000,feeReceived:200000,tell:false,own:true,oppAdv:''},
{id:'k4',court:'tribunal',type:'Artha Rin Suit',no:'640',year:2024,petitioner:'Delta Textiles Ltd',respondent:'Metro Bank',side:'Defendant',client:'c2',instructed:'',section:'Artha Rin Adalat Ain',district:'Dhaka',bench:'Artha Rin Adalat 3',filed:addDays(t,-300),next:addDays(t,6),purpose:'For Argument',status:'Running',feeAgreed:250000,feeReceived:80000,tell:true,own:true,oppAdv:'Adv. Sultana'}],
matters:[
{id:'m1',title:'Land mutation dispute — Uttara plot',client:'c1',opposite:'Rahim Uddin',nature:'Property / mutation',status:'In progress',opened:addDays(t,-9)},
{id:'m2',title:'Cheque dishonour notice',client:'c3',opposite:'Green Traders',nature:'NI Act — notice stage',status:'Waiting',opened:addDays(t,-3)}],
orders:[
{id:'o1',case:'k1',type:'Stay',granted:addDays(t,-12),expires:addDays(t,2),note:'Stay of impugned order'},
{id:'o2',case:'k4',type:'Injunction',granted:addDays(t,-20),expires:addDays(t,9),note:'Status quo'}],
tasks:[
{id:'t1',title:'Prepare paper book for Writ Petition 4521',case:'k1',assignee:'Junior — Tanvir',due:t,status:'For review'},
{id:'t2',title:'Collect certified copy of order',case:'k2',assignee:'Clerk — Mamun',due:addDays(t,-1),status:'Open'},
{id:'t3',title:'Draft legal notice',case:'',assignee:'Junior — Tanvir',due:addDays(t,1),status:'Open'}],
docs:[
{id:'d1',title:'Writ petition with annexures',type:'Petition',case:'k1',client:'c1',link:'',place:'Chamber shelf A-3',date:addDays(t,-40),priv:false},
{id:'d2',title:'Vakalatnama — Delta Textiles',type:'Vakalatnama',case:'k2',client:'c2',link:'',place:'File room',date:addDays(t,-100),priv:true}],
files:[
{id:'f1',no:'MF-001',case:'k1',place:'Shelf A-3',status:'In place'},
{id:'f2',no:'MF-002',case:'k2',place:'Court bag',status:'Out'},
{id:'f3',no:'MF-003',case:'k4',place:'Shelf B-1',status:'In place'}],
holidays:[],activity:[
{id:'a1',at:addDays(t,-1),actor:'Junior — Tanvir',action:'Prepared paper book, sent for review',case:'k1',client:'c1'},
{id:'a2',at:addDays(t,-2),actor:'Clerk — Mamun',action:'Collected order copy from court',case:'k2',client:'c2'},
{id:'a3',at:addDays(t,-3),actor:'Owner (Advocate)',action:'Took charge of the case',case:'k4',client:'c2'},
{id:'a4',at:addDays(t,-1),actor:'Clerk — Mamun',action:'Filed vakalatnama',case:'k2',client:'c2'}],
notifications:[
{id:'n1',at:addDays(t,-1),channel:'WhatsApp',to:'Arif Rahman',template:'Hearing reminder',case:'k1',client:'c1',text:'Hearing tomorrow reminder sent'}],
team:[{name:'Owner (Advocate)',role:'Owner'},{name:'Junior — Tanvir',role:'Junior'},{name:'Clerk — Mamun',role:'Clerk'}]
}}
let DB;try{DB=JSON.parse(localStorage.getItem('mindlegal'))||seed()}catch(e){DB=seed()}
/* Defensive migration: old/partial/corrupt saved data must never break sign-in.
   Coerce every collection to an array of plain objects, objects to plain objects. */
const _isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function sanitizeDB(){
 if(!_isObj(DB))DB=seed();
 ['clients','cases','matters','orders','tasks','docs','files','team','activity','notifications',
  'holidays','confirmQueue','notices','clientLinks','savedViews','expenses','meetings',
  'leaveRequests','paymentRequests','staff'].forEach(k=>{
   DB[k]=Array.isArray(DB[k])?DB[k].filter(_isObj):[]});
 if(!_isObj(DB.attendance))DB.attendance={};
 Object.keys(DB.attendance).forEach(d=>{if(!_isObj(DB.attendance[d]))DB.attendance[d]={}});
 if(!DB.team.length)DB.team=[{name:'Owner (Advocate)',role:'Owner'},{name:'Junior — Tanvir',role:'Junior'},{name:'Clerk — Mamun',role:'Clerk'}];
 DB.clients.forEach((c,i)=>{c.id=String(c.id||('c-mig-'+i));c.name=c.name||'Client';
   if(c.retainer&&!_isObj(c.retainer))delete c.retainer;
   if(c.retainer&&!Array.isArray(c.retainer.entries))c.retainer.entries=[]});
 DB.cases.forEach((k,i)=>{k.id=String(k.id||('k-mig-'+i));k.type=k.type||'Case';k.no=k.no||'—';
   k.year=k.year||new Date().getFullYear();k.status=k.status||'Running';
   k.petitioner=k.petitioner||'';k.respondent=k.respondent||'';
   k.feeAgreed=+k.feeAgreed||0;k.feeReceived=+k.feeReceived||0;
   if(!Array.isArray(k.checklist))k.checklist=[];
   k.checklist=k.checklist.filter(_isObj);
   ['quotations','invoices','payments','deadlines'].forEach(f=>{
     if(k[f]!==undefined&&!Array.isArray(k[f]))delete k[f];
     if(Array.isArray(k[f]))k[f]=k[f].filter(_isObj)})});
 DB.staff.forEach((m,i)=>{m.name=m.name||('Staff '+(i+1));m.role=m.role||'Staff'});
 return DB}
window.sanitizeDB=sanitizeDB;
sanitizeDB();
const HANDLERS={'k1':'Junior — Tanvir','k2':'Clerk — Mamun','k3':'Owner (Advocate)','k4':'Owner (Advocate)'};
const LOCKERS={'k1':'Locker A · Folder MF-001','k2':'Locker B · Folder MF-002','k3':'Locker A · Folder MF-004','k4':'Locker C · Folder MF-003'};
const NEXTA={'k1':'Argue the writ; carry paper book + stay order copy','k2':'Lead evidence; confirm witnesses by phone','k3':'Fix a date — check cause list and mention','k4':'Prepare argument notes; collect bank statement'};
DB.cases.forEach(k=>{k.handler=k.handler||HANDLERS[k.id]||'Owner (Advocate)';
 k.locker=k.locker||LOCKERS[k.id]||'Locker A · Folder —';
 k.nextAction=k.nextAction||NEXTA[k.id]||'Review file and set next step';
 if(!k.checklist.length)k.checklist=[['Vakalatnama',true],['Petition / Plaint',true],['Affidavit',k.id!=='k3'],['Order copy',k.id==='k1'||k.id==='k4'],['Judgment',false],['Fee receipt',k.feeReceived>0]].map(([name,done])=>({name,done}))});
const save=()=>localStorage.setItem('mindlegal',JSON.stringify(DB));
function resetData(){if(confirm('Reset workspace to starting data?')){DB=seed();save();render();toast('Workspace reset')}}
let page='command',courtTab='all',statusTab='Running',actPerson='',actCase='';
const PAGES=[['command','⬢','One View'],['today','◉','Today'],['diary','▦','Diary'],['cases','⚖','Cases'],['matters','✎','Matters'],['work','✓','Work'],['clients','◎','Clients'],['chamber','▣','Chamber'],['reminders','🔔','Reminders'],['activity','☰','Activity'],['reports','▤','Reports']];
const clientName=id=>DB.clients.find(c=>c.id===id)?.name||'—';
const caseLabel=k=>k?`${k.type} ${k.no}/${k.year}`:'—';
const caseById=id=>DB.cases.find(k=>k.id===id);
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',2600)}
let gPending=false;
document.addEventListener('keydown',e=>{
 const tag=document.activeElement.tagName,typing=['INPUT','TEXTAREA','SELECT'].includes(tag);
 if(e.key==='Escape'){closeDrawer();const s=$('#sdrop');if(s)s.innerHTML='';return}
 if(typing)return;
 if(e.key==='/'){e.preventDefault();$('#q').focus();return}
 if(e.key==='?'){shortcutsHelp();return}
 if(e.key==='n'||e.key==='N'){openForm('case');return}
 if(e.key==='g'||e.key==='G'){gPending=true;setTimeout(()=>gPending=false,900);return}
 if(gPending){const map={o:'command',t:'today',d:'diary',c:'cases',m:'matters',w:'work',l:'clients',h:'chamber',r:'reports',a:'activity'};
  const dest=map[e.key.toLowerCase()];gPending=false;if(dest){page=dest;render()}}
});
document.addEventListener('click',e=>{if(!e.target.closest('.searchwrap')){const s=$('#sdrop');if(s)s.innerHTML=''}});
/* Sidebar groups (MindVision-style): each group expands/collapses
   independently, open state persisted, active page's group auto-expands
   whenever navigation lands on a page inside it. */
const NAV_GROUPS=[
 ['overview','Overview',['command','today','diary','courtlists']],
 ['practice','Practice',['cases','matters','work']],
 ['clients-files','Clients & Files',['clients','files']],
 ['chamber-ops','Chamber Ops',['chamber','reminders','activity']],
 ['insights','Insights',['reports']]];
const navGroupOf=id=>(NAV_GROUPS.find(g=>g[2].includes(id))||[])[0]||'';
let navOpenGroups=null;try{navOpenGroups=JSON.parse(localStorage.getItem('mindlegal-nav-groups'))}catch(e){}
if(!navOpenGroups||typeof navOpenGroups!=='object')navOpenGroups={overview:true};
let navLastPage=null;
function persistNavGroups(){try{localStorage.setItem('mindlegal-nav-groups',JSON.stringify(navOpenGroups))}catch(e){}}
function navBadges(){try{const t=todayISO();
 const hearings=DB.cases.filter(k=>k.status==='Running'&&k.next&&k.next<=addDays(t,2)).length;
 const payments=DB.clients.filter(c=>DB.cases.filter(k=>k.client===c.id).reduce((s,k)=>s+caseDue(k),0)>0).length;
 const recent=DB.activity.filter(a=>a.at>=addDays(t,-1)).length;
 return{reminders:hearings+payments,activity:recent}}catch(e){return{}}}
function toggleNavGroup(gid){
 navOpenGroups[gid]=!navOpenGroups[gid];persistNavGroups();
 const gr=document.querySelector(`.nav-group[data-group="${gid}"]`);if(!gr)return;
 const open=!!navOpenGroups[gid];
 gr.classList.toggle('open',open);
 const head=gr.querySelector('.nav-group-head'),items=gr.querySelector('.nav-group-items');
 if(head)head.setAttribute('aria-expanded',String(open));
 if(items)items.setAttribute('aria-hidden',String(!open))}
function nav(){
 if(page!==navLastPage){const gid=navGroupOf(page);if(gid&&!navOpenGroups[gid]){navOpenGroups[gid]=true;persistNavGroups()}navLastPage=page}
 const badges=navBadges(),byId=Object.fromEntries(PAGES.map(p=>[p[0],p]));
 const badge=n=>n?`<span class="nav-badge" aria-label="${n} needing attention">${n>99?'99+':n}</span>`:'';
 const item=id=>{const p=byId[id];if(!p)return'';const[pid,ic,l]=p;
  return `<button type="button" class="nav-item ${page===pid?'on':''}" ${page===pid?'aria-current="page"':''} onclick="page='${pid}';render()"><span class="nav-icon" aria-hidden="true">${ic}</span><span class="lbl">${l}</span>${badge(badges[pid])}</button>`};
 const grouped=new Set(NAV_GROUPS.flatMap(g=>g[2]));
 $('#nav').innerHTML=NAV_GROUPS.map(([gid,label,ids])=>{
  const open=!!navOpenGroups[gid],hasActive=ids.includes(page);
  const total=ids.reduce((s,id)=>s+(badges[id]||0),0);
  return `<div class="nav-group ${open?'open':''}" data-group="${gid}">
   <button type="button" class="nav-group-head ${hasActive?'has-active':''}" id="navhead-${gid}" aria-expanded="${open}" aria-controls="navitems-${gid}" onclick="toggleNavGroup('${gid}')">
    <span class="lbl">${label}</span>${badge(total)}<span class="nav-chev" aria-hidden="true">›</span></button>
   <div class="nav-group-items" id="navitems-${gid}" role="group" aria-labelledby="navhead-${gid}" aria-hidden="${!open}">
    <div class="nav-group-inner">${ids.map(item).join('')}</div></div></div>`}).join('')
  +PAGES.filter(p=>!grouped.has(p[0])).map(p=>item(p[0])).join('')}
function matchQ(s){const q=$('#q').value.trim().toLowerCase();return !q||String(s).toLowerCase().includes(q)}
function caseRow(k){return `<tr class="clickable" onclick="caseDetail('${k.id}')"><td><b>${esc(caseLabel(k))}</b><div class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)}</div></td>
<td>${esc(COURTS[k.court])}<div class="mut">${esc(k.bench||'')} ${k.district?'· '+esc(k.district):''}</div></td>
<td>${esc(clientName(k.client))}<div class="mut">For ${esc(k.side)}</div></td>
<td>${k.next?fmt(k.next):'<span class="pill warn">Needs a date</span>'}<div class="mut">${esc(k.purpose||'')}</div></td>
<td><span class="pill ${k.status==='Running'?'ok':'grey'}">${k.status}</span><div class="mut">Due ${money(k.feeAgreed-k.feeReceived)}</div></td>
<td><button class="btn ghost small" onclick="event.stopPropagation();setNext('${k.id}')">Set date</button> ${k.status==='Running'?`<button class="btn ghost small" onclick="event.stopPropagation();disposeCase('${k.id}')">Dispose</button>`:''}</td></tr>`}
function setNext(id){const k=caseById(id);const d=prompt('Next date (YYYY-MM-DD)',k.next||todayISO());if(!d)return;const p=prompt('What happens next? (purpose)',k.purpose||'For Hearing');k.next=d;k.purpose=p||k.purpose;logActivity('Set next date '+fmt(d)+' — '+(k.purpose||''),id,k.client);save();render();toast(isHoliday(d)?'⚠ '+fmt(d)+' is '+holidayName(d)+' — check this date':'Diary updated')}
function disposeCase(id){const k=caseById(id);if(confirm('Mark '+caseLabel(k)+' disposed?')){k.status='Disposed';logActivity('Marked case disposed',id,k.client);save();render();toast('Case disposed')}}
const VIEWS={
command(){const t=todayISO();
 const ks=DB.cases.filter(k=>matchQ(caseLabel(k)+' '+k.petitioner+' '+k.respondent+' '+clientName(k.client)+' '+(k.handler||'')+' '+(k.locker||'')+' '+(k.nextAction||'')));
 const due=DB.cases.reduce((s,k)=>s+caseDue(k),0);
 return `<div class="grid">
 <div class="card kpi"><b>${DB.clients.length}</b><span>Clients</span></div>
 <div class="card kpi"><b>${DB.cases.filter(k=>k.status==='Running').length}</b><span>Running cases</span></div>
 <div class="card kpi"><b>${DB.cases.filter(k=>k.status==='Running'&&k.next===t).length}</b><span>Hearings today</span></div>
 <div class="card kpi"><b>${money(due)}</b><span>Payment due</span></div>
 <div class="card kpi"><b>${alerts().length}</b><span>Alerts needing action</span></div></div>
 <div class="row"><h2 style="margin:0">Everything, one view</h2><span class="mut">Click any row for full case detail. Search above filters client, case, counsel, locker…</span><span class="sp"></span>
 <button class="btn ghost small" onclick="page='reminders';render()">🔔 Reminders queue</button>
 <button class="btn ghost small" onclick="page='activity';render()">☰ Activity log</button></div>
 <div style="overflow:auto;margin-top:14px"><table><tr><th>Client</th><th>Case</th><th>Counsel</th><th>Next hearing</th><th>File folder / locker</th><th>Payment due</th><th>Next action</th><th>Notify</th></tr>
 ${ks.map(k=>`<tr class="clickable" onclick="caseDetail('${k.id}')">
  <td><b>${esc(clientName(k.client))}</b></td>
  <td><b>${esc(caseLabel(k))}</b><div class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)} · ${esc(COURTS[k.court]||'')}</div></td>
  <td>${esc(k.handler||'—')}</td>
  <td>${k.next?fmt(k.next):'<span class="pill warn">Needs a date</span>'}<div class="mut">${esc(k.purpose||'')}</div></td>
  <td>${esc(k.locker||'—')}</td>
  <td><b>${money(caseDue(k))}</b><div class="mut">of ${money(k.feeAgreed)}</div></td>
  <td>${esc(k.nextAction||'—')}</td>
  <td><button class="btn ghost small" onclick="event.stopPropagation();notifyComposer('${k.client}','${k.id}')">Send</button></td></tr>`).join('')||'<tr><td colspan="8"><div class="empty">No matches.</div></td></tr>'}
 </table></div>`},
reminders(){const t=todayISO(),tm=addDays(t,1);
 const hearings=DB.cases.filter(k=>k.status==='Running'&&k.next&&k.next<=addDays(t,2)).sort((a,b)=>a.next.localeCompare(b.next));
 const payments=DB.clients.map(c=>({c,due:DB.cases.filter(k=>k.client===c.id).reduce((s,k)=>s+caseDue(k),0)})).filter(x=>x.due>0).sort((a,b)=>b.due-a.due);
 return `<h2 style="margin-top:0">Hearing reminders due</h2><div class="list">
 ${hearings.map(k=>`<div class="item"><span class="pill ${k.next===t?'bad':k.next===tm?'warn':''}">${k.next===t?'Today':k.next===tm?'Tomorrow':fmt(k.next)}</span>
  <div><b>${esc(caseLabel(k))}</b><div class="mut">${esc(clientName(k.client))} · ${esc(k.purpose||'')} · Counsel ${esc(k.handler||'—')}</div></div><span class="sp"></span>
  <button class="btn small" onclick="notifyComposer('${k.client}','${k.id}','hearing')">Send reminder</button></div>`).join('')||'<div class="empty">No hearings in the next 2 days.</div>'}</div>
 <h2>Payment reminders due</h2><div class="list">
 ${payments.map(({c,due})=>`<div class="item"><div><b>${esc(c.name)}</b><div class="mut">Prefers ${esc(c.pref)} · ${esc(c.phone)}</div></div><span class="sp"></span><b>${money(due)}</b>
  <button class="btn small" onclick="notifyComposer('${c.id}','','payment')">Send reminder</button></div>`).join('')||'<div class="empty">No payments due.</div>'}</div>
 <h2>Outbox — sent notifications</h2><div class="list">
 ${DB.notifications.slice().reverse().map(n=>`<div class="item"><span class="pill">${esc(n.channel)}</span><div><b>${esc(n.to)}</b> <span class="mut">${esc(n.template)} · ${fmt(n.at)}</span><div class="mut">${esc(n.text)}</div></div></div>`).join('')||'<div class="empty">Nothing sent yet.</div>'}</div>`},
activity(){const people=[...new Set(DB.activity.map(a=>a.actor))];
 const list=DB.activity.slice().reverse().filter(a=>(!actPerson||a.actor===actPerson)&&(!actCase||a.case===actCase)&&matchQ(a.action+' '+a.actor));
 return `<div class="row"><h2 style="margin:0">Chamber activity log</h2><span class="mut">If someone is missing, read the log and take charge.</span><span class="sp"></span>
 <select onchange="actPerson=this.value;render()" style="flex:0 1 200px"><option value="">Everyone</option>${people.map(x=>`<option ${actPerson===x?'selected':''}>${esc(x)}</option>`).join('')}</select>
 <select onchange="actCase=this.value;render()" style="flex:0 1 220px"><option value="">All cases</option>${DB.cases.map(k=>`<option value="${k.id}" ${actCase===k.id?'selected':''}>${esc(caseLabel(k))}</option>`).join('')}</select></div>
 <div class="list" style="margin-top:14px">${list.map(a=>`<div class="item"><div><b>${esc(a.actor)}</b> — ${esc(a.action)}<div class="mut">${fmt(a.at)}${a.case?' · '+esc(caseLabel(caseById(a.case))):''}${a.client?' · '+esc(clientName(a.client)):''}</div></div>
 ${a.case?`<span class="sp"></span><button class="btn ghost small" onclick="caseDetail('${a.case}')">Open case</button><button class="btn small" onclick="takeCharge('${a.case}')">Take charge</button>`:''}</div>`).join('')||'<div class="empty">No activity matches.</div>'}</div>`},

today(){const t=todayISO(),tm=addDays(t,1);
 const listed=DB.cases.filter(k=>k.status==='Running'&&k.next===t);
 const tomorrow=DB.cases.filter(k=>k.status==='Running'&&k.next===tm);
 const exp=DB.orders.filter(o=>o.expires<=addDays(t,3));
 const due=DB.tasks.filter(x=>x.status!=='Done'&&x.due<=t);
 const needs=DB.cases.filter(k=>k.status==='Running'&&!k.next);
 const feeDue=DB.cases.reduce((s,k)=>s+caseDue(k),0);
 return `<div class="grid">
 <div class="card kpi"><b>${listed.length}</b><span>Listed / diary today</span></div>
 <div class="card kpi"><b>${exp.length}</b><span>Orders running out (3 days)</span></div>
 <div class="card kpi"><b>${due.length}</b><span>Work due / overdue</span></div>
 <div class="card kpi"><b>${needs.length}</b><span>Cases need a date</span></div>
 <div class="card kpi"><b>${money(feeDue)}</b><span>Fees due (owner-private)</span></div></div>
 <h2>Today — ${fmt(t)}</h2><div class="list">${listed.length?listed.map(k=>`<div class="item"><b>${esc(caseLabel(k))}</b><span>${esc(k.petitioner)} vs ${esc(k.respondent)}</span><span class="pill">${esc(k.purpose)}</span><span class="mut">${esc(k.bench)}</span></div>`).join(''):'<div class="empty">Nothing listed today.</div>'}</div>
 <h2>Tomorrow</h2><div class="list">${tomorrow.length?tomorrow.map(k=>`<div class="item"><b>${esc(caseLabel(k))}</b><span>${esc(k.petitioner)} vs ${esc(k.respondent)}</span><span class="pill">${esc(k.purpose)}</span><span class="mut">Pull file tonight</span></div>`).join(''):'<div class="empty">Nothing tomorrow yet.</div>'}</div>
 <h2>Needs you</h2><div class="list">
 ${exp.map(o=>`<div class="item"><span class="pill bad">Order expires ${fmt(o.expires)}</span><b>${esc(o.type)}</b><span>${esc(caseLabel(caseById(o.case)))}</span><span class="mut">${esc(o.note)}</span></div>`).join('')}
 ${due.map(x=>`<div class="item"><span class="pill ${x.due<t?'bad':'warn'}">${x.due<t?'Overdue':'Due today'}</span><b>${esc(x.title)}</b><span class="mut">${esc(x.assignee)} · ${esc(x.status)}</span></div>`).join('')}
 ${needs.map(k=>`<div class="item"><span class="pill warn">Needs a date</span><b>${esc(caseLabel(k))}</b><button class="btn ghost small" onclick="setNext('${k.id}')">Set date</button></div>`).join('')}
 ${(!exp.length&&!due.length&&!needs.length)?'<div class="empty">All clear.</div>':''}</div>`},
diary(){const t=todayISO();const days=[...Array(7)].map((_,i)=>addDays(t,i));
 const needs=DB.cases.filter(k=>k.status==='Running'&&!k.next);
 return `<div class="row"><h2 style="margin:0">Next 7 days</h2><span class="sp"></span><span class="mut">Supreme Court listings sync in Phase 2 — manual diary works now.</span></div>
 ${days.map(d=>{const ks=DB.cases.filter(k=>k.status==='Running'&&k.next===d);const os=DB.orders.filter(o=>o.expires===d);
  return `<h2>${fmt(d)}${d===t?' · Today':''}${isHoliday(d)?' <span class="pill warn">'+esc(holidayName(d))+'</span>':''}</h2><div class="list">${ks.map(k=>`<div class="item"><b>${esc(caseLabel(k))}</b><span>${esc(k.petitioner)} vs ${esc(k.respondent)}</span><span class="pill">${esc(k.purpose)}</span><span class="mut">${esc(COURTS[k.court])} · ${esc(k.bench)}</span></div>`).join('')}${os.map(o=>`<div class="item"><span class="pill bad">Order runs out</span><b>${esc(o.type)}</b><span>${esc(caseLabel(caseById(o.case)))}</span></div>`).join('')}${(!ks.length&&!os.length)?'<div class="empty">No dates.</div>':''}</div>`}).join('')}
 <div class="card" style="margin-top:20px"><h3>Court holidays</h3><p class="mut">Friday–Saturday weekend is automatic. Add vacation / public holidays — diary warns if a next date falls on a holiday.</p>
 <div class="row"><input type="date" id="hol-date" style="flex:0 1 180px"><input id="hol-name" placeholder="Holiday name (e.g. Court vacation)" style="flex:1"><button class="btn small" onclick="addHoliday()">Add holiday</button></div>
 <div class="list" style="margin-top:12px">${DB.holidays.map((x,i)=>({x,i})).sort((a,b)=>a.x.date.localeCompare(b.x.date)).map(({x,i})=>`<div class="item"><b>${fmt(x.date)}</b><span>${esc(x.name)}</span><span class="sp"></span><button class="btn ghost small" onclick="DB.holidays.splice(${i},1);save();render()">Remove</button></div>`).join('')||'<div class="empty">No extra holidays added.</div>'}</div></div></div>
 <h2>Needs a date (${needs.length})</h2><div class="list">${needs.map(k=>`<div class="item"><b>${esc(caseLabel(k))}</b><span>${esc(k.petitioner)} vs ${esc(k.respondent)}</span><span class="sp"></span><button class="btn small" onclick="setNext('${k.id}')">Set date</button></div>`).join('')||'<div class="empty">Every running case has a date. </div>'}</div>`},
cases(){let ks=DB.cases.filter(k=>(courtTab==='all'||k.court===courtTab)&&(statusTab==='All'||k.status===statusTab)&&matchQ(caseLabel(k)+' '+k.petitioner+' '+k.respondent+' '+clientName(k.client)+' '+(k.oppAdv||'')));
 return `<div class="tabs">${['all',...Object.keys(COURTS)].map(c=>`<button class="${courtTab===c?'on':''}" onclick="courtTab='${c}';render()">${c==='all'?'All':COURTS[c]} (${DB.cases.filter(k=>c==='all'||k.court===c).length})</button>`).join('')}
 <span class="sp"></span>${['Running','Disposed','All'].map(s=>`<button class="${statusTab===s?'on':''}" onclick="statusTab='${s}';render()">${s}</button>`).join('')}
 <button class="btn ghost small" onclick="importCsv()">⇪ Import register (CSV)</button><button class="btn ghost small" onclick="sampleCsv()">Sample CSV</button><button class="btn small" onclick="openForm('case')">+ Add case</button></div>
 ${ks.length?`<table><tr><th>Case</th><th>Court / Bench</th><th>Client</th><th>Next date</th><th>Status</th><th></th></tr>${ks.map(caseRow).join('')}</table>`:'<div class="empty">No cases here. Add your first case or import the register.</div>'}`},
matters(){return `<div class="row"><h2 style="margin:0">Matters — before filing</h2><span class="sp"></span><button class="btn small" onclick="openForm('matter')">+ New matter</button></div>
 <div class="list" style="margin-top:14px">${DB.matters.filter(m=>matchQ(m.title+' '+m.opposite)).map(m=>`<div class="item"><div><b>${esc(m.title)}</b><div class="mut">${esc(m.nature)} · Opposite: ${esc(m.opposite)} · Client: ${esc(clientName(m.client))} · Opened ${fmt(m.opened)}</div></div><span class="sp"></span><span class="pill ${m.status==='Filed'?'ok':m.status==='Waiting'?'warn':''}">${esc(m.status)}</span>${m.status!=='Filed'?`<button class="btn small" onclick="fileMatter('${m.id}')">File as case</button>`:''}</div>`).join('')||'<div class="empty">No matters.</div>'}</div>
 <div class="card" style="margin-top:16px"><h3>Conflict check</h3><p class="mut">Search a name across clients, parties and opposite parties before accepting a brief.</p>
 <div class="row"><input id="confq" placeholder="Name to check…" style="flex:1"><button class="btn" onclick="conflict()">Check</button></div><div id="confout" style="margin-top:12px"></div></div>`},
work(){const t=todayISO();const groups=[['For your review',x=>x.status==='For review'],['Overdue',x=>x.status==='Open'&&x.due<t],['Due today',x=>x.status==='Open'&&x.due===t],['Coming up',x=>x.status==='Open'&&x.due>t],['Done',x=>x.status==='Done']];
 return `<div class="row"><h2 style="margin:0">Desk</h2><span class="sp"></span><button class="btn small" onclick="openForm('task')">+ Assign task</button><button class="btn ghost small" onclick="openForm('order')">+ Order</button></div>
 ${groups.map(([g,f])=>{const xs=DB.tasks.filter(f);return xs.length?`<h2>${g}</h2><div class="list">${xs.map(x=>`<div class="item"><div><b>${esc(x.title)}</b><div class="mut">${esc(x.assignee)} · Due ${fmt(x.due)}${x.case?' · '+esc(caseLabel(caseById(x.case))):''}</div></div><span class="sp"></span><span class="pill ${x.status==='For review'?'warn':x.status==='Done'?'ok':'grey'}">${esc(x.status)}</span>${x.status==='Open'?`<button class="btn ghost small" onclick="taskStatus('${x.id}','For review')">Send for review</button>`:''}${x.status==='For review'?`<button class="btn small" onclick="taskStatus('${x.id}','Done')">Approve</button><button class="btn ghost small" onclick="taskStatus('${x.id}','Open')">Send back</button>`:''}</div>`).join('')}</div>`:''}).join('')}
 <h2>Orders running out</h2><div class="list">${DB.orders.slice().sort((a,b)=>a.expires.localeCompare(b.expires)).map(o=>`<div class="item"><span class="pill ${o.expires<=addDays(t,3)?'bad':'warn'}">Expires ${fmt(o.expires)}</span><b>${esc(o.type)}</b><span>${esc(caseLabel(caseById(o.case)))}</span><span class="mut">Granted ${fmt(o.granted)} · ${esc(o.note)}</span></div>`).join('')||'<div class="empty">No orders tracked.</div>'}</div>`},
clients(){return `<div class="row"><h2 style="margin:0">Clients</h2><span class="sp"></span><button class="btn small" onclick="openForm('client')">+ Add client</button></div>
 <table style="margin-top:14px"><tr><th>Client</th><th>Type</th><th>Contact</th><th>Cases</th><th>Fee due</th><th>Prefers</th></tr>
 ${DB.clients.filter(c=>c.active!==false&&matchQ(c.name+' '+c.phone+' '+c.email)).map(c=>{const ks=DB.cases.filter(k=>k.client===c.id);const due=ks.reduce((s,k)=>s+caseDue(k),0);
 return `<tr class="clickable" onclick="clientDetail('${c.id}')"><td><b>${esc(c.name)}</b><div class="mut">Referred by ${esc(c.referred||'—')}</div></td><td>${esc(c.type)}</td><td>${esc(c.phone)}<div class="mut">${esc(c.email)}</div></td><td>${ks.length}</td><td><b>${money(due)}</b></td><td><span class="pill">${esc(c.pref)}</span></td></tr>`}).join('')}</table>
 <p class="mut">Client pages: revocable link per client showing their cases, next dates and fee due — Phase 2 with portal tokens in the API.</p>`},
chamber(){const t=todayISO(),tm=addDays(t,1);const pull=DB.files.filter(f=>{const k=caseById(f.case);return k&&k.next===tm});
 return `<div class="grid">${DB.team.map(m=>{const xs=DB.tasks.filter(x=>x.assignee===m.name);return `<div class="card"><h3>${esc(m.name)}</h3><div class="mut">${esc(m.role)}</div><p>${xs.filter(x=>x.status==='Done').length} done · ${xs.filter(x=>x.status!=='Done').length} open · ${xs.filter(x=>x.status==='For review').length} for review</p></div>`}).join('')}</div>
 <h2>Paper files — pull list for tomorrow (${fmt(tm)})</h2><div class="list">${pull.map(f=>`<div class="item"><b>${esc(f.no)}</b><span>${esc(caseLabel(caseById(f.case)))}</span><span class="mut">${esc(f.place)} · ${esc(f.status)}</span></div>`).join('')||'<div class="empty">No files to pull for tomorrow.</div>'}</div>
 <h2>All paper files</h2><div class="list">${DB.files.map(f=>`<div class="item"><b>${esc(f.no)}</b><span>${esc(caseLabel(caseById(f.case)))}</span><span class="mut">${esc(f.place)}</span><span class="sp"></span><span class="pill ${f.status==='In place'?'ok':'warn'}">${esc(f.status)}</span></div>`).join('')}</div>
 <h2>Documents</h2><div class="row" style="margin-bottom:10px"><span class="sp"></span><button class="btn small" onclick="openForm('doc')">+ Add document</button></div>
 <div class="list">${DB.docs.map(d=>`<div class="item"><div><b>${esc(d.title)}</b><div class="mut">${esc(d.type)} · ${esc(caseLabel(caseById(d.case)))} · ${esc(d.place||d.link||'')} · ${fmt(d.date)}</div></div><span class="sp"></span>${d.priv?'<span class="pill grey">Only me</span>':''}</div>`).join('')}</div>`},
reports(){const byCourt=Object.keys(COURTS).map(c=>[COURTS[c],DB.cases.filter(k=>k.court===c&&k.status==='Running').length]);
 const due=DB.clients.map(c=>[c.name,DB.cases.filter(k=>k.client===c.id).reduce((s,k)=>s+caseDue(k),0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
 return `<div class="grid"><div class="card kpi"><b>${DB.cases.filter(k=>k.status==='Running').length}</b><span>Running cases</span></div>
 <div class="card kpi"><b>${DB.cases.filter(k=>k.status==='Disposed').length}</b><span>Disposed</span></div>
 <div class="card kpi"><b>${DB.matters.filter(m=>m.status!=='Filed').length}</b><span>Open matters</span></div>
 <div class="card kpi"><b>${money(due.reduce((s,x)=>s+x[1],0))}</b><span>Total fees due</span></div></div>
 <h2>Running cases by court</h2><div class="list">${byCourt.map(([c,n])=>`<div class="item"><b>${c}</b><span class="sp"></span><span class="pill">${n}</span></div>`).join('')}</div>
 <h2>Fees due by client</h2><div class="list">${due.map(([n,v])=>`<div class="item"><b>${esc(n)}</b><span class="sp"></span><b>${money(v)}</b></div>`).join('')||'<div class="empty">No fees due.</div>'}</div>`}
};
function taskStatus(id,s){DB.tasks.find(x=>x.id===id).status=s;save();render();toast('Task '+s)}
function fileMatter(id){const m=DB.matters.find(x=>x.id===id);m.status='Filed';
 DB.cases.unshift({id:'k'+Date.now(),court:'judge_court',type:'Case',no:'—',year:new Date().getFullYear(),petitioner:clientName(m.client),respondent:m.opposite,side:'Plaintiff',client:m.client,instructed:'',section:'',district:'',bench:'',filed:todayISO(),next:'',purpose:'',status:'Running',feeAgreed:0,feeReceived:0,tell:true,own:true,oppAdv:''});
 save();page='cases';render();toast('Matter filed — complete the case details and set a date')}
function conflict(){const q=$('#confq').value.trim().toLowerCase();const out=$('#confout');if(!q){out.innerHTML='';return}
 const hits=[];
 DB.clients.forEach(c=>{if(c.name.toLowerCase().includes(q))hits.push(['Client',c.name,'Existing client — check side before accepting'])});
 DB.cases.forEach(k=>{if((k.petitioner+' '+k.respondent).toLowerCase().includes(q))hits.push(['Case party',caseLabel(k)+' — '+k.petitioner+' vs '+k.respondent,'Appears in a running/disposed case'])});
 DB.matters.forEach(m=>{if(m.opposite.toLowerCase().includes(q))hits.push(['Opposite party',m.title,'Opposite party in an open matter — HIGH RISK'])});
 out.innerHTML=hits.length?`<div class="list">${hits.map(h=>`<div class="item"><span class="pill ${h[0]==='Opposite party'?'bad':'warn'}">${h[0]}</span><div><b>${esc(h[1])}</b><div class="mut">${esc(h[2])}</div></div></div>`).join('')}</div>`:'<div class="empty">No matches found. Still confirm verbally before accepting the brief.</div>'}
const PAGE_SUB={command:'Every client, case, counsel, locker, due and next action',today:'Listed today, tomorrow brief and orders running out',diary:'Day, week and month court diary',courtlists:'Supreme Court cause lists and confirm queue',cases:'Case register across all court systems',matters:'Pre-filing matters and conflict check',work:'Chamber tasks, review and assignment',clients:'Client files, history and balances',files:'Physical file register, lockers and pull list',chamber:'Team, supervision and chamber settings',reminders:'Hearing and payment reminders to send',activity:'Who did what — take charge from the log',reports:'Registers, aging, workload and exports'};
function render(){nav();const pg=PAGES.find(p=>p[0]===page);$('#title').textContent=pg[2];
 const grp=(NAV_GROUPS.find(g=>g[2].includes(page))||[])[1];const sub=$('#pagesub');
 if(sub)sub.innerHTML=(grp?'<b>'+esc(grp)+'</b> › ':'')+esc(PAGE_SUB[page]||'');
 $('#view').innerHTML=VIEWS[page]();updateBell()}
const F=(n,l,inner,full)=>`<label class="${full?'full':''}">${l}${inner}</label>`;
const inp=(n,ph='',type='text',req='')=>`<input name="${n}" type="${type}" placeholder="${ph}" ${req}>`;
const sel=(n,opts)=>`<select name="${n}">${opts.map(o=>Array.isArray(o)?`<option value="${o[0]}">${o[1]}</option>`:`<option>${o}</option>`).join('')}</select>`;
const clientSel=()=>sel('client',DB.clients.map(c=>[c.id,c.name]));
const caseSel=()=>sel('case',DB.cases.filter(k=>k.status==='Running').map(k=>[k.id,caseLabel(k)]));
const FORMS={
case:{title:'Add case',fields:()=>F('court','Court',sel('court',Object.entries(COURTS)))+F('type','Case type',inp('type','Writ Petition / Money Suit…','text','required'))+F('no','Case no.',inp('no','','text','required'))+F('year','Year',inp('year',new Date().getFullYear(),'number'))+F('petitioner','Petitioner / Plaintiff',inp('petitioner','','text','required'))+F('respondent','Respondent / Defendant',inp('respondent','','text','required'))+F('side','I appear for',inp('side','Petitioner'))+F('client','Client',clientSel())+F('bench','Court / Bench',inp('bench'))+F('district','District',inp('district'))+F('section','Section / law',inp('section'))+F('instructed','Instructed by',inp('instructed'))+F('next','Next date',inp('next','','date'))+F('purpose','What happens next',inp('purpose','For Hearing'))+F('feeAgreed','Fee agreed (৳)',inp('feeAgreed','0','number'))+F('feeReceived','Fee received (৳)',inp('feeReceived','0','number')),
 save:d=>DB.cases.unshift({id:'k'+Date.now(),status:'Running',filed:todayISO(),tell:true,own:true,oppAdv:'',...d,year:+d.year||new Date().getFullYear(),feeAgreed:+d.feeAgreed||0,feeReceived:+d.feeReceived||0}),go:'cases'},
client:{title:'Add client',fields:()=>F('name','Full name',inp('name','','text','required'),1)+F('type','Type',sel('type',['Individual','Company','Other']))+F('pref','Prefers',sel('pref',['WhatsApp','Phone call','Email']))+F('phone','Phone',inp('phone'))+F('email','Email',inp('email','','email'))+F('referred','Referred by',inp('referred'),1),
 save:d=>DB.clients.unshift({id:'c'+Date.now(),notes:'',...d}),go:'clients'},
matter:{title:'New matter',fields:()=>F('title','Matter title',inp('title','','text','required'),1)+F('client','Client',clientSel())+F('opposite','Opposite party',inp('opposite'))+F('nature','Nature of the matter',inp('nature'),1),
 save:d=>DB.matters.unshift({id:'m'+Date.now(),status:'In progress',opened:todayISO(),...d}),go:'matters'},
task:{title:'Assign task',fields:()=>F('title','Task',inp('title','','text','required'),1)+F('assignee','Assign to',sel('assignee',DB.team.map(m=>m.name)))+F('due','Due',inp('due','','date'))+F('case','Case (optional)',sel('case',[['','—'],...DB.cases.map(k=>[k.id,caseLabel(k)])]),1),
 save:d=>DB.tasks.unshift({id:'t'+Date.now(),status:'Open',due:d.due||todayISO(),...d}),go:'work'},
order:{title:'Track order',fields:()=>F('case','Case',caseSel(),1)+F('type','Order type',sel('type',['Stay','Bail','Injunction','Status quo','Other']))+F('granted','Granted',inp('granted','','date'))+F('expires','Runs out',inp('expires','','date'))+F('note','Note',inp('note'),1),
 save:d=>DB.orders.unshift({id:'o'+Date.now(),granted:d.granted||todayISO(),expires:d.expires||addDays(todayISO(),14),...d}),go:'work'},
doc:{title:'Add document',fields:()=>F('title','Title',inp('title','','text','required'),1)+F('type','Type',sel('type',['Petition','Affidavit','Order','Judgment','Vakalatnama','Deed','Agreement','Notice','Other']))+F('case','Case',caseSel())+F('place','Where it is / link',inp('place','Shelf, file room, or Drive link'),1),
 save:d=>DB.docs.unshift({id:'d'+Date.now(),client:'',link:'',date:todayISO(),priv:false,...d}),go:'chamber'}
};
function openForm(kind){const f=FORMS[kind];$('#form').innerHTML=`<h2>${f.title}</h2>${f.fields()}<div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg').close()">Cancel</button><button class="btn">Save</button></div>`;
 $('#form').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));f.save(d);save();$('#dlg').close();page=f.go;render();toast(f.title+' saved')};
 $('#dlg').showModal()}
async function connectApi(){
 const ws=prompt('Workspace ID (tenant UUID)');if(!ws)return;
 const tok=prompt('Access token (kept in this tab only, never saved)');if(!tok)return;
 const H={Authorization:'Bearer '+tok,'X-Workspace':ws};
 const get=async p=>{const r=await fetch('/v1/legal/'+p,{headers:H});if(!r.ok)throw new Error(p+' '+r.status);return r.json()};
 try{
  const [clients,cases,matters,orders]=await Promise.all([get('clients?limit=100'),get('cases?limit=100'),get('matters?limit=100'),get('orders?limit=100')]);
  const rows=x=>Array.isArray(x)?x:(x.rows||x.items||[]);
  DB.clients=rows(clients).map(c=>({id:c.id,name:c.legal_name||c.name,type:c.client_type||'Individual',phone:c.phone||'',email:c.email||'',referred:c.referred_by||'',pref:c.contact_pref||'WhatsApp',notes:c.notes||''}));
  DB.cases=rows(cases).map(k=>({id:k.id,court:k.court_system,type:k.case_type,no:k.case_no,year:k.case_year,petitioner:k.party_a,respondent:k.party_b,side:k.appear_for,client:k.party_id,instructed:k.instructing_advocate||'',section:k.section_law||'',district:k.district||'',bench:k.court_name||'',filed:k.filing_date,next:k.next_date,purpose:k.next_purpose||'',status:k.status==='disposed'?'Disposed':'Running',feeAgreed:+k.fee_agreed||0,feeReceived:+k.fee_received||0,tell:k.tell_client,own:k.is_own_case,oppAdv:k.opposite_advocate||''}));
  DB.matters=rows(matters).map(m=>({id:m.id,title:m.title,client:m.party_id,opposite:m.opposite_party||'',nature:m.nature||'',status:{new:'New',in_progress:'In progress',waiting:'Waiting',filed:'Filed',closed:'Closed'}[m.status]||m.status,opened:m.opened_on}));
  DB.orders=rows(orders).map(o=>({id:o.id,case:o.case_id,type:o.order_type,granted:o.granted_on,expires:o.expires_on,note:o.note||''}));
  save();render();toast('Connected — live workspace loaded');
 }catch(e){toast('API connect failed: '+e.message+' (local workspace unchanged)')}
}
/* ===== Premium upgrade: theme, alerts, detail, import, holidays, search ===== */
function applyTheme(){const t=localStorage.getItem('mindlegal-theme')||'light';document.documentElement.dataset.theme=t;const b=$('#themebtn');if(b)b.textContent=t==='dark'?'☀️':'🌙'}
function toggleTheme(){const cur=document.documentElement.dataset.theme==='dark'?'light':'dark';localStorage.setItem('mindlegal-theme',cur);applyTheme();toast(cur==='dark'?'Dark mode on':'Light mode on')}
function isWeekend(iso){const d=new Date(iso+'T00:00').getDay();return d===5||d===6}
function holidayName(iso){const x=DB.holidays.find(h=>h.date===iso);if(x)return x.name;if(isWeekend(iso))return 'Weekend (Fri–Sat)';return ''}
function isHoliday(iso){return !!holidayName(iso)}
function addHoliday(){const d=$('#hol-date').value,n=$('#hol-name').value.trim();if(!d){toast('Pick a date first');return}
 DB.holidays.push({date:d,name:n||'Court holiday'});save();render();toast('Holiday added')}
function alerts(){const t=todayISO(),tm=addDays(t,1),out=[];
 DB.orders.filter(o=>o.expires<=addDays(t,3)).forEach(o=>out.push({icon:'⏳',kind:'Order expiring',text:o.type+' — '+caseLabel(caseById(o.case))+' expires '+fmt(o.expires),go:()=>caseDetail(o.case)}));
 DB.tasks.filter(x=>x.status==='Open'&&x.due<t).forEach(x=>out.push({icon:'🔴',kind:'Overdue task',text:x.title+' ('+x.assignee+')',go:()=>x.case?caseDetail(x.case):taskDetail(x.id)}));
 DB.tasks.filter(x=>x.status==='For review').forEach(x=>out.push({icon:'👀',kind:'For review',text:x.title,go:()=>x.case?caseDetail(x.case):taskDetail(x.id)}));
 DB.cases.filter(k=>k.status==='Running'&&!k.next).forEach(k=>out.push({icon:'📅',kind:'Needs a date',text:caseLabel(k)+' — '+k.petitioner+' vs '+k.respondent,go:()=>caseDetail(k.id)}));
 DB.cases.filter(k=>k.status==='Running'&&k.next===tm).forEach(k=>out.push({icon:'⚖️',kind:'Listed tomorrow',text:caseLabel(k)+' · '+(k.purpose||'')+' · pull the file tonight',go:()=>caseDetail(k.id)}));
 DB.cases.filter(k=>k.status==='Running'&&k.next&&isHoliday(k.next)).forEach(k=>out.push({icon:'🏖️',kind:'Date on holiday',text:caseLabel(k)+' next date '+fmt(k.next)+' is '+holidayName(k.next),go:()=>caseDetail(k.id)}));
 return out}
function updateBell(){const b=$('#bellbadge');if(!b)return;const n=alerts().length;b.textContent=n;b.style.display=n?'flex':'none'}
function alertCenter(){const list=alerts();
 $('#dlg2body').innerHTML=`<div class="row"><h2 style="margin:0">🔔 Alerts (${list.length})</h2><span class="sp"></span><button class="btn ghost small" onclick="document.querySelector('#dlg2').close()">Close</button></div>
 <div class="list" style="margin-top:14px">${list.length?list.map((a,i)=>`<div class="item clickable" onclick="document.querySelector('#dlg2').close();alerts()[${i}].go()"><span>${a.icon}</span><div><b>${esc(a.kind)}</b><div class="mut">${esc(a.text)}</div></div></div>`).join(''):'<div class="empty">All clear. Nothing needs you.</div>'}</div>`;
 $('#dlg2').showModal()}
function shortcutsHelp(){
 $('#dlg2body').innerHTML=`<div class="row"><h2 style="margin:0">Keyboard shortcuts</h2><span class="sp"></span><button class="btn ghost small" onclick="document.querySelector('#dlg2').close()">Close</button></div>
 <dl class="kv"><dt><kbd>/</kbd></dt><dd>Search</dd><dt><kbd>n</kbd></dt><dd>New case</dd><dt><kbd>?</kbd></dt><dd>This help</dd>
 <dt><kbd>g</kbd> then <kbd>o</kbd></dt><dd>One View</dd><dt><kbd>g</kbd> then <kbd>t</kbd></dt><dd>Today</dd><dt><kbd>g</kbd> then <kbd>d</kbd></dt><dd>Diary</dd><dt><kbd>g</kbd> then <kbd>c</kbd></dt><dd>Cases</dd>
 <dt><kbd>g</kbd> then <kbd>m</kbd></dt><dd>Matters</dd><dt><kbd>g</kbd> then <kbd>w</kbd></dt><dd>Work</dd><dt><kbd>g</kbd> then <kbd>l</kbd></dt><dd>Clients</dd>
 <dt><kbd>g</kbd> then <kbd>h</kbd></dt><dd>Chamber</dd><dt><kbd>g</kbd> then <kbd>r</kbd></dt><dd>Reports</dd><dt><kbd>Esc</kbd></dt><dd>Close drawer / search</dd></dl>`;
 $('#dlg2').showModal()}
function closeDrawer(){const w=$('#drawerwrap');if(w)w.style.display='none'}
function openDrawer(html){$('#drawer').innerHTML=html;$('#drawerwrap').style.display='block'}
function caseDetail(id){const k=caseById(id);if(!k)return;
 const orders=DB.orders.filter(o=>o.case===id),docs=DB.docs.filter(d=>d.case===id),tasks=DB.tasks.filter(x=>x.case===id),files=DB.files.filter(f=>f.case===id);
 const pct=k.feeAgreed?Math.min(100,Math.round(k.feeReceived/k.feeAgreed*100)):0;
 const labels=PARTIES[k.court]||['Party A','Party B'];
 openDrawer(`<div class="row"><span class="pill ${k.status==='Running'?'ok':'grey'}">${esc(k.status)}</span><span class="pill">${esc(COURTS[k.court]||k.court)}</span><span class="sp"></span><button class="btn ghost small" onclick="closeDrawer()">✕ Close</button></div>
 <h2>${esc(caseLabel(k))}</h2><div class="mut">${esc(labels[0])}: <b>${esc(k.petitioner)}</b> vs ${esc(labels[1])}: <b>${esc(k.respondent)}</b></div>
 <dl class="kv">
 <dt>Client</dt><dd>${esc(clientName(k.client))} · we appear for ${esc(k.side||'—')}</dd>
 <dt>Court / Bench</dt><dd>${esc(k.bench||'—')}${k.district?' · '+esc(k.district):''}</dd>
 <dt>Section / law</dt><dd>${esc(k.section||'—')}</dd>
 <dt>Filed</dt><dd>${fmt(k.filed)}</dd>
 <dt>Next date</dt><dd>${k.next?fmt(k.next)+(isHoliday(k.next)?' <span class="pill warn">⚠ '+esc(holidayName(k.next))+'</span>':''):'<span class="pill warn">Needs a date</span>'} ${esc(k.purpose||'')}</dd>
 <dt>Opposite advocate</dt><dd>${esc(k.oppAdv||'—')}</dd>
 <dt>Instructed by</dt><dd>${esc(k.instructed||'—')}</dd>
 <dt>Counsel</dt><dd><b>${esc(k.handler||'—')}</b></dd>
 <dt>File folder / locker</dt><dd>${esc(k.locker||'—')} <button class="btn ghost small" onclick="editLocker('${k.id}')">Move</button></dd>
 <dt>Tell client</dt><dd>${k.tell?'Yes — client gets updates':'No'}</dd></dl>
 <div class="card" style="box-shadow:none"><h3>Next course of action</h3><p style="margin:4px 0 10px">${esc(k.nextAction||'—')}</p>
 <button class="btn ghost small" onclick="editNextAction('${k.id}')">Edit next action</button>
 <button class="btn small" onclick="takeCharge('${k.id}')">✋ Take charge</button>
 <button class="btn ghost small" onclick="notifyComposer('${k.client}','${k.id}')">🔔 Notify client</button></div>
 <h3 style="margin-top:16px">Document checklist</h3><div class="list">
 ${(k.checklist||[]).map((d,i)=>`<label class="item clickable" style="flex-direction:row"><input type="checkbox" style="width:auto" ${d.done?'checked':''} onchange="toggleCheck('${k.id}',${i})"><span style="${d.done?'':'font-weight:650'}">${esc(d.name)}</span><span class="sp"></span><span class="pill ${d.done?'ok':'bad'}">${d.done?'In file':'Missing'}</span></label>`).join('')}
 </div><button class="btn ghost small" style="margin-top:10px" onclick="addCheck('${k.id}')">+ Add document</button>
 ${billingSection(k)}
 ${orders.length?`<h3>Orders</h3><div class="list">${orders.map(o=>`<div class="item"><span class="pill ${o.expires<=addDays(todayISO(),3)?'bad':'warn'}">Expires ${fmt(o.expires)}</span><b>${esc(o.type)}</b><span class="mut">${esc(o.note||'')}</span></div>`).join('')}</div>`:''}
 ${tasks.length?`<h3>Tasks</h3><div class="list">${tasks.map(x=>`<div class="item"><div><b>${esc(x.title)}</b><div class="mut">${esc(x.assignee)} · Due ${fmt(x.due)}</div></div><span class="sp"></span><span class="pill grey">${esc(x.status)}</span></div>`).join('')}</div>`:''}
 ${docs.length?`<h3>Documents</h3><div class="list">${docs.map(d=>`<div class="item"><div><b>${esc(d.title)}</b><div class="mut">${esc(d.type)} · ${esc(d.place||d.link||'')}</div></div>${d.priv?'<span class="pill grey">Only me</span>':''}</div>`).join('')}</div>`:''}
 ${files.length?`<h3>Paper file</h3><div class="list">${files.map(f=>`<div class="item"><b>${esc(f.no)}</b><span class="mut">${esc(f.place)} · ${esc(f.status)}</span></div>`).join('')}</div>`:''}
 <h3 style="margin-top:18px">Activity log</h3><div class="list">
 ${DB.activity.filter(a=>a.case===id).slice().reverse().map(a=>`<div class="item"><div><b>${esc(a.actor)}</b> — ${esc(a.action)}<div class="mut">${fmt(a.at)}</div></div></div>`).join('')||'<div class="empty">No activity yet.</div>'}</div>
 <div class="row" style="margin-top:18px"><button class="btn small" onclick="setNext('${k.id}');caseDetail('${k.id}')">Set next date</button>
 ${k.status==='Running'?`<button class="btn ghost small" onclick="disposeCase('${k.id}');closeDrawer()">Dispose case</button>`:''}
 <button class="btn ghost small" onclick="closeDrawer();page='clients';render();clientDetail('${k.client}')">View client</button></div>`)}
function clientDetail(id){const c=DB.clients.find(x=>x.id===id);if(!c)return;
 const ks=DB.cases.filter(k=>k.client===id),ms=DB.matters.filter(m=>m.client===id);
 const due=ks.reduce((s,k)=>s+caseDue(k),0);
 openDrawer(`<div class="row"><span class="pill">${esc(c.type)}</span><span class="pill grey">Prefers ${esc(c.pref)}</span><span class="sp"></span><button class="btn ghost small" onclick="closeDrawer()">✕ Close</button></div>
 <h2>${esc(c.name)}</h2>
 <dl class="kv"><dt>Phone</dt><dd>${esc(c.phone||'—')}</dd><dt>Email</dt><dd>${esc(c.email||'—')}</dd>
 <dt>Referred by</dt><dd>${esc(c.referred||'—')}</dd><dt>Fee due</dt><dd><b>${money(due)}</b></dd></dl>
 <div class="row"><button class="btn small" onclick="notifyComposer('${c.id}','','hearing')">🔔 Hearing reminder</button>
 <button class="btn ghost small" onclick="notifyComposer('${c.id}','','payment')">Payment reminder</button>
 <button class="btn ghost small" onclick="notifyComposer('${c.id}','','document')">Document needed</button></div>
 <h3>Cases (${ks.length})</h3><div class="list">${ks.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><div><b>${esc(caseLabel(k))}</b><div class="mut">Counsel ${esc(k.handler||'—')} · Hearing ${k.next?fmt(k.next):'—'} ${esc(k.purpose||'')} · ${esc(k.locker||'')} · Due ${money(caseDue(k))} · Docs ${(k.checklist||[]).filter(d=>d.done).length}/${(k.checklist||[]).length}</div></div><span class="sp"></span><span class="pill ${k.status==='Running'?'ok':'grey'}">${esc(k.status)}</span></div>`).join('')||'<div class="empty">No cases yet.</div>'}</div>
 ${ms.length?`<h3>Matters (${ms.length})</h3><div class="list">${ms.map(m=>`<div class="item"><div><b>${esc(m.title)}</b><div class="mut">${esc(m.nature)} · Opposite: ${esc(m.opposite)}</div></div><span class="sp"></span><span class="pill">${esc(m.status)}</span></div>`).join('')}</div>`:''}`)}
function searchDrop(){const q=$('#q').value.trim().toLowerCase(),box=$('#sdrop');if(!q){box.innerHTML='';return}
 const cases=DB.cases.filter(k=>(caseLabel(k)+' '+k.petitioner+' '+k.respondent+' '+clientName(k.client)).toLowerCase().includes(q)).slice(0,6);
 const clients=DB.clients.filter(c=>(c.name+' '+c.phone+' '+c.email).toLowerCase().includes(q)).slice(0,5);
 const matters=DB.matters.filter(m=>(m.title+' '+m.opposite).toLowerCase().includes(q)).slice(0,5);
 if(!cases.length&&!clients.length&&!matters.length){box.innerHTML='<div class="dropdown"><div class="empty" style="border:0">No matches.</div></div>';return}
 box.innerHTML=`<div class="dropdown">
 ${cases.length?`<h4>Cases</h4>${cases.map(k=>`<button class="hit" onclick="$('#sdrop').innerHTML='';caseDetail('${k.id}')"><b>${esc(caseLabel(k))}</b> <span class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)}</span></button>`).join('')}`:''}
 ${clients.length?`<h4>Clients</h4>${clients.map(c=>`<button class="hit" onclick="$('#sdrop').innerHTML='';clientDetail('${c.id}')"><b>${esc(c.name)}</b> <span class="mut">${esc(c.type)} · ${esc(c.phone)}</span></button>`).join('')}`:''}
 ${matters.length?`<h4>Matters</h4>${matters.map(m=>`<button class="hit" onclick="$('#sdrop').innerHTML='';page='matters';render()"><b>${esc(m.title)}</b> <span class="mut">${esc(m.status)} · Opposite: ${esc(m.opposite)}</span></button>`).join('')}`:''}</div>`}
function parseCsv(text){const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=ch}
  else if(ch==='"')quoted=true;
  else if(ch===','){row.push(cell);cell=''}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(c=>c.trim()))rows.push(row);row=[]}
  else cell+=ch}
 row.push(cell);if(row.some(c=>c.trim()))rows.push(row);return rows}
let importRows=[];
function sampleCsv(){const csv='court,type,no,year,petitioner,respondent,client,next,purpose,fee_agreed,fee_received\n'+
 'high_court,Writ Petition,6102,2026,Sample Client,Government of Bangladesh,Sample Client,'+addDays(todayISO(),3)+',For Hearing,120000,60000\n'+
 'judge_court,Money Suit,77,2025,Sample Company,Sample Traders,Sample Company,'+addDays(todayISO(),5)+',For Evidence,200000,50000\n';
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='mindcrm-register-sample.csv';a.click();toast('Sample CSV downloaded')}
function importCsv(){const input=document.createElement('input');input.type='file';input.accept='.csv,text/csv';
 input.onchange=()=>{const f=input.files[0];if(!f)return;const reader=new FileReader();
  reader.onload=()=>{try{previewImport(String(reader.result))}catch(e){toast('Import failed: '+e.message)}};
  reader.readAsText(f)};input.click()}
function previewImport(text){const rows=parseCsv(text);if(rows.length<2)throw new Error('CSV needs a header row plus data');
 const head=rows[0].map(h=>h.trim().toLowerCase().replace(/[\s-]+/g,'_'));
 const idx=n=>head.indexOf(n);
 importRows=rows.slice(1).map(r=>{const g=n=>{const i=idx(n);return i>=0?String(r[i]||'').trim():''};
  return {court:COURTS[g('court')]?g('court'):'judge_court',type:g('type')||'Case',no:g('no')||g('case_no')||'—',
   year:+g('year')||new Date().getFullYear(),petitioner:g('petitioner')||g('party_a')||g('plaintiff'),respondent:g('respondent')||g('party_b')||g('defendant'),
   clientName:g('client'),next:g('next')||g('next_date'),purpose:g('purpose'),feeAgreed:+g('fee_agreed')||0,feeReceived:+g('fee_received')||0}});
 $('#dlg2body').innerHTML=`<div class="row"><h2 style="margin:0">Import register — preview ${importRows.length} case(s)</h2><span class="sp"></span><button class="btn ghost small" onclick="document.querySelector('#dlg2').close()">Cancel</button></div>
 <p class="mut">Nothing is added until you confirm. Unknown clients are created automatically.</p>
 <div style="overflow:auto;max-height:46vh"><table><tr><th>Case</th><th>Parties</th><th>Client</th><th>Next date</th></tr>
 ${importRows.map(k=>`<tr><td><b>${esc(k.type)} ${esc(k.no)}/${k.year}</b><div class="mut">${esc(COURTS[k.court])}</div></td><td>${esc(k.petitioner)} vs ${esc(k.respondent)}</td><td>${esc(k.clientName||'—')}</td><td>${k.next?fmt(k.next):'—'}${k.next&&isHoliday(k.next)?' <span class="pill warn">⚠ holiday</span>':''}</td></tr>`).join('')}</table></div>
 <div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn" onclick="confirmImport()">Import ${importRows.length} case(s)</button></div>`;
 $('#dlg2').showModal()}
function confirmImport(){let created=0;
 importRows.forEach((k,i)=>{let client=DB.clients.find(c=>c.name.toLowerCase()===(k.clientName||'').toLowerCase());
  if(!client&&k.clientName){client={id:'c'+Date.now()+'_'+i,name:k.clientName,type:'Individual',phone:'',email:'nasrin@example.com',referred:'Register import',pref:'WhatsApp',notes:''};DB.clients.unshift(client)}
  DB.cases.unshift({id:'k'+Date.now()+'_'+i,court:k.court,type:k.type,no:k.no,year:k.year,petitioner:k.petitioner,respondent:k.respondent,
   side:(PARTIES[k.court]||['Petitioner'])[0],client:client?client.id:'',instructed:'',section:'',district:'',bench:'',filed:todayISO(),
   next:k.next,purpose:k.purpose,status:'Running',feeAgreed:k.feeAgreed,feeReceived:k.feeReceived,tell:true,own:true,oppAdv:''});created++});
 importRows=[];save();document.querySelector('#dlg2').close();page='cases';render();toast(created+' case(s) imported from register')}
/* ===== Client observation: counsel, locker, checklist, notifications, activity ===== */
function logActivity(action,caseId,clientId,actor){DB.activity.push({id:'a'+Date.now()+Math.random().toString(36).slice(2,6),at:todayISO(),actor:actor||'Owner (Advocate)',action,case:caseId||'',client:clientId||''})}
function takeCharge(id){const k=caseById(id);if(!k)return;
 const names=DB.team.map(m=>m.name);
 const who=prompt('Take charge — counsel name ('+names.join(' / ')+')','Owner (Advocate)');
 if(!who)return;const prev=k.handler;k.handler=who;
 logActivity('Took charge of case (was: '+(prev||'unassigned')+')',id,k.client,who);
 save();render();caseDetail(id);toast(who+' is now handling '+caseLabel(k))}
function toggleCheck(id,i){const k=caseById(id);k.checklist[i].done=!k.checklist[i].done;
 logActivity((k.checklist[i].done?'Ticked document: ':'Unticked document: ')+k.checklist[i].name,id,k.client);
 save();caseDetail(id)}
function addCheck(id){const k=caseById(id);const name=prompt('Document to add to checklist');if(!name)return;
 k.checklist.push({name,done:false});logActivity('Added checklist document: '+name,id,k.client);save();caseDetail(id)}
function editNextAction(id){const k=caseById(id);const v=prompt('Next course of action',k.nextAction||'');if(v===null)return;
 k.nextAction=v;logActivity('Updated next action: '+v,id,k.client);save();render();caseDetail(id)}
function editLocker(id){const k=caseById(id);const v=prompt('Physical file folder / locker location',k.locker||'');if(v===null)return;
 k.locker=v;logActivity('Moved file to '+v,id,k.client);save();render();caseDetail(id)}
function notifyText(template,c,k){const due=k?caseDue(k):DB.cases.filter(x=>x.client===c.id).reduce((s,x)=>s+Math.max(0,x.feeAgreed-x.feeReceived),0);
 if(template==='hearing'&&k)return `Assalamu alaikum ${c.name}, reminder from our chamber: your case ${caseLabel(k)} is listed on ${fmt(k.next)} (${k.purpose||'hearing'}) at ${k.bench||COURTS[k.court]}. Please keep your phone reachable. Thank you.`;
 if(template==='payment')return `Assalamu alaikum ${c.name}, gentle reminder from our chamber: ${money(due)} is due${k?' for '+caseLabel(k):''}. Please arrange payment at your convenience. Thank you.`;
 if(template==='document')return `Assalamu alaikum ${c.name}, we need a document from you${k?' for '+caseLabel(k):''}. Please send it or visit the chamber at your earliest convenience. Thank you.`;
 return `Assalamu alaikum ${c.name}, update from our chamber${k?' on '+caseLabel(k):''}: next date ${k&&k.next?fmt(k.next):'to be fixed'}${k&&k.purpose?' ('+k.purpose+')':''}. We will keep you informed. Thank you.`}
function notifyComposer(clientId,caseId,template){const c=DB.clients.find(x=>x.id===clientId);if(!c){toast('Client not found');return}
 const k=caseId?caseById(caseId):null;template=template||'hearing';
 const phone=String(c.phone||'').replace(/\D/g,'');const intl=phone.startsWith('880')?phone:'880'+phone.replace(/^0/,'');
 const render2=()=>{const text=notifyText(template,c,k);
  $('#dlg2body').innerHTML=`<div class="row"><h2 style="margin:0">Notify ${esc(c.name)}</h2><span class="sp"></span><button class="btn ghost small" onclick="document.querySelector('#dlg2').close()">Close</button></div>
  <p class="mut">${k?esc(caseLabel(k))+' · ':''}Prefers ${esc(c.pref)} · ${esc(c.phone)} · ${esc(c.email)}</p>
  <div class="tabs">${[['hearing','Hearing reminder'],['payment','Payment reminder'],['document','Document needed'],['general','General update']].map(([v,l])=>`<button class="${template===v?'on':''}" onclick="notifyComposer('${clientId}','${caseId||''}','${v}')">${l}</button>`).join('')}</div>
  <textarea id="notify-text" rows="5">${esc(text)}</textarea>
  <div class="row" style="margin-top:14px">
   <a class="btn" target="_blank" rel="noopener" href="https://wa.me/${intl}?text=${encodeURIComponent(text)}" onclick="logNotify('WhatsApp','${clientId}','${caseId||''}','${template}')">WhatsApp</a>
   <a class="btn ghost" href="mailto:${esc(c.email)}?subject=${encodeURIComponent('Chamber update'+(k?' — '+caseLabel(k):''))}&body=${encodeURIComponent(text)}" onclick="logNotify('Email','${clientId}','${caseId||''}','${template}')">Email</a>
   <a class="btn ghost" href="sms:${esc(c.phone)}?&body=${encodeURIComponent(text)}" onclick="logNotify('SMS','${clientId}','${caseId||''}','${template}')">SMS</a>
  </div><p class="mut">Opens your WhatsApp / mail / SMS app with the message prefilled. Sending is logged to Activity + Outbox.</p>`};
 render2();$('#dlg2').showModal()}
function logNotify(channel,clientId,caseId,template){const c=DB.clients.find(x=>x.id===clientId);
 const text=($('#notify-text')||{}).value||'';
 DB.notifications.push({id:'n'+Date.now(),at:todayISO(),channel,to:c?c.name:'',template:{hearing:'Hearing reminder',payment:'Payment reminder',document:'Document needed',general:'General update'}[template]||template,case:caseId||'',client:clientId,text});
 logActivity('Sent '+channel+' notification ('+template+') to '+(c?c.name:''),caseId,clientId);
 save();toast(channel+' opened — logged to Activity & Outbox')}


/* ===== LexFlow parity + client criteria: diary spec, files, client history, reports, court lists ===== */
let diaryMode='day',diaryDate=todayISO(),diaryCourt='all',diaryMonthOff=0;
let repType='register',repFrom=addDays(todayISO(),-30),repTo=addDays(todayISO(),30),repCourt='all',repHandler='all';
function ensureData(){
 ['confirmQueue','notices','clientLinks','savedViews'].forEach(k=>DB[k]=DB[k]||[]);
 const t=todayISO();
 if(!DB._paritySeeded){DB._paritySeeded=true;
  if(!DB.confirmQueue.length)DB.confirmQueue=[
   {id:'cq1',entry:'W.P. 4521/2026 — Arif Rahman vs Govt. (Court No. 12, Sl. 12)',case:'k1',score:'92% · number+year exact, party name abbreviated',status:'pending'},
   {id:'cq2',entry:'Civil Appeal 88/2026 — Nasrin Akter vs City Corp. (Appellate Division, Sl. 4)',case:'k3',score:'78% · number exact, respondent shortened',status:'pending'}];
  if(!DB.notices.length)DB.notices=[
   {id:'nt1',at:t,title:'High Court Division: revised bench composition for this week',source:'Supreme Court notice board'},
   {id:'nt2',at:addDays(t,-1),title:'Appellate Division cause list publication time notice',source:'Supreme Court notice board'},
   {id:'nt3',at:addDays(t,-3),title:'Court vacation and holiday list reminder',source:'Registrar office'}];
 }
 DB.files.forEach(f=>{if(f.outTo===undefined)f.outTo=f.status==='Out'?'Junior — Tanvir':'';if(f.since===undefined)f.since=f.status==='Out'?addDays(t,-1):''});
 DB.cases.forEach(k=>{if(k.serial===undefined)k.serial=k.id==='k1'?'12':'';if(k.listed===undefined)k.listed=k.id==='k1'});
}
const _renderBase=render;
render=function(){ensureData();_renderBase()};
if(!PAGES.some(p=>p[0]==='files'))PAGES.splice(PAGES.findIndex(p=>p[0]==='chamber')+1,0,['files','🗄','Files']);
if(!PAGES.some(p=>p[0]==='courtlists'))PAGES.splice(PAGES.findIndex(p=>p[0]==='diary')+1,0,['courtlists','§','Court lists']);
document.addEventListener('keydown',e=>{
 const typing=['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName);
 if(typing||!gPending)return;
 const dest={f:'files',k:'courtlists'}[e.key.toLowerCase()];
 if(dest){gPending=false;e.stopPropagation();e.preventDefault();page=dest;render()}
},true);
function printSection(html){let pa=$('#printarea');if(!pa){pa=document.createElement('div');pa.id='printarea';document.body.appendChild(pa)}
 pa.innerHTML=html;document.body.classList.add('print-mode');
 const done=()=>{document.body.classList.remove('print-mode');window.removeEventListener('afterprint',done)};
 window.addEventListener('afterprint',done);window.print();setTimeout(done,800)}
const printHead=(title,sub)=>`<div class="print-head"><h1>MindCRM Legal — Chamber</h1><h2>${esc(title)}</h2><div>${esc(sub||'')} · Printed ${fmt(todayISO())}</div></div>`;
function diaryCases(d){return DB.cases.filter(k=>k.status==='Running'&&k.next===d&&(diaryCourt==='all'||k.court===diaryCourt))}
function diaryDayHtml(d){const ks=diaryCases(d);
 if(!ks.length)return '<div class="empty">No hearings this day'+(isHoliday(d)?' — '+esc(holidayName(d)):'')+'.</div>';
 return Object.keys(COURTS).filter(c=>ks.some(k=>k.court===c)).map(c=>{
  const inCourt=ks.filter(k=>k.court===c);
  const benches=[...new Set(inCourt.map(k=>k.bench||'Bench TBC'))];
  return `<h2>${esc(COURTS[c])} <span class="pill">${inCourt.length}</span></h2>`+benches.map(b=>`
   <div class="card" style="margin-bottom:12px"><h3>${esc(b)}</h3>
   <div style="overflow:auto"><table><tr><th>Sl.</th><th>Case</th><th>Purpose</th><th>Client</th><th>Counsel</th><th>File locker</th><th></th></tr>
   ${inCourt.filter(k=>(k.bench||'Bench TBC')===b).map((k,i)=>`<tr class="clickable" onclick="caseDetail('${k.id}')">
    <td><b>${esc(k.serial||'—')}</b></td>
    <td><b>${esc(caseLabel(k))}</b><div class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)}</div></td>
    <td><span class="pill">${esc(k.purpose||'—')}</span></td><td>${esc(clientName(k.client))}</td>
    <td>${esc(k.handler||'—')}</td><td>${esc(k.locker||'—')}</td>
    <td><button class="btn ghost small" onclick="event.stopPropagation();notifyComposer('${k.client}','${k.id}','hearing')">Notify</button></td></tr>`).join('')}
   </table></div></div>`).join('')}).join('')}
function printDayList(){printSection(printHead('Court diary — day list',fmt(diaryDate))+
 diaryCases(diaryDate).map(k=>`<div class="print-row"><b>Sl. ${esc(k.serial||'—')} · ${esc(caseLabel(k))}</b> — ${esc(k.petitioner)} vs ${esc(k.respondent)}<br>
 ${esc(COURTS[k.court])} · ${esc(k.bench||'')} · ${esc(k.purpose||'')} · Client ${esc(clientName(k.client))} · Counsel ${esc(k.handler||'—')} · File ${esc(k.locker||'—')}</div>`).join('')
 ||'<p>No hearings this day.</p>')}
VIEWS.diary=function(){const t=todayISO(),tm=addDays(t,1);
 const needs=DB.cases.filter(k=>k.status==='Running'&&!k.next);
 const tomorrow=DB.cases.filter(k=>k.status==='Running'&&k.next===tm);
 const pull=DB.files.filter(f=>tomorrow.some(k=>k.id===f.case));
 let body='';
 if(diaryMode==='day')body=`<div class="row"><button class="btn ghost small" onclick="diaryDate=addDays(diaryDate,-1);render()">← Prev</button>
  <input type="date" value="${diaryDate}" style="flex:0 1 180px" onchange="diaryDate=this.value;render()">
  <button class="btn ghost small" onclick="diaryDate=addDays(diaryDate,1);render()">Next →</button>
  <button class="btn ghost small" onclick="diaryDate=todayISO();render()">Today</button>
  ${isHoliday(diaryDate)?'<span class="pill warn">⚠ '+esc(holidayName(diaryDate))+'</span>':''}
  <span class="sp"></span><button class="btn small" onclick="printDayList()">🖨 Print day list</button></div>
  <h2>${fmt(diaryDate)}${diaryDate===t?' · Today':diaryDate===tm?' · Tomorrow':''}</h2>${diaryDayHtml(diaryDate)}`;
 else if(diaryMode==='week'){const days=[...Array(7)].map((_,i)=>addDays(t,i));
  body=days.map(d=>{const ks=diaryCases(d),os=DB.orders.filter(o=>o.expires===d);
   return `<h2>${fmt(d)}${d===t?' · Today':''}${isHoliday(d)?' <span class="pill warn">'+esc(holidayName(d))+'</span>':''}</h2>
   <div class="list">${ks.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><span class="pill">${esc(COURTS[k.court])}</span><div><b>Sl. ${esc(k.serial||'—')} · ${esc(caseLabel(k))}</b><div class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)} · ${esc(k.bench||'')} · Counsel ${esc(k.handler||'—')} · ${esc(k.locker||'')}</div></div><span class="sp"></span><span class="pill">${esc(k.purpose||'')}</span></div>`).join('')}
   ${os.map(o=>`<div class="item"><span class="pill bad">Order runs out</span><b>${esc(o.type)}</b><span>${esc(caseLabel(caseById(o.case)))}</span></div>`).join('')}
   ${(!ks.length&&!os.length)?'<div class="empty">No dates.</div>':''}</div>`}).join('')}
 else{const base=new Date();base.setDate(1);base.setMonth(base.getMonth()+diaryMonthOff);
  const y=base.getFullYear(),mo=base.getMonth(),first=new Date(y,mo,1),startDow=first.getDay(),dim=new Date(y,mo+1,0).getDate();
  const cells=[];for(let i=0;i<startDow;i++)cells.push(null);for(let d=1;d<=dim;d++)cells.push(y+'-'+String(mo+1).padStart(2,'0')+'-'+String(d).padStart(2,'0'));
  body=`<div class="row"><button class="btn ghost small" onclick="diaryMonthOff--;render()">← Prev month</button>
   <h2 style="margin:0">${first.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h2>
   <button class="btn ghost small" onclick="diaryMonthOff++;render()">Next month →</button><span class="sp"></span>
   <span class="mut"><i class="dot" style="background:var(--violet)"></i> Hearing <i class="dot" style="background:var(--bad)"></i> Order expiry <i class="dot" style="background:#f2994a"></i> Task due</span></div>
   <div class="cal">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<div class="cal-h">${d}</div>`).join('')}
   ${cells.map(d=>{if(!d)return '<div class="cal-d blank"></div>';
    const h=DB.cases.filter(k=>k.status==='Running'&&k.next===d&&(diaryCourt==='all'||k.court===diaryCourt)).length;
    const o=DB.orders.filter(x=>x.expires===d).length,tk=DB.tasks.filter(x=>x.status!=='Done'&&x.due===d).length;
    return `<div class="cal-d clickable ${isHoliday(d)?'holiday':''} ${d===t?'today':''}" onclick="diaryDate='${d}';diaryMode='day';render()">
     <b>${+d.slice(8)}</b>${isHoliday(d)?'<div class="mut" style="font-size:12px">'+esc(holidayName(d))+'</div>':''}
     <div>${h?'<i class="dot" style="background:var(--violet)"></i>'.repeat(Math.min(h,4))+' <span class="mut">'+h+'</span>':''}
     ${o?'<i class="dot" style="background:var(--bad)"></i>':''}${tk?'<i class="dot" style="background:#f2994a"></i>':''}</div></div>`}).join('')}</div>`}
 return `<div class="row"><h2 style="margin:0">Court diary</h2><span class="sp"></span>
 <div class="tabs" style="margin:0">${[['day','Day'],['week','Week'],['month','Month']].map(([v,l])=>`<button class="${diaryMode===v?'on':''}" onclick="diaryMode='${v}';render()">${l}</button>`).join('')}</div>
 <select style="flex:0 1 210px" onchange="diaryCourt=this.value;render()"><option value="all">All courts</option>
 ${Object.entries(COURTS).map(([v,l])=>`<option value="${v}" ${diaryCourt===v?'selected':''}>${l}</option>`).join('')}</select></div>
 <div style="margin-top:16px">${body}</div>
 <h2>Tomorrow brief — ${fmt(tm)}</h2><div class="grid">
  <div class="card"><h3>Hearings tomorrow (${tomorrow.length})</h3><div class="list" style="margin-top:10px">
   ${tomorrow.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><div><b>${esc(caseLabel(k))}</b><div class="mut">${esc(k.purpose||'')} · ${esc(k.bench||'')} · Counsel ${esc(k.handler||'—')}</div></div><span class="sp"></span><button class="btn ghost small" onclick="event.stopPropagation();notifyComposer('${k.client}','${k.id}','hearing')">Remind client</button></div>`).join('')||'<div class="empty">No hearings tomorrow.</div>'}</div></div>
  <div class="card"><h3>Pull these files tonight (${pull.length})</h3><div class="list" style="margin-top:10px">
   ${pull.map(f=>`<div class="item"><b>${esc(f.no)}</b><span>${esc(caseLabel(caseById(f.case)))}</span><span class="mut">${esc(f.place)} · ${esc(f.status)}${f.outTo?' · out to '+esc(f.outTo):''}</span></div>`).join('')||'<div class="empty">No paper files to pull.</div>'}</div>
   <button class="btn ghost small" style="margin-top:10px" onclick="page='files';render()">Open file register</button>
   <button class="btn ghost small" style="margin-top:10px" onclick="page='reminders';render()">Reminders queue</button></div></div>
 <div class="card"><h3>Court holidays</h3><p class="mut">Friday–Saturday weekend is automatic. Add vacation / public holidays — diary warns if a next date falls on a holiday.</p>
 <div class="row"><input type="date" id="hol-date" style="flex:0 1 180px"><input id="hol-name" placeholder="Holiday name (e.g. Court vacation)" style="flex:1"><button class="btn small" onclick="addHoliday()">Add holiday</button></div>
 <div class="list" style="margin-top:12px">${DB.holidays.map((x,i)=>({x,i})).sort((a,b)=>a.x.date.localeCompare(b.x.date)).map(({x,i})=>`<div class="item"><b>${fmt(x.date)}</b><span>${esc(x.name)}</span><span class="sp"></span><button class="btn ghost small" onclick="DB.holidays.splice(${i},1);save();render()">Remove</button></div>`).join('')||'<div class="empty">No extra holidays added.</div>'}</div></div>
 <h2>Needs a date (${needs.length})</h2><div class="list">${needs.map(k=>`<div class="item"><b>${esc(caseLabel(k))}</b><span>${esc(k.petitioner)} vs ${esc(k.respondent)}</span><span class="mut">Counsel ${esc(k.handler||'—')}</span><span class="sp"></span><button class="btn small" onclick="setNext('${k.id}')">Set date</button></div>`).join('')||'<div class="empty">Every running case has a date.</div>'}</div>`};
/* ---- Files ---- */
FORMS.file={title:'Add paper file',fields:()=>F('no','File no.',inp('no','MF-005','text','required'))+F('case','Case',caseSel())+F('place','Folder / locker place',inp('place','Locker A · Shelf 2','text','required'),1)+F('status','Status',sel('status',['In place','Out','Missing'])),
 save:d=>{DB.files.unshift({id:'f'+Date.now(),outTo:'',since:'',...d});logActivity('Added paper file '+d.no+' at '+d.place,d.case,(caseById(d.case)||{}).client)},go:'files'};
FORMS.doc.go='files';
function moveFile(id){const f=DB.files.find(x=>x.id===id);if(!f)return;
 const place=prompt('Move file '+f.no+' to folder / locker',f.place);if(place===null)return;
 const status=prompt('Status: In place / Out / Missing',f.status);if(status===null)return;
 f.place=place;f.status=['In place','Out','Missing'].includes(status)?status:f.status;
 f.outTo=f.status==='Out'?(prompt('Out to whom?',f.outTo||'Junior — Tanvir')||''):'';f.since=f.status==='Out'?todayISO():'';
 const k=caseById(f.case);if(k)k.locker=place+' · Folder '+f.no;
 logActivity('Moved file '+f.no+' to '+place+' ('+f.status+(f.outTo?', out to '+f.outTo:'')+')',f.case,k?k.client:'');
 save();render();toast('File '+f.no+' moved — logged')}
VIEWS.files=function(){const tm=addDays(todayISO(),1);
 const pull=DB.files.filter(f=>{const k=caseById(f.case);return k&&k.next===tm});
 const places={};DB.files.forEach(f=>places[f.place]=(places[f.place]||0)+1);
 const missingDocs=DB.cases.flatMap(k=>(k.checklist||[]).filter(d=>!d.done).map(d=>({k,name:d.name})));
 return `<div class="row"><h2 style="margin:0">Client file management</h2><span class="sp"></span>
 <button class="btn ghost small" onclick="openForm('doc')">+ Add document</button><button class="btn small" onclick="openForm('file')">+ Add file</button></div>
 <div class="grid" style="margin-top:16px">
 <div class="card kpi"><b>${DB.files.length}</b><span>Physical files</span></div>
 <div class="card kpi"><b>${DB.files.filter(f=>f.status==='Out').length}</b><span>Files out</span></div>
 <div class="card kpi"><b>${DB.files.filter(f=>f.status==='Missing').length}</b><span>Files missing</span></div>
 <div class="card kpi"><b>${missingDocs.length}</b><span>Documents missing</span></div></div>
 <h2>Pull list — tomorrow ${fmt(tm)}</h2><div class="list">${pull.map(f=>`<div class="item"><b>${esc(f.no)}</b><span>${esc(caseLabel(caseById(f.case)))}</span><span class="mut">${esc(f.place)} · ${esc(f.status)}${f.outTo?' · out to '+esc(f.outTo)+' since '+fmt(f.since):''}</span><span class="sp"></span><button class="btn ghost small" onclick="moveFile('${f.id}')">Move</button></div>`).join('')||'<div class="empty">No files to pull for tomorrow.</div>'}</div>
 <h2>Places — folders & lockers</h2><div class="list">${Object.entries(places).sort().map(([p,n])=>`<div class="item"><b>${esc(p)}</b><span class="sp"></span><span class="pill">${n} file(s)</span></div>`).join('')||'<div class="empty">No places yet.</div>'}</div>
 <h2>Physical file register</h2><div style="overflow:auto"><table><tr><th>File no.</th><th>Case</th><th>Client</th><th>Folder / locker</th><th>Status</th><th>Out to / since</th><th></th></tr>
 ${DB.files.filter(f=>matchQ(f.no+' '+f.place+' '+caseLabel(caseById(f.case))+' '+clientName((caseById(f.case)||{}).client))).map(f=>{const k=caseById(f.case);
  return `<tr><td><b>${esc(f.no)}</b></td><td class="clickable" onclick="caseDetail('${f.case}')"><b>${esc(caseLabel(k))}</b><div class="mut">Hearing ${k&&k.next?fmt(k.next):'—'}</div></td>
  <td>${esc(clientName(k?k.client:''))}</td><td>${esc(f.place)}</td>
  <td><span class="pill ${f.status==='In place'?'ok':f.status==='Missing'?'bad':'warn'}">${esc(f.status)}</span></td>
  <td>${f.outTo?esc(f.outTo)+'<div class="mut">since '+fmt(f.since)+'</div>':'—'}</td>
  <td><button class="btn ghost small" onclick="moveFile('${f.id}')">Move file</button></td></tr>`}).join('')}</table></div>
 <h2>Document register</h2><div style="overflow:auto"><table><tr><th>Document</th><th>Type</th><th>Case</th><th>Client</th><th>Link / place</th><th>Date</th><th>Visibility</th></tr>
 ${DB.docs.map(d=>`<tr><td><b>${esc(d.title)}</b></td><td><span class="pill">${esc(d.type)}</span></td><td>${esc(caseLabel(caseById(d.case)))}</td>
 <td>${esc(clientName(d.client||(caseById(d.case)||{}).client))}</td><td>${d.link?'<a href="'+esc(d.link)+'" target="_blank" rel="noopener">Open link</a>':esc(d.place||'—')}</td>
 <td>${fmt(d.date)}</td><td>${d.priv?'<span class="pill grey">Only me</span>':'<span class="pill ok">Team</span>'}</td></tr>`).join('')||'<tr><td colspan="7"><div class="empty">No documents registered.</div></td></tr>'}</table></div>
 <h2>Missing documents across chamber (${missingDocs.length})</h2><div class="list">
 ${missingDocs.map(({k,name})=>`<div class="item"><span class="pill bad">Missing</span><b>${esc(name)}</b><span>${esc(caseLabel(k))}</span><span class="mut">${esc(clientName(k.client))} · Counsel ${esc(k.handler||'—')}</span><span class="sp"></span>
 <button class="btn ghost small" onclick="caseDetail('${k.id}')">Open case</button><button class="btn small" onclick="notifyComposer('${k.client}','${k.id}','document')">Ask client</button></div>`).join('')||'<div class="empty">No missing documents. 🎉</div>'}</div>`};
/* ---- Client history summary ---- */
function clientSummary(c){const ks=DB.cases.filter(k=>k.client===c.id),ms=DB.matters.filter(m=>m.client===c.id);
 const dates=[...ks.map(k=>k.filed),...ms.map(m=>m.opened)].filter(Boolean).sort();
 const courts=[...new Set(ks.map(k=>COURTS[k.court]||k.court))];
 const agreed=ks.reduce((s,k)=>s+k.feeAgreed,0),received=ks.reduce((s,k)=>s+k.feeReceived,0),due=Math.max(0,agreed-received);
 const missing=ks.flatMap(k=>(k.checklist||[]).filter(d=>!d.done).map(d=>d.name+' ('+caseLabel(k)+')'));
 const acts=DB.activity.filter(a=>a.client===c.id).slice().sort((a,b)=>b.at.localeCompare(a.at));
 const notifs=DB.notifications.filter(n=>n.client===c.id).slice().sort((a,b)=>b.at.localeCompare(a.at));
 const upcoming=ks.filter(k=>k.status==='Running'&&k.next).sort((a,b)=>a.next.localeCompare(b.next))[0];
 const nextAction=ks.filter(k=>k.status==='Running'&&k.nextAction).map(k=>k.nextAction+' — '+caseLabel(k))[0]||'—';
 const events=[];
 ks.forEach(k=>{events.push({at:k.filed,text:'Case filed: '+caseLabel(k)+' ('+(COURTS[k.court]||'')+')'});
  if(k.next)events.push({at:k.next,text:'Hearing: '+caseLabel(k)+' — '+(k.purpose||'')})});
 ms.forEach(m=>events.push({at:m.opened,text:'Matter opened: '+m.title+' ('+m.status+')'}));
 acts.forEach(a=>events.push({at:a.at,text:a.actor+': '+a.action}));
 notifs.forEach(n=>events.push({at:n.at,text:n.channel+' sent: '+n.template}));
 DB.docs.filter(d=>d.client===c.id||ks.some(k=>k.id===d.case)).forEach(d=>events.push({at:d.date,text:'Document: '+d.title+' ('+d.type+')'}));
 events.sort((a,b)=>(b.at||'').localeCompare(a.at||''));
 const text=`${c.name} — client since ${dates.length?fmt(dates[0]):'—'}. ${ks.length} case(s): ${ks.filter(k=>k.status==='Running').length} running, ${ks.filter(k=>k.status==='Disposed').length} disposed, in ${courts.join(', ')||'no court yet'}. Fees agreed ${money(agreed)}, received ${money(received)}, due ${money(due)}. ${missing.length?missing.length+' document(s) missing: '+missing.join('; ')+'.':'No documents missing.'} Next hearing: ${upcoming?fmt(upcoming.next)+' — '+caseLabel(upcoming)+' ('+(upcoming.purpose||'')+')':'none fixed'}. Next action: ${nextAction}. Last activity: ${acts.length?fmt(acts[0].at)+' — '+acts[0].action:'—'}. Last notification: ${notifs.length?fmt(notifs[0].at)+' via '+notifs[0].channel+' ('+notifs[0].template+')':'none sent'}.`;
 return {ks,ms,dates,courts,agreed,received,due,missing,acts,notifs,upcoming,nextAction,events,text}}
function copySummary(id){const c=DB.clients.find(x=>x.id===id);const text=clientSummary(c).text;
 const done=()=>toast('History summary copied');
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done).catch(()=>fallbackCopy(text,done));
 else fallbackCopy(text,done)}
function fallbackCopy(text,done){const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();
 try{document.execCommand('copy')}catch(e){}ta.remove();done()}
function printClientSummary(id){const c=DB.clients.find(x=>x.id===id),s=clientSummary(c);
 printSection(printHead('Client history summary',c.name)+`<p>${esc(s.text)}</p><h3>Timeline</h3>`+
 s.events.map(e=>`<div class="print-row"><b>${fmt(e.at)}</b> — ${esc(e.text)}</div>`).join(''))}
function clientLinkSection(c){const links=DB.clientLinks.filter(l=>l.client===c.id);
 return `<h3>Client page link</h3><p class="mut">Shareable page: client sees their cases, next dates and fee due — nothing else. Revoke anytime.</p>
 <div class="list">${links.map(l=>`<div class="item"><div style="word-break:break-all"><b>${esc(l.url)}</b><div class="mut">Created ${fmt(l.at)} · ${l.revoked?'Revoked':'Active'}</div></div><span class="sp"></span>
 ${l.revoked?'<span class="pill bad">Revoked</span>':`<button class="btn ghost small" onclick="copyText('${esc(l.url)}')">Copy</button><button class="btn ghost small" onclick="revokeClientLink('${l.id}','${c.id}')">Revoke</button>`}</div>`).join('')||'<div class="empty">No client page link yet.</div>'}</div>
 <button class="btn small" style="margin-top:10px" onclick="createClientLink('${c.id}')">Create link</button>`}
function copyText(t){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>toast('Copied'));else fallbackCopy(t,()=>toast('Copied'))}
function createClientLink(id){const token=Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,6);
 DB.clientLinks.unshift({id:'cl'+Date.now(),client:id,url:'https://mindcrm.example/client/'+token,at:todayISO(),revoked:false});
 logActivity('Created client page link','',id);save();clientDetail(id);toast('Client page link created')}
function revokeClientLink(linkId,clientId){const l=DB.clientLinks.find(x=>x.id===linkId);if(l)l.revoked=true;
 logActivity('Revoked client page link','',clientId);save();clientDetail(clientId);toast('Link revoked')}
clientDetail=function(id){const c=DB.clients.find(x=>x.id===id);if(!c)return;ensureData();
 const s=clientSummary(c);
 openDrawer(`<div class="row"><span class="pill">${esc(c.type)}</span><span class="pill grey">Prefers ${esc(c.pref)}</span><span class="sp"></span><button class="btn ghost small" onclick="closeDrawer()">✕ Close</button></div>
 <h2>${esc(c.name)}</h2>
 <dl class="kv"><dt>Phone</dt><dd>${esc(c.phone||'—')}</dd><dt>Email</dt><dd>${esc(c.email||'—')}</dd>
 <dt>Referred by</dt><dd>${esc(c.referred||'—')}</dd><dt>Fee due</dt><dd><b>${money(s.due)}</b></dd></dl>
 <div class="card" style="box-shadow:none"><h3>History summary</h3><p style="margin:6px 0">${esc(s.text)}</p>
 <div class="row"><button class="btn ghost small" onclick="copySummary('${c.id}')">⧉ Copy summary</button>
 <button class="btn ghost small" onclick="printClientSummary('${c.id}')">🖨 Print summary</button></div></div>
 <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));margin-top:14px">
 <div class="card kpi"><b>${s.ks.length}</b><span>Cases (${s.ks.filter(k=>k.status==='Running').length} running)</span></div>
 <div class="card kpi"><b>${money(s.received)}</b><span>Fees received</span></div>
 <div class="card kpi"><b>${s.missing.length}</b><span>Docs missing</span></div>
 <div class="card kpi"><b>${s.upcoming?fmt(s.upcoming.next):'—'}</b><span>Next hearing</span></div></div>
 <div class="row"><button class="btn small" onclick="notifyComposer('${c.id}','','hearing')">🔔 Hearing reminder</button>
 <button class="btn ghost small" onclick="notifyComposer('${c.id}','','payment')">Payment reminder</button>
 <button class="btn ghost small" onclick="notifyComposer('${c.id}','','document')">Document needed</button></div>
 <h3>Cases (${s.ks.length})</h3><div class="list">${s.ks.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><div><b>${esc(caseLabel(k))}</b><div class="mut">Counsel ${esc(k.handler||'—')} · Hearing ${k.next?fmt(k.next):'—'} ${esc(k.purpose||'')} · ${esc(k.locker||'')} · Due ${money(caseDue(k))} · Docs ${(k.checklist||[]).filter(d=>d.done).length}/${(k.checklist||[]).length}</div></div><span class="sp"></span><span class="pill ${k.status==='Running'?'ok':'grey'}">${esc(k.status)}</span></div>`).join('')||'<div class="empty">No cases yet.</div>'}</div>
 ${s.ms.length?`<h3>Matters (${s.ms.length})</h3><div class="list">${s.ms.map(m=>`<div class="item"><div><b>${esc(m.title)}</b><div class="mut">${esc(m.nature)} · Opposite: ${esc(m.opposite)}</div></div><span class="sp"></span><span class="pill">${esc(m.status)}</span></div>`).join('')}</div>`:''}
 ${clientBillingSection(c)}
 ${clientLinkSection(c)}
 <h3 style="margin-top:18px">Client timeline</h3><div class="list">
 ${s.events.map(e=>`<div class="item"><b>${fmt(e.at)}</b><span>${esc(e.text)}</span></div>`).join('')||'<div class="empty">No history yet.</div>'}</div>`)};
/* ---- Court lists (LexFlow parity) ---- */
function decideConfirm(id,decision){const q=DB.confirmQueue.find(x=>x.id===id);if(!q)return;
 q.status=decision;const k=caseById(q.case);
 if(decision==='confirmed'&&k){k.listed=true;if(!k.next)k.next=todayISO();if(!k.serial)k.serial='4'}
 logActivity((decision==='confirmed'?'Confirmed cause-list match: ':'Rejected cause-list match: ')+q.entry,q.case,k?k.client:'');
 save();render();toast(decision==='confirmed'?'Match confirmed — case listed':'Match rejected')}
VIEWS.courtlists=function(){const t=todayISO();
 const listed=DB.cases.filter(k=>k.status==='Running'&&k.next===t&&(k.court==='appellate'||k.court==='high_court'||k.listed));
 const pending=DB.confirmQueue.filter(q=>q.status==='pending');
 return `<div class="row"><h2 style="margin:0">Court lists — ${fmt(t)}</h2><span class="sp"></span>
 <span class="mut">Supreme Court cause lists matched to your cases. Verify on the official list before court.</span></div>
 <h2>My cases listed today (${listed.length})</h2><div class="list">
 ${listed.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><span class="pill">${esc(COURTS[k.court])}</span>
 <div><b>Sl. ${esc(k.serial||'—')} · ${esc(caseLabel(k))}</b><div class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)} · ${esc(k.bench||'')} · ${esc(k.purpose||'')} · Counsel ${esc(k.handler||'—')} · ${esc(k.locker||'')}</div></div>
 <span class="sp"></span><button class="btn ghost small" onclick="event.stopPropagation();notifyComposer('${k.client}','${k.id}','hearing')">Notify client</button></div>`).join('')||'<div class="empty">No Supreme Court listings matched today. Judge Court dates stay in the diary.</div>'}</div>
 <h2>Confirm uncertain matches (${pending.length})</h2><p class="mut">Fuzzy matches never auto-alert. Confirm only if this is truly your case.</p><div class="list">
 ${pending.map(q=>{const k=caseById(q.case);return `<div class="item"><div><b>${esc(q.entry)}</b><div class="mut">Possible match: ${esc(caseLabel(k))} — ${esc(clientName(k?k.client:''))} · ${esc(q.score)}</div></div>
 <span class="sp"></span><button class="btn small" onclick="decideConfirm('${q.id}','confirmed')">Confirm</button>
 <button class="btn ghost small" onclick="decideConfirm('${q.id}','rejected')">Reject</button></div>`}).join('')||'<div class="empty">Confirm queue clear. 🎉</div>'}</div>
 ${DB.confirmQueue.some(q=>q.status!=='pending')?`<h2>Decided</h2><div class="list">${DB.confirmQueue.filter(q=>q.status!=='pending').map(q=>`<div class="item"><span class="pill ${q.status==='confirmed'?'ok':'bad'}">${esc(q.status)}</span><span>${esc(q.entry)}</span></div>`).join('')}</div>`:''}
 <h2>Court notices</h2><div class="list">
 ${DB.notices.map(n=>`<div class="item"><div><b>${esc(n.title)}</b><div class="mut">${esc(n.source)} · ${fmt(n.at)}</div></div></div>`).join('')||'<div class="empty">No notices.</div>'}</div>
 <p class="mut">Not affiliated with the Supreme Court of Bangladesh. Cause-list data is matched from the official published lists; always verify bench, serial and result on the official list.</p>`};
/* ---- Saved views on Cases ---- */
const _casesView=VIEWS.cases;
VIEWS.cases=function(){const bar=`<div class="row" style="margin-bottom:12px"><b>Saved views:</b>
 ${DB.savedViews.map((v,i)=>`<button class="btn ghost small" onclick="applySavedView(${i})">${esc(v.name)}</button><button class="btn ghost small" title="Delete view" onclick="DB.savedViews.splice(${i},1);save();render()">✕</button>`).join('')||'<span class="mut">none yet</span>'}
 <button class="btn ghost small" onclick="saveView()">+ Save current view</button></div>`;
 return bar+_casesView()};
function saveView(){const name=prompt('Name this view (court + status + search)');if(!name)return;
 DB.savedViews.push({name,courtTab,statusTab,q:$('#q').value});save();render();toast('View saved: '+name)}
function applySavedView(i){const v=DB.savedViews[i];if(!v)return;courtTab=v.courtTab;statusTab=v.statusTab;$('#q').value=v.q||'';render()}
/* ---- Clients page: link generator note ---- */
const _clientsView=VIEWS.clients;
VIEWS.clients=function(){return _clientsView().replace(/<p class="mut">Client pages:[\s\S]*?<\/p>/,
 '<p class="mut">Open a client to generate a revocable client-page link (cases, next dates, fee due only), copy their history summary, or print it.</p>')};
/* ---- Reports builder ---- */
function reportData(){const inRange=d=>d&&d>=repFrom&&d<=repTo;
 const courtOk=k=>repCourt==='all'||k.court===repCourt, handlerOk=k=>repHandler==='all'||k.handler===repHandler;
 const cases=DB.cases.filter(k=>courtOk(k)&&handlerOk(k));
 if(repType==='register')return{title:'Case register',cols:['Case','Parties','Court / Bench','Client','Counsel','Next date','Status','Fee due'],
  rows:cases.map(k=>[caseLabel(k),k.petitioner+' vs '+k.respondent,(COURTS[k.court]||'')+' · '+(k.bench||''),clientName(k.client),k.handler||'—',k.next?fmt(k.next):'Needs date',k.status,money(caseDue(k))])};
 if(repType==='hearings')return{title:'Hearing list '+fmt(repFrom)+' – '+fmt(repTo),cols:['Date','Sl.','Case','Purpose','Court / Bench','Client','Counsel','Locker'],
  rows:cases.filter(k=>k.status==='Running'&&inRange(k.next)).sort((a,b)=>a.next.localeCompare(b.next))
   .map(k=>[fmt(k.next),k.serial||'—',caseLabel(k),k.purpose||'—',(COURTS[k.court]||'')+' · '+(k.bench||''),clientName(k.client),k.handler||'—',k.locker||'—'])};
 if(repType==='fees'){const t=todayISO();const bucket=d=>{const age=Math.floor((new Date(t)-new Date(d||t))/864e5);
   return age<=30?'0–30 days':age<=60?'31–60 days':age<=90?'61–90 days':'90+ days'};
  return{title:'Fees due aging',cols:['Client','Case','Filed','Aging','Agreed','Received','Due'],
   rows:cases.filter(k=>k.feeAgreed>k.feeReceived).sort((a,b)=>(b.feeAgreed-b.feeReceived)-(a.feeAgreed-a.feeReceived))
    .map(k=>[clientName(k.client),caseLabel(k),fmt(k.filed),bucket(k.filed),money(k.feeAgreed),money(k.feeReceived),money(k.feeAgreed-k.feeReceived)])}}
 if(repType==='counselNames'){const names=[...new Set([...DB.team.map(m=>m.name),...DB.cases.map(k=>k.handler).filter(Boolean)])];
  return{title:'Counsel workload',cols:['Counsel','Running cases','Hearings next 7 days','Needs date','Open tasks','Overdue tasks','Fee due on cases'],
   rows:names.map(n=>{const ks=DB.cases.filter(k=>k.handler===n&&k.status==='Running'&&courtOk(k));
    const ts=DB.tasks.filter(x=>x.assignee===n&&x.status!=='Done');
    return[n,ks.length,ks.filter(k=>k.next&&k.next<=addDays(todayISO(),7)).length,ks.filter(k=>!k.next).length,
     ts.length,ts.filter(x=>x.due<todayISO()).length,money(ks.reduce((s,k)=>s+caseDue(k),0))]})}}
 if(repType==='clients')return{title:'Client summary',cols:['Client','Since','Cases','Running','Courts','Fees received','Fee due','Docs missing','Next hearing'],
  rows:DB.clients.map(c=>{const s=clientSummary(c);return[c.name,s.dates.length?fmt(s.dates[0]):'—',s.ks.length,
   s.ks.filter(k=>k.status==='Running').length,s.courts.join(', ')||'—',money(s.received),money(s.due),s.missing.length,
   s.upcoming?fmt(s.upcoming.next):'—']})};
 if(repType==='orders')return{title:'Orders expiring',cols:['Expires','Order','Case','Client','Granted','Note'],
  rows:DB.orders.filter(o=>inRange(o.expires)&&courtOk(caseById(o.case)||{})).sort((a,b)=>a.expires.localeCompare(b.expires))
   .map(o=>{const k=caseById(o.case);return[fmt(o.expires),o.type,caseLabel(k),clientName(k?k.client:''),fmt(o.granted),o.note||'']})};
 if(repType==='billing'){const rows=[];cases.forEach(k=>{ensureBillingCase(k);
   (k.invoices||[]).forEach(inv=>{const paid=invoicePaid(k,inv.id);
    rows.push([inv.number,fmt(inv.date),fmt(inv.due),clientName(k.client),caseLabel(k),money(inv.amount),money(paid),money(Math.max(0,inv.amount-paid)),invoiceStatus(k,inv),
     (k.payments||[]).filter(x=>x.invoiceId===inv.id).map(x=>fmt(x.date)+' '+money(x.amount)+' '+x.method).join('; ')||'—'])})});
  return{title:'Invoices & partial payments',cols:['Invoice','Issued','Due','Client','Case','Amount','Paid','Outstanding','Status','Partial payments'],rows}}
 if(repType==='docs')return{title:'Documents missing',cols:['Document','Case','Client','Counsel','Next hearing'],
  rows:cases.flatMap(k=>(k.checklist||[]).filter(d=>!d.done).map(d=>[d.name,caseLabel(k),clientName(k.client),k.handler||'—',k.next?fmt(k.next):'—']))};
 const months=[];const base=new Date();base.setDate(1);
 for(let i=5;i>=0;i--){const d=new Date(base.getFullYear(),base.getMonth()-i,1);
  const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  const inMonth=x=>x&&x.slice(0,7)===key;
  months.push([d.toLocaleDateString('en-GB',{month:'short',year:'numeric'}),
   DB.matters.filter(m=>inMonth(m.opened)).length,
   DB.cases.filter(k=>inMonth(k.filed)).length,
   DB.cases.filter(k=>k.status==='Disposed'&&inMonth(k.disposedOn||k.filed)).length,
   DB.cases.filter(k=>inMonth(k.next)).length,
   money(DB.cases.filter(k=>inMonth(k.filed)).reduce((s,k)=>s+k.feeReceived,0)),
   money(DB.cases.filter(k=>inMonth(k.filed)).reduce((s,k)=>s+caseDue(k),0))])}
 return{title:'Monthly practice (last 6 months)',cols:['Month','Matters opened','Cases filed','Disposed','Hearings listed','Fees received (filed)','Fee due (filed)'],rows:months}}
function exportReportCsv(){const r=reportData();
 const csv=[r.cols,...r.rows].map(row=>row.map(c=>{let v=String(c);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'}).join(',')).join('\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
 a.download='mindcrm-'+repType+'-report.csv';a.click();toast('CSV exported: '+r.title)}
function printReport(){const r=reportData();
 printSection(printHead(r.title,fmt(repFrom)+' – '+fmt(repTo))+
 `<table><tr>${r.cols.map(c=>'<th>'+esc(c)+'</th>').join('')}</tr>
 ${r.rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')}</table>
 <p>${r.rows.length} row(s)</p>`)}
VIEWS.reports=function(){const r=reportData();
 const counselNames=[...new Set(DB.cases.map(k=>k.handler).filter(Boolean))];
 const types=[['register','Case register'],['hearings','Hearing list'],['fees','Fees due aging'],['counselNames','Counsel workload'],
  ['clients','Client summary'],['billing','Invoices & partial payments'],['orders','Orders expiring'],['docs','Documents missing'],['monthly','Monthly practice']];
 return `<div class="card"><h3>Report builder</h3>
 <div class="row">
 <select style="flex:1 1 200px" onchange="repType=this.value;render()">${types.map(([v,l])=>`<option value="${v}" ${repType===v?'selected':''}>${l}</option>`).join('')}</select>
 <label style="flex:0 1 170px">From<input type="date" value="${repFrom}" onchange="repFrom=this.value;render()"></label>
 <label style="flex:0 1 170px">To<input type="date" value="${repTo}" onchange="repTo=this.value;render()"></label>
 <select style="flex:0 1 190px" onchange="repCourt=this.value;render()"><option value="all">All courts</option>
 ${Object.entries(COURTS).map(([v,l])=>`<option value="${v}" ${repCourt===v?'selected':''}>${l}</option>`).join('')}</select>
 <select style="flex:0 1 190px" onchange="repHandler=this.value;render()"><option value="all">All counsel</option>
 ${counselNames.map(h=>`<option ${repHandler===h?'selected':''}>${esc(h)}</option>`).join('')}</select>
 <button class="btn small" onclick="printReport()">🖨 Print / Save PDF</button>
 <button class="btn ghost small" onclick="exportReportCsv()">⬇ Export CSV</button></div></div>
 <h2>${esc(r.title)} <span class="pill">${r.rows.length} row(s)</span></h2>
 <div style="overflow:auto"><table><tr>${r.cols.map(c=>'<th>'+esc(c)+'</th>').join('')}</tr>
 ${r.rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="'+r.cols.length+'"><div class="empty">No rows for these filters.</div></td></tr>'}
 </table></div>`};


/* ===== Chamber billing: quotations, invoices, partial payments ===== */
function billSeq(prefix){const n=DB.cases.reduce((s,k)=>s+((k.quotations||[]).length+(k.invoices||[]).length),0)+1;
 return prefix+'-'+new Date().getFullYear()+'-'+String(n).padStart(3,'0')}
function ensureBillingCase(k){const t=todayISO();
 if(!k.quotations)k.quotations=k.feeAgreed?[{id:'q-'+k.id,number:'QT-'+k.year+'-'+k.id.slice(1).padStart(3,'0'),
  date:k.filed||t,due:addDays(k.filed||t,14),amount:k.feeAgreed,status:k.feeReceived>0?'accepted':'sent'}]:[];
 if(!k.invoices)k.invoices=(k.feeAgreed&&(k.feeReceived>0||k.status==='Disposed'))?[{id:'inv-'+k.id,
  number:'INV-'+k.year+'-'+k.id.slice(1).padStart(3,'0'),date:k.filed||t,due:addDays(k.filed||t,30),
  amount:k.feeAgreed,status:'unpaid'}]:[];
 if(!k.payments){k.payments=[];
  if(k.feeReceived>0){const inv=k.invoices[0];
   if(k.feeReceived>=20000){const first=Math.round(k.feeReceived*0.6);
    k.payments.push({id:'pay-'+k.id+'-1',date:addDays(k.filed||t,7),amount:first,method:'bank',ref:'Opening payment 1',invoiceId:inv?inv.id:''});
    k.payments.push({id:'pay-'+k.id+'-2',date:addDays(k.filed||t,21),amount:k.feeReceived-first,method:'cheque',ref:'Opening payment 2',invoiceId:inv?inv.id:''});
   }else k.payments.push({id:'pay-'+k.id+'-1',date:addDays(k.filed||t,7),amount:k.feeReceived,method:'cash',ref:'Opening payment',invoiceId:inv?inv.id:''});
  }}
 if(k.payments.length)k.feeReceived=k.payments.reduce((s,x)=>s+(+x.amount||0),0);
 return k}
function ensureBilling(){DB.cases.forEach(ensureBillingCase)}
const _ensureDataBase=ensureData;
ensureData=function(){_ensureDataBase();ensureBilling()};
function invoicePaid(k,invId){return (k.payments||[]).filter(x=>x.invoiceId===invId).reduce((s,x)=>s+(+x.amount||0),0)}
function invoiceStatus(k,inv){const paid=invoicePaid(k,inv.id);
 if(paid>=inv.amount)return 'paid';if(paid>0)return inv.due<todayISO()?'partial · overdue':'partial';
 return inv.due<todayISO()?'overdue':'unpaid'}
function billTotals(k){ensureBillingCase(k);
 const invoiced=(k.invoices||[]).reduce((s,x)=>s+(+x.amount||0),0);
 const paid=(k.payments||[]).reduce((s,x)=>s+(+x.amount||0),0);
 const outstanding=Math.max(0,(invoiced||k.feeAgreed||0)-paid);
 return{agreed:k.feeAgreed||0,invoiced,paid,outstanding,
  pct:(invoiced||k.feeAgreed)?Math.min(100,Math.round(paid/(invoiced||k.feeAgreed)*100)):0}}
function caseDue(k){return billTotals(k).outstanding}
function billingSection(k){if(!canFees())return `<h3>Billing (owner-private)</h3>
 <div class="empty">Quotations, invoices and payments are visible to the Owner only.</div>`;
 const b=billTotals(k);
 return `<h3>Billing — quotation, invoice &amp; partial payments</h3>
 <div class="fee-bar"><i style="width:${b.pct}%"></i></div>
 <p class="mut">Fee agreed <b>${money(b.agreed)}</b> · Invoiced <b>${money(b.invoiced)}</b> ·
 Paid <b>${money(b.paid)}</b> · Outstanding <b>${money(b.outstanding)}</b> (${b.pct}% paid)</p>
 <div class="row"><button class="btn ghost small" onclick="billingForm('quotation','${k.id}')">+ Create quotation</button>
 <button class="btn ghost small" onclick="billingForm('invoice','${k.id}')">+ Create invoice</button>
 <button class="btn small" onclick="billingForm('payment','${k.id}')">Record partial payment</button>
 <button class="btn ghost small" onclick="notifyComposer('${k.client}','${k.id}','payment')">Payment reminder</button></div>
 ${(k.quotations||[]).length?`<h4>Quotations</h4><div class="list">${k.quotations.map(q=>`<div class="item">
  <div><b>${esc(q.number)}</b> · ${money(q.amount)}<div class="mut">${fmt(q.date)} · valid till ${fmt(q.due)}</div></div>
  <span class="sp"></span><span class="pill ${q.status==='converted'?'ok':q.status==='accepted'?'':'grey'}">${esc(q.status)}</span>
  ${q.status!=='converted'?`<button class="btn ghost small" onclick="convertQuotation('${k.id}','${q.id}')">Convert to invoice</button>`:''}
  <button class="btn ghost small" onclick="printQuotation('${k.id}','${q.id}')">Print</button></div>`).join('')}</div>`:''}
 ${(k.invoices||[]).length?`<h4>Invoices</h4><div class="list">${k.invoices.map(inv=>{const paid=invoicePaid(k,inv.id),st=invoiceStatus(k,inv);
  return `<div class="item"><div><b>${esc(inv.number)}</b> · ${money(inv.amount)}
  <div class="mut">Issued ${fmt(inv.date)} · Due ${fmt(inv.due)} · Paid ${money(paid)} · Outstanding ${money(Math.max(0,inv.amount-paid))}</div></div>
  <span class="sp"></span><span class="pill ${st==='paid'?'ok':st.includes('overdue')?'bad':'warn'}">${esc(st)}</span>
  ${paid<inv.amount?`<button class="btn small" onclick="billingForm('payment','${k.id}','${inv.id}')">Record payment</button>`:''}
  <button class="btn ghost small" onclick="printInvoice('${k.id}','${inv.id}')">Print invoice</button></div>`}).join('')}</div>`:''}
 ${(k.payments||[]).length?`<h4>Payment history</h4><div class="list">${k.payments.slice().reverse().map(x=>`<div class="item">
  <div><b>${money(x.amount)}</b> · ${esc(x.method)}<div class="mut">${fmt(x.date)}${x.ref?' · Ref '+esc(x.ref):''}</div></div>
  <span class="sp"></span><button class="btn ghost small" onclick="printReceipt('${k.id}','${x.id}')">Print receipt</button></div>`).join('')}</div>`:''}`}
function clientBillingSection(c){if(!canFees())return `<h3>Billing (owner-private)</h3>
 <div class="empty">Invoices and payments are visible to the Owner only.</div>`;
 const ks=DB.cases.filter(k=>k.client===c.id);ks.forEach(ensureBillingCase);
 const agreed=ks.reduce((s,k)=>s+billTotals(k).agreed,0),invoiced=ks.reduce((s,k)=>s+billTotals(k).invoiced,0),
  paid=ks.reduce((s,k)=>s+billTotals(k).paid,0),out=ks.reduce((s,k)=>s+billTotals(k).outstanding,0);
 const invs=ks.flatMap(k=>(k.invoices||[]).map(inv=>({k,inv})));
 return `<h3>Billing summary</h3>
 <p class="mut">Agreed <b>${money(agreed)}</b> · Invoiced <b>${money(invoiced)}</b> · Paid <b>${money(paid)}</b> · Outstanding <b>${money(out)}</b></p>
 ${invs.length?`<div class="list">${invs.map(({k,inv})=>{const p=invoicePaid(k,inv.id),st=invoiceStatus(k,inv);
  return `<div class="item"><div><b>${esc(inv.number)}</b> · ${esc(caseLabel(k))}
  <div class="mut">${money(inv.amount)} · Paid ${money(p)} · Outstanding ${money(Math.max(0,inv.amount-p))} · Due ${fmt(inv.due)}</div></div>
  <span class="sp"></span><span class="pill ${st==='paid'?'ok':st.includes('overdue')?'bad':'warn'}">${esc(st)}</span>
  ${p<inv.amount?`<button class="btn small" onclick="billingForm('payment','${k.id}','${inv.id}')">Record payment</button>`:''}
  <button class="btn ghost small" onclick="printInvoice('${k.id}','${inv.id}')">Print</button></div>`}).join('')}</div>`
  :'<div class="empty">No invoices yet — open a case to create a quotation or invoice.</div>'}`}
function billingForm(kind,caseId,invoiceId){if(!canFees()){toast('Billing is owner-only');return}
 const k=caseById(caseId);if(!k)return;ensureBillingCase(k);const b=billTotals(k);
 const inv=invoiceId?(k.invoices||[]).find(x=>x.id===invoiceId):null;
 const outstanding=inv?Math.max(0,inv.amount-invoicePaid(k,inv.id)):b.outstanding;
 const title=kind==='quotation'?'Create quotation':kind==='invoice'?'Create invoice':'Record partial payment';
 $('#dlg2body').innerHTML=`<h2>${title}</h2><p class="mut">${esc(caseLabel(k))} · ${esc(clientName(k.client))}</p>
 <form id="billform" style="padding:0">
 <label class="full">Amount (৳)<input id="bill-amount" type="number" min="1" required
   value="${kind==='payment'?outstanding:(kind==='quotation'?(b.agreed||''):Math.max(0,b.agreed-b.invoiced)||b.agreed||'')}"></label>
 ${kind==='payment'?`<label>Method<select id="bill-method"><option value="cash">Cash</option><option value="bank">Bank</option><option value="cheque">Cheque</option></select></label>
 <label>Date<input id="bill-date" type="date" value="${todayISO()}"></label>
 <label class="full">Reference<input id="bill-ref" placeholder="Cheque no. / bank name / receipt ref"></label>
 <p class="mut full">Outstanding: <b>${money(outstanding)}</b>${inv?' on '+esc(inv.number):''}. Partial payments are welcome — pay any amount up to outstanding.</p>`
 :`<label>Date<input id="bill-date" type="date" value="${todayISO()}"></label>
 <label>${kind==='quotation'?'Valid till':'Due date'}<input id="bill-due" type="date" value="${addDays(todayISO(),kind==='quotation'?14:30)}"></label>`}
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button>
 <button class="btn">Save</button></div></form>`;
 $('#billform').onsubmit=e=>{e.preventDefault();
  const amount=+$('#bill-amount').value,date=$('#bill-date').value||todayISO();
  if(!(amount>0)){toast('Enter an amount above zero');return}
  if(kind==='quotation'){const q={id:'q'+Date.now(),number:billSeq('QT'),date,due:$('#bill-due').value||addDays(date,14),amount,status:'sent'};
   k.quotations.push(q);logActivity('Created quotation '+q.number+' for '+money(amount),k.id,k.client);toast('Quotation '+q.number+' created')}
  else if(kind==='invoice'){const inv2={id:'inv'+Date.now(),number:billSeq('INV'),date,due:$('#bill-due').value||addDays(date,30),amount,status:'unpaid'};
   k.invoices.push(inv2);logActivity('Created invoice '+inv2.number+' for '+money(amount),k.id,k.client);toast('Invoice '+inv2.number+' created')}
  else{if(amount>outstanding){toast('Overpayment blocked — outstanding is '+money(outstanding));return}
   const target=inv||(k.invoices||[]).find(x=>invoicePaid(k,x.id)<x.amount);
   const pay={id:'pay'+Date.now(),date,amount,method:$('#bill-method').value,ref:$('#bill-ref').value.trim(),invoiceId:target?target.id:''};
   k.payments.push(pay);k.feeReceived=billTotals(k).paid;
   logActivity('Recorded partial payment '+money(amount)+' via '+pay.method,k.id,k.client);
   toast('Payment recorded — outstanding '+money(billTotals(k).outstanding))}
  save();$('#dlg2').close();render();caseDetail(k.id)};
 $('#dlg2').showModal()}
function convertQuotation(caseId,quoteId){if(!canFees()){toast('Billing is owner-only');return}
 const k=caseById(caseId);if(!k)return;ensureBillingCase(k);
 const q=k.quotations.find(x=>x.id===quoteId);if(!q||q.status==='converted')return;
 const inv={id:'inv'+Date.now(),number:billSeq('INV'),date:todayISO(),due:addDays(todayISO(),30),amount:q.amount,status:'unpaid',quotationId:q.id};
 k.invoices.push(inv);q.status='converted';
 logActivity('Converted quotation '+q.number+' to invoice '+inv.number,k.id,k.client);
 save();render();caseDetail(k.id);toast('Invoice '+inv.number+' created from '+q.number)}
function printQuotation(caseId,quoteId){const k=caseById(caseId),q=(k.quotations||[]).find(x=>x.id===quoteId);if(!q)return;
 printSection(printHead('Quotation '+q.number,caseLabel(k))+
 `<p>Client: <b>${esc(clientName(k.client))}</b><br>Case: ${esc(k.petitioner)} vs ${esc(k.respondent)} (${esc(COURTS[k.court]||'')})<br>
 Date: ${fmt(q.date)} · Valid till: ${fmt(q.due)}</p>
 <table><tr><th>Description</th><th>Amount</th></tr>
 <tr><td>Professional fee — ${esc(caseLabel(k))}</td><td>${money(q.amount)}</td></tr></table>
 <p>Partial payments accepted. This quotation is valid till ${fmt(q.due)}.</p>`)}
function printInvoice(caseId,invoiceId){const k=caseById(caseId),inv=(k.invoices||[]).find(x=>x.id===invoiceId);if(!inv)return;
 const paid=invoicePaid(k,inv.id),b=billTotals(k);
 printSection(printHead('Invoice '+inv.number,caseLabel(k))+
 `<p>Client: <b>${esc(clientName(k.client))}</b><br>Case: ${esc(k.petitioner)} vs ${esc(k.respondent)} (${esc(COURTS[k.court]||'')})<br>
 Issued: ${fmt(inv.date)} · Due: ${fmt(inv.due)} · Status: ${esc(invoiceStatus(k,inv))}</p>
 <table><tr><th>Description</th><th>Amount</th></tr>
 <tr><td>Professional fee — ${esc(caseLabel(k))}</td><td>${money(inv.amount)}</td></tr>
 <tr><td>Paid (partial payments)</td><td>${money(paid)}</td></tr>
 <tr><td><b>Outstanding on this invoice</b></td><td><b>${money(Math.max(0,inv.amount-paid))}</b></td></tr></table>
 <p>Fee agreed ${money(b.agreed)} · Total invoiced ${money(b.invoiced)} · Total paid ${money(b.paid)} · Total outstanding ${money(b.outstanding)}.</p>
 ${(k.payments||[]).filter(x=>x.invoiceId===inv.id).length?'<h3>Payments received</h3>'+k.payments.filter(x=>x.invoiceId===inv.id)
  .map(x=>`<div class="print-row">${fmt(x.date)} — ${money(x.amount)} via ${esc(x.method)}${x.ref?' · Ref '+esc(x.ref):''}</div>`).join(''):''}`)}
function printReceipt(caseId,paymentId){const k=caseById(caseId),x=(k.payments||[]).find(p=>p.id===paymentId);if(!x)return;
 const inv=(k.invoices||[]).find(i=>i.id===x.invoiceId),b=billTotals(k);
 printSection(printHead('Payment receipt',caseLabel(k))+
 `<p>Received from: <b>${esc(clientName(k.client))}</b><br>Case: ${esc(k.petitioner)} vs ${esc(k.respondent)}<br>
 Date: ${fmt(x.date)} · Method: ${esc(x.method)}${x.ref?' · Ref: '+esc(x.ref):''}${inv?'<br>Against invoice: '+esc(inv.number):''}</p>
 <table><tr><th>Amount received</th><th>Total paid</th><th>Outstanding</th></tr>
 <tr><td><b>${money(x.amount)}</b></td><td>${money(b.paid)}</td><td>${money(b.outstanding)}</td></tr></table>
 <p>Thank you. Partial payments are recorded against your case fee.</p>`)}


/* ===== UX flow upgrades: command palette, onboarding, hearing outcome, bulk select ===== */
(function(){
const css=document.createElement('style');css.textContent=`
.cmdk-wrap{position:fixed;inset:0;background:rgba(10,14,30,.5);z-index:90;display:none;align-items:flex-start;justify-content:center;padding:12vh 16px 16px}
.cmdk{background:var(--card);color:var(--ink);width:min(620px,96vw);border-radius:16px;box-shadow:var(--shadow-lg);overflow:hidden;border:1px solid var(--line)}
.cmdk input{border:0;border-bottom:1px solid var(--line);border-radius:0;padding:16px 18px;font-size:16px}
.cmdk-list{max-height:52vh;overflow:auto;padding:8px}
.cmdk-item{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;color:var(--ink);padding:10px 12px;border-radius:10px}
.cmdk-item.on{background:rgba(109,75,216,.12)}
.cmdk-kind{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);min-width:64px}
.cmdk-foot{padding:9px 14px;border-top:1px solid var(--line);color:var(--mut);font-size:12px}
.onboard{margin-bottom:16px}
.onboard .steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:12px}
.onboard .step{border:1px solid var(--line);border-radius:12px;padding:12px}
.onboard .step.done{border-color:rgba(14,138,95,.45)}
.bulkbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 12px;padding:10px 14px;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow)}
.bulkbar select{flex:0 1 220px}
td.bulkcell,th.bulkcell{width:38px;text-align:center}
td.bulkcell input,th.bulkcell input{width:auto}`;
document.head.appendChild(css);

/* ---------- 1. Command palette (Ctrl/Cmd+K) ---------- */
let cmdkItems=[],cmdkIdx=0;
const wrap=document.createElement('div');wrap.className='cmdk-wrap';wrap.id='cmdk-wrap';
wrap.innerHTML=`<div class="cmdk" role="dialog" aria-label="Command palette">
<input id="cmdk-input" placeholder="Search pages, cases, clients, actions…" autocomplete="off">
<div class="cmdk-list" id="cmdk-list"></div>
<div class="cmdk-foot">↑↓ navigate · Enter open · Esc close · Ctrl/⌘ K anywhere</div></div>`;
document.body.appendChild(wrap);
wrap.addEventListener('click',e=>{if(e.target===wrap)closeCmdk()});
function cmdkAll(){
 const items=[];
 PAGES.forEach(p=>items.push({kind:'Page',label:p[2],hint:'Go to '+p[2],run:()=>{page=p[0];render()}}));
 items.push({kind:'Action',label:'New case',hint:'Add a case',run:()=>openForm('case')});
 items.push({kind:'Action',label:'New client',hint:'Add a client',run:()=>openForm('client')});
 items.push({kind:'Action',label:'New matter',hint:'Before filing',run:()=>openForm('matter')});
 items.push({kind:'Action',label:'Assign task',hint:'Chamber work',run:()=>openForm('task')});
 DB.cases.forEach(k=>{
  items.push({kind:'Case',label:caseLabel(k),hint:k.petitioner+' vs '+k.respondent+' · '+clientName(k.client),run:()=>caseDetail(k.id)});
  if(k.status==='Running'){
   items.push({kind:'Action',label:'Take charge — '+caseLabel(k),hint:'Counsel: '+(k.handler||'—'),run:()=>takeCharge(k.id)});
   items.push({kind:'Action',label:'Mark heard — '+caseLabel(k),hint:'Record hearing outcome',run:()=>hearingOutcome(k.id)});
   if(canFees()&&caseDue(k)>0)items.push({kind:'Action',label:'Record payment — '+caseLabel(k),hint:'Due '+money(caseDue(k))+' · '+clientName(k.client),run:()=>billingForm('payment',k.id)});
  }});
 DB.clients.forEach(c=>{
  items.push({kind:'Client',label:c.name,hint:(c.type||'')+' · '+(c.phone||''),run:()=>clientDetail(c.id)});
  items.push({kind:'Action',label:'Notify — '+c.name,hint:'WhatsApp / email / SMS',run:()=>notifyComposer(c.id,'','general')});
 });
 return items;
}
function cmdkRender(){
 const q=($('#cmdk-input').value||'').trim().toLowerCase();
 cmdkItems=cmdkAll().filter(i=>!q||(i.kind+' '+i.label+' '+i.hint).toLowerCase().includes(q)).slice(0,40);
 if(cmdkIdx>=cmdkItems.length)cmdkIdx=Math.max(0,cmdkItems.length-1);
 $('#cmdk-list').innerHTML=cmdkItems.length?cmdkItems.map((i,n)=>
  `<button type="button" class="cmdk-item ${n===cmdkIdx?'on':''}" data-n="${n}">
   <span class="cmdk-kind">${esc(i.kind)}</span><span><b>${esc(i.label)}</b>
   <span class="mut"> ${esc(i.hint||'')}</span></span></button>`).join('')
  :'<div class="empty" style="border:0">No matches.</div>';
 document.querySelectorAll('.cmdk-item').forEach(el=>{
  el.addEventListener('click',()=>cmdkRun(+el.dataset.n));
  el.addEventListener('mousemove',()=>{cmdkIdx=+el.dataset.n;cmdkPaint()});
 });
}
function cmdkPaint(){document.querySelectorAll('.cmdk-item').forEach((el,n)=>el.classList.toggle('on',n===cmdkIdx));
 const on=document.querySelector('.cmdk-item.on');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest'})}
function cmdkRun(n){const i=cmdkItems[n];if(!i)return;closeCmdk();i.run()}
function openCmdk(){if(!SESSION){toast('Sign in first');return}
 wrap.style.display='flex';const inp=$('#cmdk-input');inp.value='';cmdkIdx=0;cmdkRender();inp.focus()}
function closeCmdk(){wrap.style.display='none'}
window.openCmdk=openCmdk;window.closeCmdk=closeCmdk;
$('#cmdk-input').addEventListener('input',()=>{cmdkIdx=0;cmdkRender()});
$('#cmdk-input').addEventListener('keydown',e=>{
 if(e.key==='ArrowDown'){e.preventDefault();cmdkIdx=Math.min(cmdkItems.length-1,cmdkIdx+1);cmdkPaint()}
 else if(e.key==='ArrowUp'){e.preventDefault();cmdkIdx=Math.max(0,cmdkIdx-1);cmdkPaint()}
 else if(e.key==='Enter'){e.preventDefault();cmdkRun(cmdkIdx)}
 else if(e.key==='Escape'){e.preventDefault();closeCmdk()}
});
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();wrap.style.display==='flex'?closeCmdk():openCmdk()}
},true);

/* ---------- 2. First-run onboarding checklist (One View) ---------- */
function onboardSteps(){
 return [
  {label:'Add your first client',done:DB.clients.length>0,btn:'+ Add client',act:"openForm('client')"},
  {label:'Add a case',done:DB.cases.length>0,btn:'+ Add case',act:"openForm('case')"},
  {label:'Set a file locker',done:DB.cases.some(k=>k.locker&&!/Folder —/.test(k.locker)),btn:'Open files',act:"page='files';render()"},
  {label:'Send a reminder',done:(DB.notifications||[]).length>0,btn:'Reminders queue',act:"page='reminders';render()"}
 ];
}
function onboardCard(){
 let dismissed=false;try{dismissed=localStorage.getItem('mindlegal-onboard-dismissed')==='1'}catch(e){}
 if(dismissed)return '';
 const steps=onboardSteps(),done=steps.filter(s=>s.done).length;
 return `<div class="card onboard onboard-compact" id="onboard-card">
  <div class="onboard-head"><h3>Chamber setup — ${done}/${steps.length} done</h3>
  <span class="mut">${done===steps.length?'All set. Your chamber is ready.':'Four quick steps to a working chamber.'}</span>
  <span class="onboard-progress" aria-hidden="true"><i style="width:${steps.length?done/steps.length*100:0}%"></i></span>
  <button class="btn ghost small" onclick="dismissOnboard()">Dismiss</button></div>
  <div class="onboard-chips">${steps.map(s=>s.done
   ?`<span class="onboard-chip done">✓ ${esc(s.label)}</span>`
   :`<button type="button" class="onboard-chip todo" onclick="${s.act}">○ ${esc(s.label)} <b>${esc(s.btn)}</b></button>`).join('')}</div></div>`;
}
window.dismissOnboard=function(){try{localStorage.setItem('mindlegal-onboard-dismissed','1')}catch(e){}
 const el=$('#onboard-card');if(el)el.remove();toast('Setup checklist dismissed')};
const _commandView=VIEWS.command;
VIEWS.command=function(){return onboardCard()+_commandView()};

/* ---------- 3. Hearing outcome quick action ---------- */
window.hearingOutcome=function(id){const k=caseById(id);if(!k)return;
 $('#dlg2body').innerHTML=`<div class="row"><h2 style="margin:0">Mark heard — ${esc(caseLabel(k))}</h2>
 <span class="sp"></span><button class="btn ghost small" onclick="document.querySelector('#dlg2').close()">Close</button></div>
 <p class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)} · ${esc(clientName(k.client))} · was ${k.next?fmt(k.next):'no date'} ${esc(k.purpose||'')}</p>
 <form id="outcome-form" style="padding:0">
 <label>Outcome<select id="oc-outcome">
  <option>Adjourned</option><option>Order passed</option><option>Part-heard</option>
  <option>Disposed</option><option>Not reached</option></select></label>
 <label>Next date<input id="oc-next" type="date" value="${k.next&&k.next>todayISO()?k.next:addDays(todayISO(),7)}"></label>
 <label class="full">Next purpose<input id="oc-purpose" value="${esc(k.purpose||'For Hearing')}" placeholder="For Hearing / For Evidence / For Argument…"></label>
 <label class="full">Order / hearing note<textarea id="oc-note" rows="3" placeholder="What happened in court today…"></textarea></label>
 <label class="full" style="flex-direction:row;align-items:center;gap:8px">
  <input type="checkbox" id="oc-notify" checked style="width:auto"> Notify client after saving</label>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button>
 <button class="btn">Save outcome</button></div></form>`;
 $('#outcome-form').onsubmit=e=>{e.preventDefault();
  const outcome=$('#oc-outcome').value,next=$('#oc-next').value,
        purpose=$('#oc-purpose').value.trim(),note=$('#oc-note').value.trim(),
        notify=$('#oc-notify').checked;
  if(outcome!=='Disposed'&&!next){toast('Pick the next date');return}
  const prev=k.next;
  k.lastOutcome={at:todayISO(),outcome,note,prevNext:prev||''};
  if(outcome==='Disposed'){k.status='Disposed';k.next='';k.purpose=''}
  else{k.next=next;k.purpose=purpose||k.purpose}
  if(note)k.nextAction=note;
  logActivity('Hearing outcome: '+outcome+(note?' — '+note:'')+
   (outcome==='Disposed'?'':'; next '+fmt(k.next)+' '+(k.purpose||'')),k.id,k.client);
  save();$('#dlg2').close();render();
  toast(isHoliday(k.next)?'⚠ '+fmt(k.next)+' is '+holidayName(k.next)+' — check this date':'Outcome saved — diary updated');
  if(notify&&k.client)notifyComposer(k.client,k.id,outcome==='Disposed'?'general':'hearing');
  else caseDetail(k.id);
 };
 $('#dlg2').showModal();
};
/* Drawer: append Mark heard card (caseDetail is a function declaration, rebindable) */
const _caseDetailBase=caseDetail;
caseDetail=function(id){_caseDetailBase(id);const k=caseById(id);if(!k||k.status!=='Running')return;
 const d=$('#drawer');if(!d||d.querySelector('#mark-heard-card'))return;
 const card=document.createElement('div');card.className='card';card.id='mark-heard-card';
 card.style.cssText='box-shadow:none;margin-top:16px';
 card.innerHTML=`<h3>Hearing today?</h3>
  <p class="mut" style="margin:4px 0 10px">Record the outcome, next date and order note in one step — diary, activity and client update follow.</p>
  <button class="btn small" onclick="hearingOutcome('${k.id}')">✓ Mark heard</button>`;
 const act=[...d.querySelectorAll('h3')].find(h=>h.textContent.trim()==='Activity log');
 if(act)d.insertBefore(card,act);else d.appendChild(card);
};
/* Diary day view: Mark heard beside Notify */
const _diaryDayHtmlBase=diaryDayHtml;
diaryDayHtml=function(d){return _diaryDayHtmlBase(d).replace(
 /<button class="btn ghost small" onclick="event\.stopPropagation\(\);notifyComposer\('[^']*','([^']*)','hearing'\)">Notify<\/button>/g,
 (m,id)=>`<button class="btn small" onclick="event.stopPropagation();hearingOutcome('${id}')">✓ Mark heard</button> `+m)};

/* ---------- 4. Bulk select on Cases ---------- */
const bulkSel=new Set();
function bulkBarHtml(){
 const names=[...new Set([...(DB.team||[]).map(m=>m.name),...DB.cases.map(k=>k.handler).filter(Boolean)])];
 return `<div class="bulkbar" id="bulkbar">
  <b><span id="bulk-count">${bulkSel.size}</span> selected</b>
  <select id="bulk-handler" aria-label="Assign counsel">
   <option value="">Assign counsel…</option>${names.map(n=>`<option>${esc(n)}</option>`).join('')}</select>
  <button class="btn small" onclick="bulkAssign()">Assign</button>
  <button class="btn ghost small" onclick="bulkExport()">Export selected CSV</button>
  <button class="btn ghost small" onclick="bulkClear()">Clear</button>
  <span class="mut">Tick cases below, then assign or export.</span></div>`;
}
function bulkPaint(){const c=$('#bulk-count');if(c)c.textContent=bulkSel.size;
 document.querySelectorAll('.bulk-check').forEach(cb=>cb.checked=bulkSel.has(cb.dataset.id));
 const all=$('#bulk-all');
 if(all){const boxes=[...document.querySelectorAll('.bulk-check')];
  all.checked=boxes.length>0&&boxes.every(b=>b.checked)}}
window.bulkToggle=function(cb){cb.checked?bulkSel.add(cb.dataset.id):bulkSel.delete(cb.dataset.id);bulkPaint()};
window.bulkToggleAll=function(cb){document.querySelectorAll('.bulk-check').forEach(b=>{
  cb.checked?bulkSel.add(b.dataset.id):bulkSel.delete(b.dataset.id)});bulkPaint()};
window.bulkClear=function(){bulkSel.clear();bulkPaint()};
window.bulkAssign=function(){const who=($('#bulk-handler')||{}).value;
 if(!bulkSel.size){toast('Select at least one case');return}
 if(!who){toast('Choose a counsel');return}
 let n=0;bulkSel.forEach(id=>{const k=caseById(id);if(!k)return;
  const prev=k.handler;k.handler=who;n++;
  logActivity('Bulk assigned counsel to '+who+' (was: '+(prev||'unassigned')+')',id,k.client)});
 save();bulkSel.clear();render();toast(n+' case(s) assigned to '+who)};
window.bulkExport=function(){if(!bulkSel.size){toast('Select at least one case');return}
 const cell=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const rows=[['Case','Court','Client','Counsel','Next date','Purpose','Locker','Status','Payment due']];
 bulkSel.forEach(id=>{const k=caseById(id);if(!k)return;
  rows.push([caseLabel(k),COURTS[k.court]||k.court,clientName(k.client),k.handler||'',
   k.next||'',k.purpose||'',k.locker||'',k.status,canFees()?caseDue(k):''])});
 const csv=rows.map(r=>r.map(cell).join(',')).join('\n');
 window.__lastBulkCsv=csv;
 try{const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download='mindcrm-cases-selected.csv';a.click()}catch(e){}
 toast((rows.length-1)+' case(s) exported to CSV')};
const _casesViewBulk=VIEWS.cases;
VIEWS.cases=function(){
 let html=_casesViewBulk();
 html=html.replace('<tr><th>Case</th>',
  '<tr><th class="bulkcell"><input type="checkbox" id="bulk-all" aria-label="Select all cases" onchange="bulkToggleAll(this)"></th><th>Case</th>');
 html=html.replace(/<tr class="clickable" onclick="caseDetail\('([^']+)'\)">/g,
  (m,id)=>`<tr class="clickable" onclick="caseDetail('${id}')"><td class="bulkcell" onclick="event.stopPropagation()">`+
   `<input type="checkbox" class="bulk-check" data-id="${id}" aria-label="Select case" ${bulkSel.has(id)?'checked':''} onchange="bulkToggle(this)"></td>`);
 /* toolbar above the table (or above empty state) */
 const anchor=html.indexOf('<table>');
 html=anchor>=0?html.slice(0,anchor)+bulkBarHtml()+html.slice(anchor)
               :html+bulkBarHtml();
 setTimeout(bulkPaint,0);
 return html;
};
})();


/* ===== EN/BN language toggle (subset of backend/data/i18n-bn.json, 233 strings; billing terms added) ===== */
const BN_MAP={"Refund":"ফেরত","Deposit":"জমা","Deadlines":"সময়সীমা","Deadline":"সময়সীমা","Retainer":"অগ্রিম ফি (রিটেইনার)","Health":"মামলার অবস্থা","MindCRM Legal — Chamber": "মাইন্ডসিআরএম লিগ্যাল — চেম্বার", "MindCRM Legal": "মাইন্ডসিআরএম লিগ্যাল", "Chamber workspace": "চেম্বার ওয়ার্কস্পেস", "Chamber sign in": "চেম্বারে সাইন ইন", "One view of your clients, cases, hearings, files and fees.": "আপনার মক্কেল, মামলা, শুনানি, ফাইল ও ফি—সব এক জায়গায়।", "Email": "ইমেইল", "Password": "পাসওয়ার্ড", "Sign in": "সাইন ইন", "Sign out": "সাইন আউট", "Reset workspace": "ওয়ার্কস্পেস রিসেট করুন", "Owner": "মালিক", "Junior": "জুনিয়র আইনজীবী", "Clerk": "মুহুরি", "Fees & notes stay owner-private.": "ফি ও নোট মালিকের জন্য ব্যক্তিগত থাকবে।", "Today": "আজ", "One View": "এক নজরে", "Cases": "মামলা", "Matters": "প্রাক্‌-মামলা বিষয়", "Work": "কাজ", "Clients": "মক্কেল", "Chamber": "চেম্বার", "Court diary": "আদালত ডায়েরি", "Court lists": "আদালতের কার্যতালিকা", "Reports": "প্রতিবেদন", "Find a case, client, matter…": "মামলা, মক্কেল বা বিষয় খুঁজুন…", "Find a case, client, matter... (/)": "মামলা, মক্কেল বা বিষয় খুঁজুন... (/)", "Alerts": "সতর্কবার্তা", "Toggle dark mode": "ডার্ক মোড চালু বা বন্ধ করুন", "Connect API": "API সংযোগ করুন", "Print": "প্রিন্ট", "Add case": "মামলা যোগ করুন", "Add client": "মক্কেল যোগ করুন", "New matter": "নতুন বিষয়", "Save": "সংরক্ষণ করুন", "Cancel": "বাতিল", "Close": "বন্ধ করুন", "Delete": "মুছুন", "Edit": "সম্পাদনা", "Confirm": "নিশ্চিত করুন", "Reject": "বাতিল করুন", "Open case": "মামলা খুলুন", "Everything, one view": "সব তথ্য, এক নজরে", "Click any row for full case detail. Search above filters client, case, counsel, locker…": "মামলার বিস্তারিত দেখতে যেকোনো সারিতে নির্বাচন করুন। ওপরের অনুসন্ধানে মক্কেল, মামলা, দায়িত্বপ্রাপ্ত ব্যক্তি বা ফাইলের স্থান দিয়ে ফিল্টার করুন…", "Running cases": "চলমান মামলা", "Hearings today": "আজকের শুনানি", "Payment due": "বকেয়া ফি", "Alerts needing action": "করণীয় সতর্কবার্তা", "Reminders queue": "স্মরণবার্তার সারি", "Activity log": "কার্যক্রমের লগ", "All clear.": "এ মুহূর্তে কোনো করণীয় নেই।", "Needs you": "আপনার করণীয়", "Order expires": "আদেশের মেয়াদ শেষ", "Work due / overdue": "কাজের সময়সীমা আজ / পেরিয়ে গেছে", "Cases need a date": "তারিখ নির্ধারণ প্রয়োজন এমন মামলা", "No matches.": "কোনো মিল পাওয়া যায়নি।", "No matches found. Still confirm verbally before accepting the brief.": "কোনো মিল পাওয়া যায়নি। মামলা গ্রহণের আগে সংশ্লিষ্ট ব্যক্তির সঙ্গে সরাসরি যাচাই করুন।", "Case register": "মামলা রেজিস্টার", "Running": "চলমান", "Disposed": "নিষ্পত্তিকৃত", "All cases": "সব মামলা", "Court / Bench": "আদালত / বেঞ্চ", "Next date": "পরবর্তী তারিখ", "Status": "অবস্থা", "Counsel": "দায়িত্বপ্রাপ্ত", "Party A": "পক্ষ ক", "Party B": "পক্ষ খ", "Petitioner / Appellant": "আবেদনকারী / আপিলকারী", "Respondent": "প্রতিবাদী", "Plaintiff / Complainant": "বাদী / অভিযোগকারী", "Defendant / Accused": "বিবাদী / আসামি", "We appear for": "আমরা যে পক্ষের আইনজীবী", "Section / law": "ধারা / আইন", "Filed": "দায়েরের তারিখ", "Opposite advocate": "বিপক্ষের আইনজীবী", "Instructed by": "নির্দেশনাদাতা", "Payment due (owner-private)": "বকেয়া ফি (শুধু মালিকের জন্য)", "Needs a date": "তারিখ প্রয়োজন", "Set date": "তারিখ নির্ধারণ করুন", "Dispose": "নিষ্পত্তি হিসেবে চিহ্নিত করুন", "Import register (CSV)": "রেজিস্টার আমদানি (CSV)", "Sample CSV": "নমুনা CSV", "No cases here. Add your first case or import the register.": "এখানে কোনো মামলা নেই। প্রথম মামলা যোগ করুন অথবা রেজিস্টার আমদানি করুন।", "Matters — before filing": "মামলা দায়েরের আগের বিষয়সমূহ", "Conflict check": "স্বার্থের সংঘাত যাচাই", "Search a name across clients, parties and opposite parties before accepting a brief.": "মামলা গ্রহণের আগে মক্কেল, পক্ষসমূহ ও বিপক্ষের নামে অনুসন্ধান করুন।", "Check": "যাচাই করুন", "Opened": "শুরুর তারিখ", "Opposite party": "বিপক্ষ", "File as case": "মামলা হিসেবে নথিভুক্ত করুন", "No matters.": "কোনো বিষয় নথিভুক্ত নেই।", "Hearings tomorrow": "আগামীকালের শুনানি", "Tomorrow brief": "আগামীকালের সারসংক্ষেপ", "Remind client": "মক্কেলকে স্মরণ করান", "Pull these files tonight": "আজ রাতে এই ফাইলগুলো প্রস্তুত করুন", "Print day list": "দিনের তালিকা প্রিন্ট করুন", "Previous": "আগের", "Next": "পরের", "Purpose": "কার্যক্রম", "File locker": "ফাইলের আলমারি / স্থান", "No hearings this day.": "এই দিনে কোনো শুনানি নথিভুক্ত নেই।", "Add holiday": "ছুটি যোগ করুন", "Holiday name (e.g. Court vacation)": "ছুটির নাম (যেমন: আদালতের অবকাশ)", "Holiday": "ছুটির দিন", "Manual diary date": "ম্যানুয়ালি লেখা ডায়েরির তারিখ", "Verify the latest official list and order sheet.": "সর্বশেষ সরকারি কার্যতালিকা ও আদেশপত্র যাচাই করুন।", "Desk": "কাজের ডেস্ক", "Assign task": "কাজ বরাদ্দ করুন", "Send for review": "পর্যালোচনার জন্য পাঠান", "Approve": "অনুমোদন করুন", "Send back": "সংশোধনের জন্য ফেরত দিন", "Due": "সময়সীমা", "Orders running out": "মেয়াদ শেষ হচ্ছে এমন আদেশ", "No orders tracked.": "কোনো আদেশের তথ্য রাখা হয়নি।", "Type": "ধরন", "Contact": "যোগাযোগ", "Fee due": "বকেয়া ফি", "Prefers": "পছন্দের যোগাযোগমাধ্যম", "Referred by": "রেফার করেছেন", "Client pages": "মক্কেল পোর্টাল পৃষ্ঠা", "Revoke": "প্রবেশাধিকার বাতিল করুন", "Copy": "কপি করুন", "History summary": "মামলার ইতিহাসের সারাংশ", "Client timeline": "মক্কেলের কার্যক্রমের ধারাবাহিকতা", "No history yet.": "এখনও কোনো ইতিহাস নেই।", "Client file management": "মক্কেলের ফাইল ব্যবস্থাপনা", "Add file": "ফাইল যোগ করুন", "Physical files": "কাগজের ফাইল", "Files out": "বাইরে নেওয়া ফাইল", "Files missing": "নিখোঁজ ফাইল", "Documents missing": "অনুপস্থিত নথি", "Pull list": "ফাইল প্রস্তুতির তালিকা", "Places — folders & lockers": "ফাইলের স্থান — ফোল্ডার ও আলমারি", "File no.": "ফাইল নম্বর", "Folder / locker": "ফোল্ডার / আলমারি", "Out to / since": "যাঁর কাছে / নেওয়ার তারিখ", "Physical file register": "কাগজের ফাইল রেজিস্টার", "Document register": "নথি রেজিস্টার", "Document": "নথি", "Link / place": "লিংক / সংরক্ষণের স্থান", "Visibility": "দৃশ্যমানতা", "Team": "দল", "Only me": "শুধু আমি", "Document checklist": "নথির যাচাইতালিকা", "Missing": "অনুপস্থিত", "Received": "পাওয়া গেছে", "Not applicable": "প্রযোজ্য নয়", "Ask client": "মক্কেলের কাছে চাইুন", "No missing documents. 🎉": "কোনো নথি বাকি নেই। 🎉", "Next course of action": "পরবর্তী করণীয়", "Edit next action": "পরবর্তী করণীয় সম্পাদনা করুন", "Take charge": "দায়িত্ব গ্রহণ করুন", "No activity yet.": "এখনও কোনো কার্যক্রম নেই।", "Hearing reminder": "শুনানির স্মরণবার্তা", "Payment reminder": "ফি পরিশোধের স্মরণবার্তা", "Document needed": "প্রয়োজনীয় নথির অনুরোধ", "Notify client": "মক্কেলকে বার্তা দিন", "WhatsApp": "হোয়াটসঅ্যাপ", "SMS": "এসএমএস", "Send": "পাঠান", "Outbox": "আউটবক্স", "Sent": "পাঠানো হয়েছে", "Queued": "সারিতে আছে", "Failed": "ব্যর্থ", "Draft": "খসড়া", "No hearings in the next 2 days.": "আগামী ২ দিনে কোনো শুনানি নথিভুক্ত নেই।", "No payments due.": "কোনো ফি বকেয়া নেই।", "Nothing sent yet.": "এখনও কোনো বার্তা পাঠানোর তথ্য নেই।", "From": "শুরুর তারিখ", "To": "শেষের তারিখ", "All counsel": "সব দায়িত্বপ্রাপ্ত ব্যক্তি", "Print / Save PDF": "প্রিন্ট / PDF সংরক্ষণ", "Export CSV": "CSV এক্সপোর্ট", "Running cases by court": "আদালত অনুযায়ী চলমান মামলা", "Fees due by client": "মক্কেল অনুযায়ী বকেয়া ফি", "Fees due (owner-private)": "বকেয়া ফি (শুধু মালিকের জন্য)", "No rows for these filters.": "এই ফিল্টারে কোনো সারি নেই।", "Court lists — matched matters": "আদালতের কার্যতালিকা — মিলে যাওয়া মামলা", "Supreme Court cause lists matched to your cases. Verify on the official list before court.": "সুপ্রিম কোর্টের কার্যতালিকার সঙ্গে আপনার মামলার মিল দেখানো হয়েছে। আদালতে যাওয়ার আগে সরকারি তালিকায় যাচাই করুন।", "No Supreme Court listings matched today. Judge Court dates stay in the diary.": "আজ সুপ্রিম কোর্টের তালিকায় কোনো মিল পাওয়া যায়নি। জজ আদালতের তারিখ ডায়েরিতে দেখুন।", "Fuzzy matches never auto-alert. Confirm only if this is truly your case.": "অনিশ্চিত মিল থেকে স্বয়ংক্রিয় সতর্কবার্তা যায় না। এটি আপনার মামলা নিশ্চিত হলেই মিলটি গ্রহণ করুন।", "Confirm uncertain matches": "অনিশ্চিত মিল যাচাই করুন", "Phone": "ফোন", "Address": "ঠিকানা", "Client type": "মক্কেলের ধরন", "Contact preference": "পছন্দের যোগাযোগমাধ্যম", "Case type": "মামলার ধরন", "Case number": "মামলা নম্বর", "Case year": "মামলার সাল", "District": "জেলা", "Next hearing date": "পরবর্তী শুনানির তারিখ", "Hearing purpose": "শুনানির কার্যক্রম", "File number": "ফাইল নম্বর", "Due date": "সময়সীমা", "Notes": "নোট", "Day list": "দিনের কার্যতালিকা", "Paper pull list": "কাগজের ফাইল প্রস্তুতির তালিকা", "Client history summary": "মক্কেলের মামলার ইতিহাসের সারাংশ", "Nothing listed today.": "আজ কোনো শুনানি তালিকাভুক্ত নেই।", "Nothing tomorrow yet.": "আগামীকালের জন্য এখনো কিছু তালিকাভুক্ত নেই।", "No files to pull for tomorrow.": "আগামীকালের জন্য প্রস্তুত করার ফাইল নেই।", "No places yet.": "এখনো কোনো সংরক্ষণস্থল নথিভুক্ত নেই।", "No documents registered.": "কোনো নথি রেজিস্টারে যোগ করা হয়নি।", "Overview": "সারসংক্ষেপ", "Practice": "মামলা পরিচালনা", "Clients & Files": "মক্কেল ও ফাইল", "Chamber Ops": "চেম্বার পরিচালনা", "Insights": "বিশ্লেষণ", "Diary": "ডায়েরি", "Files": "ফাইল", "Reminders": "স্মরণবার্তা", "Activity": "কার্যক্রম", "Every client, case, counsel, locker, due and next action": "সব মক্কেল, মামলা, দায়িত্বপ্রাপ্ত, ফাইলের স্থান, বকেয়া ও পরবর্তী করণীয়", "Listed today, tomorrow brief and orders running out": "আজকের তালিকা, আগামীকালের সারসংক্ষেপ ও মেয়াদ শেষ হওয়া আদেশ", "Day, week and month court diary": "দিন, সপ্তাহ ও মাসের আদালত ডায়েরি", "Supreme Court cause lists and confirm queue": "সুপ্রিম কোর্টের কার্যতালিকা ও যাচাইয়ের সারি", "Case register across all court systems": "সব আদালত ব্যবস্থার মামলা রেজিস্টার", "Pre-filing matters and conflict check": "দায়েরের আগের বিষয় ও স্বার্থের সংঘাত যাচাই", "Chamber tasks, review and assignment": "চেম্বারের কাজ, পর্যালোচনা ও বরাদ্দ", "Client files, history and balances": "মক্কেলের ফাইল, ইতিহাস ও বকেয়া", "Physical file register, lockers and pull list": "কাগজের ফাইল রেজিস্টার, আলমারি ও প্রস্তুতির তালিকা", "Team, supervision and chamber settings": "দল, তত্ত্বাবধান ও চেম্বার সেটিংস", "Hearing and payment reminders to send": "পাঠানোর জন্য শুনানি ও ফি পরিশোধের স্মরণবার্তা", "Who did what — take charge from the log": "কে কী করেছেন — লগ থেকে দায়িত্ব নিন", "Registers, aging, workload and exports": "রেজিস্টার, বকেয়ার বয়স, কাজের চাপ ও এক্সপোর্ট", "Client": "মক্কেল", "Case": "মামলা", "Next hearing": "পরবর্তী শুনানি", "File folder / locker": "ফোল্ডার / আলমারি", "Next action": "পরবর্তী করণীয়", "Notify": "বার্তা দিন", "Parties": "পক্ষসমূহ", "Description": "বিবরণ", "Amount": "পরিমাণ", "Date": "তারিখ", "In file": "ফাইলে আছে", "Tomorrow": "আগামীকাল", "Billing": "বিলিং", "Quotation": "কোটেশন", "Quotations": "কোটেশন", "Invoice": "ইনভয়েস", "Invoices": "ইনভয়েস", "Outstanding": "বকেয়া", "Paid": "পরিশোধিত", "Invoiced": "ইনভয়েস করা", "Fee agreed": "সম্মত ফি", "Partial payment": "আংশিক পরিশোধ", "Record partial payment": "আংশিক পরিশোধ লিখুন", "Create quotation": "কোটেশন তৈরি করুন", "Create invoice": "ইনভয়েস তৈরি করুন", "Convert to invoice": "ইনভয়েসে রূপান্তর করুন", "Payment history": "পরিশোধের ইতিহাস", "Cash": "নগদ", "Bank": "ব্যাংক", "Cheque": "চেক", "Amount received": "প্রাপ্ত পরিমাণ", "Total paid": "মোট পরিশোধিত", "Print invoice": "ইনভয়েস প্রিন্ট", "Print receipt": "রসিদ প্রিন্ট", "Send payment reminder": "ফি পরিশোধের স্মরণবার্তা পাঠান", "Mark heard": "শুনানি সম্পন্ন", "Search": "অনুসন্ধান", "New case": "নতুন মামলা", "View client": "মক্কেল দেখুন", "Day": "দিন", "Week": "সপ্তাহ", "Month": "মাস", "Hearing": "শুনানি", "Adjourned": "মুলতবি"};
const EN_MAP={};Object.entries(BN_MAP).forEach(([en,b])=>{if(!(b in EN_MAP))EN_MAP[b]=en});
/* Exact-restore layer: reverse-map alone cannot undo translation (duplicate
   Bangla values collide, symbol prefixes/composites/counts don't exact-match),
   so remember each node's original English before first translating it. */
let LANG='en';try{LANG=localStorage.getItem('mindlegal-lang')==='bn'?'bn':'en'}catch(e){}
const _origText=new WeakMap(),_origAttr=new WeakMap();
let _origTitle=null,_bnTitle=null;
function _trCore(core,map){
 if(map[core])return map[core];
 // symbol/emoji prefix, either script: "🔔 Alerts" / "+ Add case" / "🔔 সতর্কবার্তা"
 let m=core.match(/^([^\p{L}\p{N}]+)([\s\S]+)$/u);
 if(m&&map[m[2].trim()])return m[1]+map[m[2].trim()];
 // trailing count / punctuation: "Alerts (6)", "Case register · 4 row(s)" handled below, "Close:"
 m=core.match(/^([\s\S]+?)(\s*\(\d+\)|\s+\d+|\s*[:：]|\s*[.…]+)$/);
 if(m&&map[m[1].trim()])return m[1].trim()+m[2];
 // composite labels: "Overview › subtitle", "Client · Counsel", "A — B"
 const parts=core.split(/(\s*[›·—–]\s*|\s+\/\s+)/);
 if(parts.length>1){
  let changed=false;
  const out=parts.map(part=>{
   if(!part||/^[\s›·—–\/]+$/.test(part))return part;
   const t=_trCore(part.trim(),map);
   if(t!==part.trim())changed=true;
   return t});
  if(changed)return out.join('')}
 return core}
function trText(s){
 const map=LANG==='bn'?BN_MAP:EN_MAP;
 const m=String(s).match(/^(\s*)([\s\S]*?)(\s*)$/);if(!m||!m[2])return s;
 return m[1]+_trCore(m[2],map)+m[3]}
let _applyingLang=false;
function applyLang(root){
 if(_applyingLang)return;_applyingLang=true;
 try{
  const scope=root||document.body;if(!scope)return;
  const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  nodes.forEach(n=>{
   const p=n.parentElement;if(!p||['SCRIPT','STYLE','TEXTAREA'].includes(p.tagName))return;
   if(p.closest&&p.closest('#langbtn'))return;
   const cur=n.nodeValue,rec=_origText.get(n);
   if(LANG==='bn'){
    if(rec&&cur===rec.translated)return;
    const v=trText(cur);
    if(v!==cur){_origText.set(n,{orig:cur,translated:v});n.nodeValue=v}
   }else{
    if(rec&&cur===rec.translated){n.nodeValue=rec.orig;_origText.delete(n);return}
    if(rec)_origText.delete(n); // content changed while BN: fall through to reverse-map
    const v=trText(cur);if(v!==cur)n.nodeValue=v}});
  scope.querySelectorAll&&scope.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el=>{
   if(el.id==='langbtn')return;
   ['placeholder','title','aria-label'].forEach(a=>{
    const cur=el.getAttribute(a);if(!cur)return;
    let byAttr=_origAttr.get(el);const rec=byAttr&&byAttr.get(a);
    if(LANG==='bn'){
     if(rec&&cur===rec.translated)return;
     const v=trText(cur);
     if(v!==cur){if(!byAttr){byAttr=new Map();_origAttr.set(el,byAttr)}
      byAttr.set(a,{orig:cur,translated:v});el.setAttribute(a,v)}
    }else{
     if(rec&&cur===rec.translated){el.setAttribute(a,rec.orig);byAttr.delete(a);return}
     if(rec)byAttr.delete(a);
     const v=trText(cur);if(v!==cur)el.setAttribute(a,v)}})});
  // document title lives outside body scope
  if(LANG==='bn'){
   if(_origTitle===null||document.title!==_bnTitle){
    const v=trText(document.title);
    if(v!==document.title){_origTitle=document.title;_bnTitle=v;document.title=v}}
  }else if(_origTitle!==null&&document.title===_bnTitle){
   document.title=_origTitle;_origTitle=_bnTitle=null}
  const b=document.querySelector('#langbtn');
  if(b){const bt=LANG==='bn'?'EN':'বাংলা';if(b.textContent!==bt)b.textContent=bt;
   b.title=LANG==='bn'?'Switch to English':'বাংলায় দেখুন';
   b.setAttribute('aria-label',b.title)}
  document.documentElement.lang=LANG==='bn'?'bn':'en';
 }finally{_applyingLang=false}}
function toggleLang(){
 LANG=LANG==='bn'?'en':'bn';
 try{localStorage.setItem('mindlegal-lang',LANG)}catch(e){}
 render();applyLang(document.body);
 toast(LANG==='bn'?'বাংলা চালু হয়েছে':'English on')}
const _renderLang=render;
render=function(){_renderLang();applyLang(document.body)};
new MutationObserver(ms=>{if(_applyingLang)return;if(ms.every(m=>m.target.closest&&m.target.closest('#langbtn')))return;applyLang(document.body)})
 .observe(document.body,{childList:true,subtree:true});


/* ===== Retainer ledger, case health, deadlines ===== */
(function(){
const css=document.createElement('style');css.textContent=`
.pill.crit{background:#fde8d7;color:#9a4a00}
[data-theme="dark"] .pill.crit{background:#4a2c10;color:#ffb26b}
.health-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:middle}
.health-dot.healthy{background:#0e8a5f}.health-dot.watch{background:#d99a06}
.health-dot.atrisk{background:#e06c00}.health-dot.critical{background:#c92a2a}
.rhd-score{font-size:26px;font-weight:800;line-height:1}
.rhd-reasons{margin:8px 0 0;padding-left:18px}.rhd-reasons li{margin:3px 0}
.rhd-form{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.rhd-form input{flex:1 1 150px}.rhd-form input[type="date"]{flex:0 1 165px}
.ret-balance{font-size:24px;font-weight:800}`;
document.head.appendChild(css);

/* ---- migration defaults + seeded demo data ---- */
function ensureRHD(){
 const t=todayISO();
 const seedRet={c1:25000,c2:60000,c3:10000};
 DB.clients.forEach(c=>{
  if(!c.retainer){
   const opening=seedRet[c.id]||0;
   c.retainer={balance:opening,entries:opening?[{id:'ret-open-'+c.id,date:addDays(t,-10),
    type:'deposit',amount:opening,method:'bank',ref:'Opening retainer',caseId:'',invoiceId:''}]:[]};
  }
  if(!Array.isArray(c.retainer.entries))c.retainer.entries=[];
  if(typeof c.retainer.balance!=='number')
   c.retainer.balance=Math.max(0,c.retainer.entries.reduce((s,e)=>
    s+(e.type==='deposit'?+e.amount||0:-(+e.amount||0)),0));
 });
 const seedDl={
  k1:[{id:'dl-k1-1',label:'Prepare paper book copies',date:addDays(t,1),done:false}],
  k2:[{id:'dl-k2-1',label:'File witness list',date:addDays(t,-2),done:false}],
  k3:[{id:'dl-k3-1',label:'Mention for fixing a date',date:addDays(t,14),done:false}],
  k4:[{id:'dl-k4-1',label:'Collect bank statement',date:addDays(t,5),done:false}]};
 DB.cases.forEach(k=>{if(!Array.isArray(k.deadlines))k.deadlines=seedDl[k.id]||[]});
}
const _ensureDataRHD=ensureData;
ensureData=function(){_ensureDataRHD();ensureRHD()};
ensureRHD();

/* ---- case health (client-side mirror of backend legal-logic) ---- */
function caseHealth(k){
 if(!k)return{score:0,grade:'Critical',cls:'critical',reasons:['Case not found']};
 if(k.status==='Disposed')return{score:100,grade:'Healthy',cls:'healthy',reasons:['Disposed — closed']};
 const t=todayISO();let score=100;const reasons=[];
 const missing=(k.checklist||[]).filter(d=>!d.done);
 if(missing.length){score-=Math.min(32,missing.length*8);
  reasons.push(missing.length+' document(s) missing: '+missing.map(d=>d.name).join(', '))}
 if(!k.next){score-=25;reasons.push('No next hearing date')}
 else if(k.next<t){score-=20;reasons.push('Next date '+fmt(k.next)+' is in the past')}
 if(canFees()){const due=caseDue(k);
  if(due>0){const share=k.feeAgreed?due/k.feeAgreed:1;
   score-=Math.max(4,Math.min(20,Math.round(share*20)));
   reasons.push('Fee due '+money(due)+' of '+money(k.feeAgreed))}}
 const last=(DB.activity||[]).filter(a=>a.case===k.id).map(a=>a.at).sort().pop();
 const staleDays=last?Math.floor((new Date(t)-new Date(last))/864e5):999;
 if(staleDays>14){score-=15;reasons.push(last?'No activity for '+staleDays+' days':'No activity logged yet')}
 else if(staleDays>7){score-=8;reasons.push('Last activity '+staleDays+' days ago')}
 if(!k.handler){score-=15;reasons.push('No counsel assigned')}
 const overdue=(k.deadlines||[]).filter(d=>!d.done&&d.date<t);
 if(overdue.length){score-=Math.min(20,overdue.length*10);
  reasons.push(overdue.length+' deadline(s) overdue: '+overdue.map(d=>d.label).join(', '))}
 score=Math.max(0,Math.min(100,Math.round(score)));
 const grade=score>=85?'Healthy':score>=65?'Watch':score>=40?'At risk':'Critical';
 const cls=score>=85?'healthy':score>=65?'watch':score>=40?'atrisk':'critical';
 return{score,grade,cls,reasons:reasons.length?reasons:['All clear — documents, date, fee and activity in order']};
}
window.caseHealth=caseHealth;
const healthDot=k=>{const h=caseHealth(k);
 return `<span class="health-dot ${h.cls}" title="Health ${h.score}/100 — ${esc(h.grade)}"></span><b>${h.score}</b>`};

/* ---- deadlines ---- */
function deadlineLevel(d){
 if(d.done)return['done','grey'];
 const t=todayISO();
 if(d.date<t)return['overdue','bad'];
 if(d.date<=addDays(t,2))return['critical','crit'];
 if(d.date<=addDays(t,7))return['warn','warn'];
 return['ok','ok'];
}
window.deadlineLevel=deadlineLevel;
function deadlinesCard(k){
 const list=(k.deadlines||[]).slice().sort((a,b)=>(a.done-b.done)||a.date.localeCompare(b.date));
 return `<div class="card" id="case-deadlines" style="box-shadow:none;margin-top:16px">
 <h3>Deadlines</h3>
 <div class="list" style="margin-top:10px">${list.map(d=>{const[lvl,cls]=deadlineLevel(d);
  return `<div class="item"><div><b style="${d.done?'text-decoration:line-through':''}">${esc(d.label)}</b>
  <div class="mut">${fmt(d.date)}${d.done&&d.doneAt?' · done '+fmt(d.doneAt):''}</div></div>
  <span class="sp"></span><span class="pill ${cls}">${lvl}</span>
  ${d.done?'':`<button class="btn ghost small" onclick="deadlineDone('${k.id}','${d.id}')">Mark done</button>`}</div>`}).join('')
  ||'<div class="empty">No deadlines yet — add limitation / filing dates below.</div>'}</div>
 <div class="rhd-form">
  <input id="dl-label" placeholder="Deadline — e.g. File written statement" aria-label="Deadline label">
  <input id="dl-date" type="date" value="${addDays(todayISO(),7)}" aria-label="Deadline date">
  <button class="btn small" onclick="deadlineAdd('${k.id}')">+ Add deadline</button></div></div>`;
}
window.deadlineAdd=function(caseId){const k=caseById(caseId);if(!k)return;ensureRHD();
 const label=($('#dl-label')||{}).value?.trim(),date=($('#dl-date')||{}).value;
 if(!label){toast('Write the deadline label');return}
 if(!date){toast('Pick the deadline date');return}
 k.deadlines.push({id:'dl'+Date.now(),label,date,done:false});
 logActivity('Added deadline: '+label+' — '+fmt(date),k.id,k.client);
 save();render();caseDetail(k.id);toast('Deadline added — '+fmt(date))};
window.deadlineDone=function(caseId,dlId){const k=caseById(caseId);if(!k)return;ensureRHD();
 const d=(k.deadlines||[]).find(x=>x.id===dlId);if(!d||d.done)return;
 d.done=true;d.doneAt=todayISO();
 logActivity('Deadline done: '+d.label,k.id,k.client);
 save();render();
 if($('#drawerwrap').style.display==='block')caseDetail(k.id);
 toast('Deadline marked done')};

/* ---- health card in case drawer ---- */
function healthCard(k){const h=caseHealth(k);
 return `<div class="card" id="case-health" style="box-shadow:none;margin-top:16px">
 <div class="row"><h3 style="margin:0">Case health</h3><span class="sp"></span>
 <span class="pill ${h.cls==='healthy'?'ok':h.cls==='watch'?'warn':h.cls==='atrisk'?'crit':'bad'}">${esc(h.grade)}</span></div>
 <div class="row" style="margin-top:10px;align-items:center">
 <span class="health-dot ${h.cls}"></span><span class="rhd-score">${h.score}</span>
 <span class="mut">/ 100</span></div>
 <div class="fee-bar" style="margin-top:10px"><i style="width:${h.score}%"></i></div>
 <ul class="rhd-reasons">${h.reasons.map(r=>`<li>${esc(r)}</li>`).join('')}</ul></div>`;
}
const _caseDetailRHD=caseDetail;
caseDetail=function(id){_caseDetailRHD(id);const k=caseById(id);if(!k)return;ensureRHD();
 const d=$('#drawer');if(!d)return;
 if(!d.querySelector('#case-health')){
  const wrap=document.createElement('div');wrap.innerHTML=healthCard(k);
  const chk=[...d.querySelectorAll('h3')].find(h=>h.textContent.trim()==='Document checklist');
  if(chk)d.insertBefore(wrap.firstElementChild,chk);else d.appendChild(wrap.firstElementChild);
 }
 if(!d.querySelector('#case-deadlines')){
  const wrap=document.createElement('div');wrap.innerHTML=deadlinesCard(k);
  const act=[...d.querySelectorAll('h3')].find(h=>h.textContent.trim()==='Activity log');
  if(act)d.insertBefore(wrap.firstElementChild,act);else d.appendChild(wrap.firstElementChild);
 }
};

/* ---- One View health column ---- */
const _commandRHD=VIEWS.command;
VIEWS.command=function(){ensureRHD();let html=_commandRHD();
 html=html.replace('<th>Notify</th>','<th>Health</th><th>Notify</th>');
 html=html.replace('colspan="8"','colspan="9"');
 html=html.replace(/<td><button class="btn ghost small" onclick="event\.stopPropagation\(\);notifyComposer\('[^']*','([^']*)'\)">Send<\/button><\/td>/g,
  (m,id)=>{const k=caseById(id);return `<td class="health-cell">${k?healthDot(k):'—'}</td>`+m});
 return html};

/* ---- Today: deadlines needing attention ---- */
const _todayRHD=VIEWS.today;
VIEWS.today=function(){ensureRHD();const t=todayISO();
 const items=[];
 DB.cases.filter(k=>k.status==='Running').forEach(k=>(k.deadlines||[])
  .filter(d=>!d.done&&d.date<=addDays(t,7))
  .forEach(d=>items.push({k,d})));
 items.sort((a,b)=>a.d.date.localeCompare(b.d.date));
 const section=`<h2>Deadlines needing attention (${items.length})</h2>
 <div class="list" id="deadlines-attention">${items.map(({k,d})=>{const[lvl,cls]=deadlineLevel(d);
  return `<div class="item"><span class="pill ${cls}">${lvl} · ${fmt(d.date)}</span>
  <div><b>${esc(d.label)}</b><div class="mut">${esc(caseLabel(k))} · ${esc(clientName(k.client))} · Counsel ${esc(k.handler||'—')}</div></div>
  <span class="sp"></span>
  <button class="btn ghost small" onclick="caseDetail('${k.id}')">Open case</button>
  <button class="btn small" onclick="deadlineDone('${k.id}','${d.id}')">Mark done</button></div>`}).join('')
  ||'<div class="empty">No deadlines due in the next 7 days.</div>'}</div>`;
 const html=_todayRHD();
 return html.includes('<h2>Needs you</h2>')
  ?html.replace('<h2>Needs you</h2>',section+'<h2>Needs you</h2>')
  :html+section};

/* ---- retainer ledger in client drawer (Owner-only) ---- */
function retainerSection(c){
 if(!canFees())return `<h3>Retainer (owner-private)</h3>
 <div class="empty">Retainer balance and statement are visible to the Owner only.</div>`;
 ensureRHD();const r=c.retainer;
 const entries=r.entries.slice().reverse();
 return `<div id="retainer-section"><h3>Retainer / client advance</h3>
 <div class="row" style="align-items:center"><span class="mut">Balance held</span>
 <span class="ret-balance" id="retainer-balance">${money(r.balance)}</span><span class="sp"></span>
 <button class="btn small" onclick="retainerForm('${c.id}','deposit')">+ Deposit</button>
 <button class="btn ghost small" onclick="retainerForm('${c.id}','apply')">Apply to invoice</button>
 <button class="btn ghost small" onclick="retainerForm('${c.id}','refund')">Refund</button></div>
 <h4>Statement</h4><div class="list" id="retainer-statement">${entries.map(e=>{
  const sign=e.type==='deposit'?'+':'−';
  const label=e.type==='deposit'?'Deposit':e.type==='apply'?'Applied to invoice':'Refund';
  const k=e.caseId?caseById(e.caseId):null;
  return `<div class="item"><div><b>${sign} ${money(e.amount)}</b> · ${label}
  <div class="mut">${fmt(e.date)} · ${esc(e.method)}${e.ref?' · Ref '+esc(e.ref):''}${k?' · '+esc(caseLabel(k)):''}</div></div>
  <span class="sp"></span><span class="pill ${e.type==='deposit'?'ok':e.type==='apply'?'':'warn'}">${esc(e.type)}</span></div>`}).join('')
  ||'<div class="empty">No retainer movements yet.</div>'}</div></div>`;
}
const _clientDetailRHD=clientDetail;
clientDetail=function(id){_clientDetailRHD(id);
 const c=DB.clients.find(x=>x.id===id);if(!c)return;ensureRHD();
 const d=$('#drawer');if(!d||d.querySelector('#retainer-section')||
  [...d.querySelectorAll('h3')].some(h=>h.textContent.trim()==='Retainer (owner-private)'))return;
 const wrap=document.createElement('div');wrap.innerHTML=retainerSection(c);
 const tl=[...d.querySelectorAll('h3')].find(h=>h.textContent.trim()==='Client timeline');
 if(tl)d.insertBefore(wrap.firstElementChild,tl);else d.appendChild(wrap.firstElementChild);
};
window.retainerForm=function(clientId,kind){
 if(!canFees()){toast('Retainer is owner-only');return}
 const c=DB.clients.find(x=>x.id===clientId);if(!c)return;ensureRHD();
 const r=c.retainer;
 const openInvoices=[];
 if(kind==='apply')DB.cases.filter(k=>k.client===clientId).forEach(k=>{
  ensureBillingCase(k);
  (k.invoices||[]).forEach(inv=>{const out=Math.max(0,inv.amount-invoicePaid(k,inv.id));
   if(out>0)openInvoices.push({k,inv,out})})});
 if(kind==='apply'&&!openInvoices.length){toast('No open invoice for this client — create one from a case first');return}
 if(kind!=='deposit'&&r.balance<=0){toast('Retainer balance is zero');return}
 const title=kind==='deposit'?'Retainer deposit':kind==='apply'?'Apply retainer to invoice':'Retainer refund';
 const cap=kind==='apply'?Math.min(r.balance,openInvoices[0].out):kind==='refund'?r.balance:'';
 $('#dlg2body').innerHTML=`<h2>${title}</h2>
 <p class="mut">${esc(c.name)} · Balance held <b>${money(r.balance)}</b></p>
 <form id="retform" style="padding:0">
 ${kind==='apply'?`<label class="full">Invoice<select id="ret-invoice">
  ${openInvoices.map(({k,inv,out})=>`<option value="${k.id}|${inv.id}" data-out="${out}">${esc(inv.number)} — ${esc(caseLabel(k))} · outstanding ${money(out)}</option>`).join('')}
  </select></label>`:''}
 <label class="full">Amount (৳)<input id="ret-amount" type="number" min="1" required value="${cap}"></label>
 ${kind==='apply'?'':`<label>Method<select id="ret-method">
  <option value="cash">Cash</option><option value="bank">Bank</option><option value="cheque">Cheque</option></select></label>`}
 <label>Date<input id="ret-date" type="date" value="${todayISO()}"></label>
 <label class="full">Reference<input id="ret-ref" placeholder="Cheque no. / bank name / receipt ref"></label>
 <p class="mut full">${kind==='deposit'?'Advance held for this client — apply it to invoices later.'
  :kind==='apply'?'Creates a payment on the invoice from the retainer balance. Balance can never go below zero.'
  :'Returns part of the advance to the client. Cannot exceed the balance held.'}</p>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button>
 <button class="btn">Save</button></div></form>`;
 if(kind==='apply'){const sel=$('#ret-invoice');
  sel.onchange=()=>{$('#ret-amount').value=Math.min(r.balance,+sel.selectedOptions[0].dataset.out)}}
 $('#retform').onsubmit=e=>{e.preventDefault();
  const amount=Math.round(+$('#ret-amount').value),date=$('#ret-date').value||todayISO(),
        ref=$('#ret-ref').value.trim();
  if(!(amount>0)){toast('Enter an amount above zero');return}
  if(kind==='deposit'){
   const method=$('#ret-method').value;
   r.balance+=amount;
   r.entries.push({id:'ret'+Date.now(),date,type:'deposit',amount,method,ref,caseId:'',invoiceId:''});
   logActivity('Retainer deposit recorded via '+method,'',c.id);
   toast('Retainer deposit recorded — balance '+money(r.balance));
  }else if(kind==='refund'){
   if(amount>r.balance){toast('Refund blocked — balance held is '+money(r.balance));return}
   const method=$('#ret-method').value;
   r.balance-=amount;
   r.entries.push({id:'ret'+Date.now(),date,type:'refund',amount,method,ref,caseId:'',invoiceId:''});
   logActivity('Retainer refund recorded via '+method,'',c.id);
   toast('Retainer refunded — balance '+money(r.balance));
  }else{
   const[caseId,invoiceId]=$('#ret-invoice').value.split('|');
   const k=caseById(caseId);if(!k)return;ensureBillingCase(k);
   const inv=(k.invoices||[]).find(x=>x.id===invoiceId);if(!inv)return;
   const out=Math.max(0,inv.amount-invoicePaid(k,inv.id));
   if(amount>r.balance){toast('Apply blocked — retainer balance is '+money(r.balance));return}
   if(amount>out){toast('Apply blocked — invoice outstanding is '+money(out));return}
   r.balance-=amount;
   k.payments.push({id:'pay'+Date.now(),date,amount,method:'retainer',
    ref:ref||'Retainer applied to '+inv.number,invoiceId:inv.id});
   k.feeReceived=billTotals(k).paid;
   r.entries.push({id:'ret'+Date.now(),date,type:'apply',amount,method:'retainer',
    ref:ref||inv.number,caseId:k.id,invoiceId:inv.id});
   logActivity('Retainer applied to invoice '+inv.number,k.id,c.id);
   toast('Applied '+money(amount)+' to '+inv.number+' — retainer balance '+money(r.balance));
  }
  save();$('#dlg2').close();render();clientDetail(c.id)};
 $('#dlg2').showModal();
};
})();


/* ===== Real-chamber data readiness: backup/restore, entry QA, privacy lock, case brief ===== */
(function(){
const css=document.createElement('style');css.textContent=`
.qa-req{border-left:3px solid var(--violet,#6d28d9)!important}
.qa-invalid{border-color:#c92a2a!important;box-shadow:0 0 0 3px rgba(201,42,42,.18)!important}
.qa-star{color:#c92a2a;font-weight:800}
#qa-warn{display:none;margin:12px 0;padding:11px 13px;border:1px solid #e8b13c;background:#fff8e6;color:#6b4e00;border-radius:10px;font-size:13px;line-height:1.5}
[data-theme="dark"] #qa-warn{background:#3a2d08;color:#ffd98a}
#lockwrap{position:fixed;inset:0;z-index:200;display:none;align-items:center;justify-content:center;background:rgba(8,10,24,.88);backdrop-filter:blur(6px);padding:20px}
.lockcard{background:var(--card,#fff);color:var(--ink,#111);border-radius:18px;padding:30px;width:min(400px,94vw);box-shadow:0 24px 70px rgba(0,0,0,.45);text-align:center}
.lockcard h2{margin:8px 0 4px}.lockcard input{width:100%;margin:14px 0 8px;padding:12px}
.brief-btn-row{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}`;
document.head.appendChild(css);

/* ---------- workspace backup / restore ---------- */
const SETTING_PREFIX='mindlegal-';
function collectSettings(){const out={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
 if(k&&k.startsWith(SETTING_PREFIX)&&k!=='mindlegal-autobackup')out[k]=localStorage.getItem(k)}}catch(e){}return out}
function backupObject(){return{app:'MindCRM Legal',kind:'workspace-backup',version:1,
 exportedAt:new Date().toISOString(),db:DB,settings:collectSettings()}}
function downloadJson(name,obj){const text=typeof obj==='string'?obj:JSON.stringify(obj,null,2);
 window.__lastBackupJson=text;
 try{const a=document.createElement('a');
  if(window.URL&&URL.createObjectURL){a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
   a.download=name;document.body.appendChild(a);a.click();a.remove();
   setTimeout(()=>{try{URL.revokeObjectURL(a.href)}catch(e){}},800)}
  else{a.href='data:application/json;charset=utf-8,'+encodeURIComponent(text);a.download=name;
   document.body.appendChild(a);a.click();a.remove()}
 }catch(e){/* download blocked: JSON still available via __lastBackupJson */}
 return text}
function stamp(){return new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}
window.exportWorkspace=function(){const text=downloadJson('mindcrm-legal-backup-'+stamp()+'.json',backupObject());
 try{localStorage.setItem('mindlegal-last-backup-at',new Date().toISOString())}catch(e){}
 toast('Backup downloaded — contains confidential chamber data, store encrypted, never share publicly');return text};
const DB_ARRAYS=['clients','cases','matters','orders','tasks','docs','files','team','activity','notifications','holidays','confirmQueue','notices','clientLinks','savedViews'];
function validateWorkspaceBackup(obj){const errors=[];
 if(!obj||typeof obj!=='object'||Array.isArray(obj))return{ok:false,errors:['File is not a workspace backup object']};
 const db=obj.db&&typeof obj.db==='object'?obj.db:obj;
 if(obj.kind&&obj.kind!=='workspace-backup')errors.push('Unknown backup kind: '+obj.kind);
 ['clients','cases'].forEach(k=>{if(!Array.isArray(db[k]))errors.push('Missing '+k+' list')});
 DB_ARRAYS.forEach(k=>{if(db[k]!==undefined&&!Array.isArray(db[k]))errors.push(k+' must be a list')});
 if(Array.isArray(db.clients))db.clients.forEach((c,i)=>{if(!c||typeof c!=='object'||!c.name)errors.push('Client #'+(i+1)+' has no name')});
 if(Array.isArray(db.cases))db.cases.forEach((k,i)=>{if(!k||typeof k!=='object'||(!k.type&&!k.no))errors.push('Case #'+(i+1)+' has no type/number')});
 const settings=(obj.settings&&typeof obj.settings==='object'&&!Array.isArray(obj.settings))?obj.settings:{};
 return{ok:!errors.length,errors,db,settings}}
window.validateWorkspaceBackup=validateWorkspaceBackup;
function normalizeDb(db){DB_ARRAYS.forEach(k=>{if(!Array.isArray(db[k]))db[k]=[]});
 if(!db.team.length)db.team=[{name:'Owner (Advocate)',role:'Owner'},{name:'Junior — Tanvir',role:'Junior'},{name:'Clerk — Mamun',role:'Clerk'}];
 db.clients.forEach(c=>{c.id=c.id||'c'+Math.random().toString(36).slice(2,9);c.phone=c.phone||'';c.email=c.email||'';c.pref=c.pref||'WhatsApp';c.type=c.type||'Individual'});
 db.cases.forEach(k=>{k.id=k.id||'k'+Math.random().toString(36).slice(2,9);k.status=k.status||'Running';
  k.handler=k.handler||'Owner (Advocate)';k.locker=k.locker||'Locker A · Folder —';
  k.nextAction=k.nextAction||'Review file and set next step';
  k.feeAgreed=+k.feeAgreed||0;k.feeReceived=+k.feeReceived||0;
  if(!Array.isArray(k.checklist))k.checklist=[['Vakalatnama',false],['Petition / Plaint',false],['Affidavit',false],['Order copy',false],['Judgment',false],['Fee receipt',k.feeReceived>0]].map(([name,done])=>({name,done}))});
 return db}
window.restoreWorkspaceData=function(obj,opts){opts=opts||{};
 const v=validateWorkspaceBackup(obj);
 if(!v.ok){toast('Restore blocked — invalid backup: '+v.errors[0]);return false}
 const summary=v.db.clients.length+' client(s), '+v.db.cases.length+' case(s)';
 if(!opts.skipConfirm&&!confirm('Restore this backup ('+summary+')?\n\nYour current workspace will be auto-backed-up first, then replaced.'))return false;
 /* auto-backup current workspace first: download + local copy */
 const auto=JSON.stringify(backupObject(),null,2);
 try{localStorage.setItem('mindlegal-autobackup',auto)}catch(e){}
 if(!opts.skipAutoDownload)downloadJson('mindcrm-legal-autobackup-before-restore-'+stamp()+'.json',auto);
 DB=normalizeDb(JSON.parse(JSON.stringify(v.db)));
 Object.entries(v.settings).forEach(([k,val])=>{if(k.startsWith(SETTING_PREFIX)&&typeof val==='string'){
  try{localStorage.setItem(k,val)}catch(e){}}});
 logActivity('Workspace restored from backup ('+summary+')','','');
 save();closeDrawer();page='command';render();
 toast('Workspace restored — '+summary+'. Previous data auto-backed-up.');
 return true};
window.importWorkspaceFile=function(input){const f=input&&input.files&&input.files[0];if(!f)return;
 if(f.size>15*1024*1024){toast('Backup file too large (max 15 MB)');input.value='';return}
 const reader=new FileReader();
 reader.onload=()=>{try{window.restoreWorkspaceData(JSON.parse(String(reader.result)))}
  catch(e){toast('Restore failed — not valid JSON: '+e.message)}input.value=''};
 reader.onerror=()=>{toast('Could not read that file');input.value=''};
 reader.readAsText(f)};

/* ---------- data-entry QA: duplicates, required, BD phone ---------- */
const normName=s=>String(s||'').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu,' ').replace(/\s+/g,' ').trim();
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;
 let prev=Array.from({length:n+1},(_,i)=>i);
 for(let i=1;i<=m;i++){const cur=[i];for(let j=1;j<=n;j++)
  cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}
 return prev[n]}
function nameSimilar(a,b){const x=normName(a),y=normName(b);if(!x||!y)return false;
 if(x===y||x.includes(y)||y.includes(x))return true;
 const xt=new Set(x.split(' ')),yt=new Set(y.split(' '));
 const shared=[...xt].filter(t=>yt.has(t)).length;
 if(shared&&shared/Math.max(xt.size,yt.size)>=0.6)return true;
 return lev(x,y)<=Math.max(1,Math.floor(Math.max(x.length,y.length)*0.18))}
const phoneDigits=s=>String(s||'').replace(/\D/g,'');
const phoneKey=s=>{const d=phoneDigits(s);return d.length>=10?d.slice(-10):d};
window.validBdPhone=function(s){const d=String(s||'').replace(/[\s-]/g,'');
 return /^(\+880|880|0)1[3-9]\d{8}$/.test(d)};
window.qaWarningsClient=function(name,phone){const out=[];
 DB.clients.forEach(c=>{if(name&&nameSimilar(name,c.name))out.push('Possible duplicate client: “'+c.name+'”'+(c.phone?' · '+c.phone:''));
  else if(phone&&phoneKey(phone).length===10&&phoneKey(phone)===phoneKey(c.phone))
   out.push('Phone already on file for client “'+c.name+'”')});
 if(phone&&String(phone).trim()&&!window.validBdPhone(phone))
  out.push('Phone does not look like a Bangladesh mobile (01XXXXXXXXX) — check digits before saving');
 return out};
window.qaWarningsCase=function(d){const out=[];d=d||{};
 DB.cases.forEach(k=>{
  const sameNo=normName(d.no)&&normName(d.no)===normName(k.no)&&String(d.year||'')===String(k.year||'');
  if(sameNo&&(normName(d.type)===normName(k.type)||d.court===k.court))
   out.push('Possible duplicate case: '+caseLabel(k)+' — '+k.petitioner+' vs '+k.respondent+' ('+(COURTS[k.court]||k.court)+')');
  else if(d.petitioner&&d.respondent&&nameSimilar(d.petitioner,k.petitioner)&&nameSimilar(d.respondent,k.respondent))
   out.push('Same parties as existing case '+caseLabel(k)+' — check it is not already registered')});
 return out};
const _openFormQA=openForm;
openForm=function(kind){_openFormQA(kind);
 const form=$('#form');if(!form)return;
 form.querySelectorAll('[required]').forEach(el=>{el.classList.add('qa-req');
  const lab=el.closest('label');
  if(lab&&!lab.querySelector('.qa-star')){const s=document.createElement('span');
   s.className='qa-star';s.textContent=' *';lab.insertBefore(s,el)}});
 const warn=document.createElement('div');warn.id='qa-warn';warn.setAttribute('role','alert');
 const foot=form.querySelector('.formfoot');if(foot)form.insertBefore(warn,foot);else form.appendChild(warn);
 const compute=()=>{const d=Object.fromEntries(new FormData(form));
  if(kind==='client')return window.qaWarningsClient(d.name,d.phone);
  if(kind==='case')return window.qaWarningsCase(d);
  return[]};
 const paint=()=>{const w=compute();
  warn.style.display=w.length?'block':'none';
  warn.innerHTML=w.length?'<b>⚠ Check before saving</b><br>'+w.map(esc).join('<br>'):'';
  return w};
 form.addEventListener('input',e=>{delete form.dataset.qaConfirmed;
  if(e.target.classList)e.target.classList.remove('qa-invalid');paint()});
 paint();
 const origSubmit=form.onsubmit;
 form.onsubmit=e=>{let bad=null;
  form.querySelectorAll('[required]').forEach(el=>{const empty=!String(el.value||'').trim();
   el.classList.toggle('qa-invalid',empty);if(empty&&!bad)bad=el});
  if(bad){e.preventDefault();bad.focus();toast('Required field missing — highlighted in red');return}
  const w=paint();
  if(w.length&&form.dataset.qaConfirmed!=='1'){e.preventDefault();
   form.dataset.qaConfirmed='1';
   const btn=form.querySelector('.formfoot .btn:not(.ghost)');
   if(btn)btn.textContent='Save anyway';
   toast('Possible duplicate / phone issue — review, then Save anyway');return}
  if(origSubmit)origSubmit(e)}};

/* ---------- privacy lock + auto-lock ---------- */
let locked=false,idleMs=15*60*1000,idleTimer=null;
const hashPass=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return 'h'+h.toString(16)};
const _doLoginLock=doLogin;
doLogin=function(){const p=($('#loginpass')||{}).value||'';_doLoginLock();
 if(SESSION){try{sessionStorage.setItem('mindlegal-lock-hash',hashPass(p))}catch(e){}resetIdle()}};
function autoLockOn(){try{return localStorage.getItem('mindlegal-autolock')!=='0'}catch(e){return true}}
window.setAutoLock=function(on){try{localStorage.setItem('mindlegal-autolock',on?'1':'0')}catch(e){}
 resetIdle();toast(on?'Auto-lock on — locks after 15 minutes idle':'Auto-lock off')};
window.setIdleLockMs=function(ms){idleMs=Math.max(200,ms|0);resetIdle()};
function resetIdle(){if(idleTimer)clearTimeout(idleTimer);
 if(SESSION&&!locked&&autoLockOn())idleTimer=setTimeout(()=>window.lockWorkspace(true),idleMs)}
['pointerdown','keydown','touchstart'].forEach(ev=>
 document.addEventListener(ev,()=>{if(!locked)resetIdle()},{passive:true}));
const lockWrap=document.createElement('div');lockWrap.id='lockwrap';
lockWrap.innerHTML=`<div class="lockcard"><div style="font-size:38px">🔒</div>
 <h2>Workspace locked</h2><div class="mut" id="lock-who"></div>
 <input id="lockpass" type="password" placeholder="Enter your password to unlock" autocomplete="current-password">
 <div class="loginerr" id="lockerr"></div>
 <button class="btn" id="unlockbtn" style="width:100%;padding:12px">Unlock</button>
 <p class="mut" style="font-size:12px;margin:12px 0 0">Session kept — no data is lost. Sign out from the sidebar if someone else needs the chamber.</p></div>`;
document.body.appendChild(lockWrap);
window.lockWorkspace=function(auto){if(!SESSION||locked)return;locked=true;
 closeDrawer();['#dlg','#dlg2'].forEach(s=>{const d=$(s);if(d&&d.open)d.close()});
 const who=$('#lock-who');if(who)who.textContent=(SESSION.name||'')+' · '+(SESSION.role||'')+(auto?' · locked after idle':'');
 $('#lockpass').value='';$('#lockerr').textContent='';
 lockWrap.style.display='flex';setTimeout(()=>{try{$('#lockpass').focus()}catch(e){}},30)};
window.unlockWorkspace=function(){const p=$('#lockpass').value||'';
 let stored=null;try{stored=sessionStorage.getItem('mindlegal-lock-hash')}catch(e){}
 const ok=stored?hashPass(p)===stored:p==='demo1234';
 if(!ok){$('#lockerr').textContent='Wrong password — try again.';return false}
 locked=false;lockWrap.style.display='none';$('#lockpass').value='';resetIdle();
 toast('Welcome back, '+(SESSION?SESSION.name:''));return true};
$('#unlockbtn').addEventListener('click',()=>window.unlockWorkspace());
$('#lockpass').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();window.unlockWorkspace()}});
document.addEventListener('keydown',e=>{if(locked&&!e.target.closest('#lockwrap')){
 e.preventDefault();e.stopPropagation()}},true);
/* header lock button */
(function(){const top=document.querySelector('.top');if(!top||$('#lock-workspace'))return;
 const b=document.createElement('button');b.className='btn ghost';b.id='lock-workspace';
 b.title='Lock workspace';b.setAttribute('aria-label','Lock workspace');b.textContent='🔒 Lock';
 b.onclick=()=>window.lockWorkspace(false);
 const theme=$('#themebtn');if(theme)theme.parentNode.insertBefore(b,theme.nextSibling);else top.appendChild(b)})();

/* ---------- Chamber page: backup + privacy card ---------- */
const _chamberView=VIEWS.chamber;
VIEWS.chamber=function(){let last='';try{last=localStorage.getItem('mindlegal-last-backup-at')||''}catch(e){}
 const card=`<div class="card" id="data-safety" style="margin-bottom:16px">
 <h3 style="margin-top:0">🛡 Data safety — backup, restore &amp; privacy</h3>
 <p class="mut">Real chamber data lives in this browser. Export a backup after data entry, and before changing device or clearing browser data. Restore auto-backs-up the current workspace first. <b>Backup files contain confidential client/case/fee data — store encrypted, never email or share publicly.</b></p>
 <div class="row" style="flex-wrap:wrap;gap:8px">
  <button class="btn small" id="export-workspace" onclick="exportWorkspace()">⬇ Export backup (JSON)</button>
  <label class="btn ghost small" style="cursor:pointer">⬆ Import / restore<input type="file" id="import-workspace-file" accept=".json,application/json" style="display:none" onchange="importWorkspaceFile(this)"></label>
  <button class="btn ghost small" onclick="lockWorkspace(false)">🔒 Lock now</button>
  <label style="display:flex;align-items:center;gap:7px;font-weight:600"><input type="checkbox" id="autolock-toggle" style="width:auto" ${autoLockOn()?'checked':''} onchange="setAutoLock(this.checked)"> Auto-lock after 15 min idle</label>
 </div>
 <p class="mut" style="margin-bottom:0">${last?'Last backup exported: '+esc(last.slice(0,16).replace('T',' ')):'No backup exported yet from this browser.'} · ${DB.clients.length} clients · ${DB.cases.length} cases in workspace</p></div>`;
 return card+_chamberView()};

/* ---------- case brief print ---------- */
window.printCaseBrief=function(id){const k=caseById(id);if(!k)return;
 const bn=(typeof LANG!=='undefined'&&LANG==='bn');
 const L=bn?{title:'মামলার সারসংক্ষেপ',facts:'মামলার তথ্য',ready:'প্রস্তুত নথি',missing:'অনুপস্থিত নথি',
   steps:'পরবর্তী করণীয়',fee:'ফি অবস্থা',activity:'সাম্প্রতিক কার্যক্রম',none:'—',client:'মক্কেল',
   court:'আদালত / বেঞ্চ',next:'পরবর্তী তারিখ',counsel:'দায়িত্বপ্রাপ্ত',locker:'ফাইলের স্থান',
   agreed:'সম্মত ফি',received:'প্রাপ্ত',due:'বকেয়া',
   note:'এই সারসংক্ষেপ ওয়ার্কস্পেসের নথি থেকে তৈরি। আদালতে যাওয়ার আগে সরকারি কার্যতালিকা ও আদেশপত্র যাচাই করুন।'}
  :{title:'Case brief',facts:'Facts',ready:'Documents ready',missing:'Documents missing',
   steps:'Next steps',fee:'Fee status',activity:'Recent activity',none:'—',client:'Client',
   court:'Court / Bench',next:'Next date',counsel:'Counsel',locker:'File folder / locker',
   agreed:'Fee agreed',received:'Received',due:'Outstanding',
   note:'Generated from workspace records. Verify the official cause list and order sheet before court.'};
 const labels=PARTIES[k.court]||['Party A','Party B'];
 const ready=(k.checklist||[]).filter(d=>d.done),missing=(k.checklist||[]).filter(d=>!d.done);
 const docs=DB.docs.filter(d=>d.case===id),orders=DB.orders.filter(o=>o.case===id);
 const tasks=DB.tasks.filter(x=>x.case===id&&x.status!=='Done');
 const deadlines=(k.deadlines||[]).filter(d=>!d.done);
 const acts=DB.activity.filter(a=>a.case===id).slice(-5).reverse();
 const c=DB.clients.find(x=>x.id===k.client);
 const row=(a,b)=>`<div class="print-row"><b>${esc(a)}:</b> ${b}</div>`;
 const list=(xs,f)=>xs.length?xs.map(f).join(''):`<div class="print-row">${L.none}</div>`;
 const html=printHead(L.title+' — '+caseLabel(k),(COURTS[k.court]||k.court)+' · '+(k.status||''))+
  `<h3>${L.facts}</h3>`+
  row(labels[0],esc(k.petitioner||L.none))+row(labels[1],esc(k.respondent||L.none))+
  row(L.client,esc(clientName(k.client))+(c&&c.phone?' · '+esc(c.phone):'')+' · '+(bn?'আমরা পক্ষে':'we appear for')+' '+esc(k.side||L.none))+
  row(L.court,esc(k.bench||L.none)+(k.district?' · '+esc(k.district):'')+(k.section?' · '+esc(k.section):''))+
  row(bn?'দায়ের':'Filed',fmt(k.filed))+
  row(L.next,(k.next?fmt(k.next):L.none)+(k.purpose?' · '+esc(k.purpose):''))+
  row(L.handler,esc(k.handler||L.none))+row(L.locker,esc(k.locker||L.none))+
  (k.oppAdv?row(bn?'বিপক্ষের আইনজীবী':'Opposite advocate',esc(k.oppAdv)):'')+
  (orders.length?row(bn?'চলমান আদেশ':'Live orders',orders.map(o=>esc(o.type)+' ('+(bn?'মেয়াদ':'expires')+' '+fmt(o.expires)+')').join('; ')):'')+
  `<h3>${L.ready} (${ready.length})</h3>`+list(ready,d=>row('✓',esc(d.name)))+
  (docs.length?list(docs,d=>row('▤',esc(d.title)+' · '+esc(d.place||d.link||''))):'')+
  `<h3>${L.missing} (${missing.length})</h3>`+list(missing,d=>row('✗',esc(d.name)))+
  `<h3>${L.steps}</h3>`+row('→',esc(k.nextAction||L.none))+
  list(tasks,x=>row('•',esc(x.title)+' · '+esc(x.assignee||'')+' · '+fmt(x.due)))+
  list(deadlines,d=>row('⏳',esc(d.label)+' · '+fmt(d.date)))+
  (canFees()?`<h3>${L.fee}</h3>`+row(L.agreed,money(k.feeAgreed))+row(L.received,money(k.feeReceived))+row(L.due,'<b>'+money(caseDue(k))+'</b>'):'')+
  `<h3>${L.activity}</h3>`+list(acts,a=>row(fmt(a.at),esc(a.actor)+' — '+esc(a.action)))+
  `<p class="mut" style="margin-top:16px">${L.note}</p>`;
 window.__lastCaseBriefHtml=html;
 printSection(html);return html};
const _caseDetailBrief=caseDetail;
caseDetail=function(id){_caseDetailBrief(id);const k=caseById(id);if(!k)return;
 const d=$('#drawer');if(!d||d.querySelector('#case-brief-btn'))return;
 const row=document.createElement('div');row.className='brief-btn-row';
 row.innerHTML=`<button class="btn small" id="case-brief-btn" onclick="printCaseBrief('${k.id}')">🖨 Case Brief</button>`;
 const h2=d.querySelector('h2');
 if(h2&&h2.nextSibling)d.insertBefore(row,h2.nextSibling);else d.appendChild(row)};
resetIdle();
})();


/* ===== Showcase fix 2026-12-15: scroll lock, no overlap/flicker, every row clickable ===== */
(function(){
/* --- detail popups for non-case entities --- */
function detailPopup(title,rows,foot){
 const d=document.querySelector('#dlg2'),b=document.querySelector('#dlg2body');if(!d||!b)return;
 b.innerHTML=`<div class="row"><h2 style="margin:0">${esc(title)}</h2><span class="sp"></span>`+
  `<button class="btn ghost small" onclick="document.querySelector('#dlg2').close()">Close</button></div>`+
  `<dl class="kv">${rows.filter(r=>r[1]!==''&&r[1]!=null).map(r=>`<dt>${esc(r[0])}</dt><dd>${r[1]}</dd>`).join('')}</dl>`+(foot||'');
 if(!d.open)d.showModal();syncScrollLock()}
window.taskDetail=function(id){const x=DB.tasks.find(t=>t.id===id);if(!x)return;
 const k=x.case?caseById(x.case):null;
 detailPopup('Task — '+x.title,[['Assignee',esc(x.assignee||'—')],['Due',fmt(x.due)],
  ['Status',esc(x.status)],['Case',k?esc(caseLabel(k)):'—']],
  `<div class="row">${k?`<button class="btn small" onclick="document.querySelector('#dlg2').close();caseDetail('${k.id}')">Open case</button>`:''}`+
  `<button class="btn ghost small" onclick="document.querySelector('#dlg2').close();page='work';render()">Open Work</button></div>`)};
window.matterDetail=function(id){const m=DB.matters.find(t=>t.id===id);if(!m)return;
 detailPopup('Matter — '+m.title,[['Client',esc(clientName(m.client))],['Opposite party',esc(m.opposite||'—')],
  ['Nature',esc(m.nature||'—')],['Status',esc(m.status)],['Opened',fmt(m.opened)]],
  `<div class="row"><button class="btn small" onclick="document.querySelector('#dlg2').close();clientDetail('${m.client}')">View client</button>`+
  (m.status!=='Filed'?`<button class="btn ghost small" onclick="document.querySelector('#dlg2').close();fileMatter('${m.id}')">File as case</button>`:'')+`</div>`)};
window.memberDetail=function(name){const m=DB.team.find(t=>t.name===name);if(!m)return;
 const ks=DB.cases.filter(k=>k.handler===name),ts=DB.tasks.filter(x=>x.assignee===name);
 detailPopup(m.name,[['Role',esc(m.role||'—')],['Running cases',ks.filter(k=>k.status==='Running').length],
  ['Open tasks',ts.filter(x=>x.status!=='Done').length],['For review',ts.filter(x=>x.status==='For review').length],
  ['Cases',ks.map(k=>esc(caseLabel(k))).join('<br>')||'—']],
  `<div class="row"><button class="btn small" onclick="document.querySelector('#dlg2').close();page='work';render()">Open Work</button>`+
  `<button class="btn ghost small" onclick="document.querySelector('#dlg2').close();actPerson='${name.replace(/'/g,"\\'")}';page='activity';render()">Activity</button></div>`)};
window.noticeDetail=function(title){const n=DB.notices.find(t=>t.title===title);if(!n)return;
 detailPopup(n.title,[['Source',esc(n.source||'—')],['Date',fmt(n.at)],
  ['Note','Verify on the official Supreme Court list before court.']])};
window.genericDetail=function(title,text){
 detailPopup(title||'Detail',[['Detail',esc(text||'')]])};
function goPage(p,setup){if(setup)setup();page=p;render();try{window.scrollTo(0,0)}catch(e){}}

/* --- scroll lock manager: drawer/dialog/palette/lock/login --- */
let _savedScrollY=null,_lockCount=0;
function anyOverlayOpen(){
 const dw=document.querySelector('#drawerwrap');
 if(dw&&dw.style.display==='block')return true;
 if(document.querySelector('dialog[open]'))return true;
 const cm=document.querySelector('#cmdk-wrap');
 if(cm&&cm.style.display==='flex')return true;
 const lk=document.querySelector('#lockwrap');
 if(lk&&lk.style.display==='flex')return true;
 const lg=document.querySelector('#loginwrap');
 if(lg&&lg.style.display!=='none'&&!SESSION)return true;
 return false}
function syncScrollLock(){
 const open=anyOverlayOpen(),html=document.documentElement,body=document.body;
 if(open&&!body.classList.contains('scroll-locked')){
  _savedScrollY=window.scrollY||0;
  body.style.top=(-_savedScrollY)+'px';
  body.classList.add('scroll-locked');html.classList.add('scroll-locked');
 }else if(!open&&body.classList.contains('scroll-locked')){
  body.classList.remove('scroll-locked');html.classList.remove('scroll-locked');
  body.style.top='';
  if(_savedScrollY!=null){try{window.scrollTo(0,_savedScrollY)}catch(e){}}
  _savedScrollY=null}}
window.syncScrollLock=syncScrollLock;
/* wrap drawer open/close (caseDetail/clientDetail call openDrawer; some set display directly) */
const _openDrawer=openDrawer,_closeDrawer=closeDrawer;
openDrawer=function(html){_openDrawer(html);const dr=document.querySelector('#drawer');
 if(dr)dr.scrollTop=0;enhanceClickable(dr);syncScrollLock()};
closeDrawer=function(){_closeDrawer();syncScrollLock()};
/* dialogs: native showModal locks in real browsers, but body still chains in some; lock explicitly */
['#dlg','#dlg2'].forEach(sel=>{const d=document.querySelector(sel);if(!d)return;
 d.addEventListener('close',()=>setTimeout(syncScrollLock,0))});
const _showModal=HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal=function(){_showModal.call(this);syncScrollLock()};
const _dlgClose=HTMLDialogElement.prototype.close;
HTMLDialogElement.prototype.close=function(){_dlgClose.call(this);setTimeout(syncScrollLock,0)};
/* palette + lock + login display changes: observe style attr only, cheap, no text mutation */
new MutationObserver(()=>syncScrollLock()).observe(document.body,
 {attributes:true,attributeFilter:['style'],subtree:true});
/* Escape closes drawer */
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){const dw=document.querySelector('#drawerwrap');
  if(dw&&dw.style.display==='block')closeDrawer()}});

/* --- clickability enhancer: no dead rows/cards/KPIs --- */
function actionFor(el){
 const text=(el.textContent||'').replace(/\s+/g,' ').trim();
 if(!text)return null;
 /* KPI cards by label */
 if(el.classList.contains('kpi')){
  const label=(el.querySelector('span')?.textContent||'').trim();
  const L=label.toLowerCase();
  if(/client/.test(L)&&!/fee|due/.test(L))return()=>goPage('clients');
  if(/running case/.test(L))return()=>goPage('cases',()=>{statusTab='Running';courtTab='all'});
  if(/disposed/.test(L))return()=>goPage('cases',()=>{statusTab='Disposed';courtTab='all'});
  if(/matter/.test(L))return()=>goPage('matters');
  if(/hearing|listed/.test(L))return()=>goPage('diary',()=>{diaryMode='day';diaryDate=todayISO()});
  if(/order/.test(L))return()=>goPage('work');
  if(/work due|overdue/.test(L))return()=>goPage('work');
  if(/need.*date/.test(L))return()=>goPage('diary',()=>{diaryMode='week'});
  if(/alert/.test(L))return()=>alertCenter();
  if(/fee|payment|due|received|outstanding|retainer/.test(L))return()=>goPage('reminders');
  if(/file|document|missing/.test(L))return()=>goPage('files');
  if(/case/.test(L))return()=>goPage('cases',()=>{statusTab='All'});
  return()=>goPage('command')}
 /* onboarding steps */
 if(el.classList.contains('step')){
  if(/client/i.test(text))return()=>openForm('client');
  if(/case/i.test(text))return()=>openForm('case');
  if(/locker/i.test(text))return()=>goPage('files');
  if(/reminder/i.test(text))return()=>goPage('reminders');
  return null}
 /* exact entity matches, longest first */
 const byLen=(a,b)=>b.length-a.length;
 const caseHit=DB.cases.map(k=>[caseLabel(k),k]).sort((a,b)=>byLen(a[0],b[0]))
  .find(([l])=>l&&text.includes(l));
 /* report counsel rows / team cards before client (counsel names contain client-ish words) */
 const teamHit=DB.team.map(m=>m.name).sort(byLen).find(n=>text.includes(n));
 const matterHit=DB.matters.map(m=>[m.title,m]).sort((a,b)=>byLen(a[0],b[0]))
  .find(([l])=>l&&text.includes(l));
 const taskHit=DB.tasks.map(x=>[x.title,x]).sort((a,b)=>byLen(a[0],b[0]))
  .find(([l])=>l&&text.includes(l));
 const clientHit=DB.clients.map(c=>[c.name,c]).sort((a,b)=>byLen(a[0],b[0]))
  .find(([l])=>l&&text.includes(l));
 const noticeHit=(DB.notices||[]).map(n=>n.title).sort(byLen).find(n=>text.includes(n));
 if(page==='chamber'&&teamHit&&el.classList.contains('card'))return()=>memberDetail(teamHit);
 if(matterHit&&!caseHit)return()=>matterDetail(matterHit[1].id);
 if(taskHit&&!caseHit)return()=>taskDetail(taskHit[1].id);
 if(caseHit)return()=>caseDetail(caseHit[1].id);
 if(noticeHit)return()=>noticeDetail(noticeHit);
 if(clientHit)return()=>clientDetail(clientHit[1].id);
 if(teamHit)return()=>memberDetail(teamHit);
 /* court names in reports */
 const courtHit=Object.entries(COURTS).find(([,l])=>text.startsWith(l));
 if(courtHit)return()=>goPage('cases',()=>{courtTab=courtHit[0];statusTab='Running'});
 /* places/lockers */
 const placeHit=[...new Set(DB.files.map(f=>f.place))].sort(byLen).find(p=>p&&text.includes(p));
 if(placeHit)return()=>goPage('files');
 /* fallback: detail popup with row text (notices, holidays, outbox, monthly, decided) */
 return()=>genericDetail(text.slice(0,60),text)}
function enhanceClickable(root){
 const scope=root||document.querySelector('#view');if(!scope)return;
 scope.querySelectorAll('.item,.card,tr,.step').forEach(el=>{
  if(el.dataset.clickEnhanced)return;
  if(el.closest('dialog'))return;
  if(el.tagName==='TR'&&el.querySelector('th'))return;
  if(el.classList.contains('onboard'))return;
  if(el.querySelector('input,select,textarea')&&!el.classList.contains('item'))return;
  if(el.classList.contains('card')&&!el.classList.contains('kpi')&&el.querySelector('.item,tr'))return;
  const hasInline=el.hasAttribute('onclick');
  const act=hasInline?null:actionFor(el);
  if(!hasInline&&!act)return;
  el.dataset.clickEnhanced='1';
  el.classList.add('clickable');
  el.setAttribute('role','button');el.setAttribute('tabindex','0');
  if(act)el.addEventListener('click',e=>{
   if(e.target.closest('button,a,input,select,textarea,label'))return;
   const inner=e.target.closest('.item,tr,.card,.step');
   if(inner&&inner!==el)return;
   act()});
  el.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&e.target===el){e.preventDefault();el.click()}})})}
window.enhanceClickable=enhanceClickable;
/* run after every render (render already wrapped by lang layer; wrap outermost) */
const _renderFix=render;
render=function(){_renderFix();enhanceClickable(document.querySelector('#view'));
 const dr=document.querySelector('#drawer');
 if(dr&&document.querySelector('#drawerwrap').style.display==='block')enhanceClickable(dr);
 syncScrollLock()};
/* drawer content injected by later wrappers (health/retainer/brief) — enhance on open already;
   also enhance alerts dialog items are inline-clickable already */
enhanceClickable(document.querySelector('#view'));
syncScrollLock();
})();

/* ===== Client requirements: Counsel, expenses, HR, workload, deadlines, meetings, archive, client dashboard+gateway, AI summary, categories, full history ===== */
(function(){
const css=document.createElement('style');css.textContent=`
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}.chips button{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:99px;padding:7px 14px;font-weight:600}.chips button.on{background:var(--violet);color:#fff;border-color:var(--violet)}
.workload{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-bottom:16px}
body.client-mode .top .searchwrap,body.client-mode .top .btn:not(#langbtn):not(#themebtn){display:none!important}
body.client-mode .nav-item:not([onclick*="clientdash"]):not([onclick*="meetings"]){display:none!important}
body.client-mode .nav-group-head{display:none!important}
.gw-methods{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px 0}.gw-methods button{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:14px 8px;font-weight:700}.gw-methods button.on{border-color:var(--violet);background:rgba(109,75,216,.1)}
.ai-panel{background:linear-gradient(135deg,rgba(109,75,216,.1),rgba(56,182,165,.1));border:1px solid var(--line);border-radius:14px;padding:14px;margin-top:12px}
.hist-filter{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}`;
document.head.appendChild(css);
if(typeof BN_MAP!=='undefined')Object.assign(BN_MAP,{Counsel:'আইনজীবী',HR:'মানবসম্পদ',Deadlines:'সময়সীমা',Meetings:'সাক্ষাৎ',Meeting:'সাক্ষাৎ',Expenses:'খরচ',Expense:'খরচ','Client dashboard':'মক্কেল ড্যাশবোর্ড',Archive:'আর্কাইভ',Archived:'আর্কাইভকৃত',Corporate:'কর্পোরেট',Advisory:'পরামর্শমূলক',Active:'সক্রিয়','AI Summary':'AI সারসংক্ষেপ','Pay now':'এখন পরিশোধ করুন','All counsel':'সব আইনজীবী','Counsel workload':'আইনজীবীর কাজের চাপ',Attendance:'উপস্থিতি','Leave requests':'ছুটির আবেদন',Payroll:'বেতন',Present:'উপস্থিত',Absent:'অনুপস্থিত',Leave:'ছুটি',Upcoming:'আসন্ন',History:'ইতিহাস','Gateway demo':'গেটওয়ে ডেমো'});
window.catFilter='All';window.filesTab='active';window.dlCounsel='all';window.dlStatus='open';window.histFilter='all';window.archiveQ='';window.dashClient='';
const rawMoney=n=>'৳'+Number(n||0).toLocaleString('en-IN');
const uid=p=>p+Date.now()+Math.random().toString(36).slice(2,6);
function ensureNew(){const t=todayISO();
 sanitizeDB();
 if(!DB._clientReqSeeded){DB._clientReqSeeded=true;
  if(!DB.cases.some(k=>k.id==='k-corp'))DB.cases.push({id:'k-corp',court:'judge_court',type:'Company Compliance',no:'—',year:2026,petitioner:'Delta Textiles Ltd',respondent:'RJSC filing',side:'Company',client:'c2',instructed:'Board',section:'Companies Act',district:'Dhaka',bench:'Corporate desk',filed:addDays(t,-25),next:addDays(t,4),purpose:'Board approval',status:'Running',feeAgreed:180000,feeReceived:90000,tell:true,own:true,oppAdv:'',counsel:'Owner (Advocate)',locker:'Locker C · Folder MF-010',nextAction:'File annual return after board sign-off',category:'Corporate',checklist:[{name:'Board resolution',done:true},{name:'Annual return',done:false},{name:'Audit report',done:true}]});
  if(!DB.cases.some(k=>k.id==='k-adv'))DB.cases.push({id:'k-adv',court:'judge_court',type:'Legal Opinion',no:'—',year:2026,petitioner:'Nasrin Akter',respondent:'Property title opinion',side:'Client',client:'c3',instructed:'',section:'Transfer of Property Act',district:'Dhaka',bench:'Advisory desk',filed:addDays(t,-6),next:addDays(t,2),purpose:'Opinion delivery',status:'Running',feeAgreed:60000,feeReceived:30000,tell:true,own:true,oppAdv:'',counsel:'Junior — Tanvir',locker:'Locker A · Folder MF-011',nextAction:'Deliver signed title opinion',category:'Advisory',checklist:[{name:'Title deeds',done:true},{name:'Mutation khatian',done:true},{name:'Opinion draft',done:false}]});
  if(!DB.cases.some(k=>k.id==='k-arch'))DB.cases.push({id:'k-arch',court:'judge_court',type:'Title Suit',no:'77',year:2022,petitioner:'Arif Rahman',respondent:'Local Union Parishad',side:'Plaintiff',client:'c1',instructed:'',section:'CPC',district:'Dhaka',bench:'Assistant Judge',filed:addDays(t,-700),next:'',purpose:'',status:'Disposed',feeAgreed:120000,feeReceived:120000,tell:false,own:true,oppAdv:'',counsel:'Owner (Advocate)',locker:'Archive room · Box 4',nextAction:'Closed — archived',category:'Archive',archived:true,checklist:[{name:'Judgment',done:true},{name:'Decree',done:true}]});
  if(!DB.expenses.length)DB.expenses=[
   {id:'ex1',case:'k1',client:'c1',kind:'Court fee',amount:8500,date:addDays(t,-30),by:'Clerk — Mamun',note:'Writ filing'},
   {id:'ex2',case:'k1',client:'c1',kind:'Copies',amount:2400,date:addDays(t,-5),by:'Junior — Tanvir',note:'Paper book copies'},
   {id:'ex3',case:'k2',client:'c2',kind:'Process',amount:6000,date:addDays(t,-20),by:'Clerk — Mamun',note:'Summons service'},
   {id:'ex4',case:'k2',client:'c2',kind:'Travel',amount:4500,date:addDays(t,-2),by:'Owner (Advocate)',note:'Gazipur court travel'},
   {id:'ex5',case:'k-corp',client:'c2',kind:'Misc',amount:12000,date:addDays(t,-10),by:'Junior — Tanvir',note:'RJSC fees'}];
  if(!DB.meetings.length)DB.meetings=[
   {id:'mt1',client:'c1',case:'k1',date:addDays(t,1),time:'16:00',place:'Chamber',purpose:'Hearing preparation',status:'Upcoming',with:'Owner (Advocate)'},
   {id:'mt2',client:'c2',case:'k-corp',date:addDays(t,3),time:'11:30',place:'Client office',purpose:'Board compliance review',status:'Upcoming',with:'Junior — Tanvir'},
   {id:'mt3',client:'c3',case:'k-adv',date:addDays(t,-4),time:'17:00',place:'Chamber',purpose:'Title documents review',status:'Done',with:'Owner (Advocate)'}];
  if(!DB.leaveRequests.length)DB.leaveRequests=[
   {id:'lv1',name:'Junior — Tanvir',from:addDays(t,5),to:addDays(t,6),reason:'Family programme',status:'Pending'},
   {id:'lv2',name:'Clerk — Mamun',from:addDays(t,-3),to:addDays(t,-3),reason:'Medical',status:'Approved'}];
  DB.files.forEach(f=>{if(f.id==='f3'&&f.archived===undefined)f.archived=false});
  if(!DB.files.some(f=>f.id==='f-arch'))DB.files.push({id:'f-arch',no:'MF-077',case:'k-arch',place:'Archive room · Box 4',status:'In place',archived:true,outTo:'',since:''});
 }
 DB.cases.forEach(k=>{if(!k.category)k.category=k.archived?'Archive':(k.client==='c2'?'Corporate':'Active');if(k.archived===undefined)k.archived=k.category==='Archive'});
 DB.files.forEach(f=>{if(f.archived===undefined)f.archived=false});
 DB.docs.forEach(d=>{if(d.archived===undefined)d.archived=false});
 if(!DB.staff.length){const sal={'Owner (Advocate)':0,'Junior — Tanvir':45000,'Clerk — Mamun':28000};
  DB.staff=(DB.team||[]).map(m=>({name:m.name,role:m.role,salary:sal[m.name]||30000,phone:'',joined:'',status:'Active'}));
  DB.staff.push({name:'Associate — Rifat',role:'Associate',salary:38000,phone:'01700000009',joined:addDays(t,-90),status:'Active'})}
 if(!DB.attendance[t]){DB.attendance[t]={};DB.staff.forEach((s,i)=>DB.attendance[t][s.name]=i===3?'Leave':'Present')}}
window.ensureNew=ensureNew;
const _ensureNewBase=ensureData;ensureData=function(){_ensureNewBase();ensureNew()};
/* pages + nav */
[['deadlines','⏰','Deadlines'],['meetings','🤝','Meetings'],['hr','👥','HR'],['clientdash','🧑','Client dashboard']].forEach(p=>{if(!PAGES.some(x=>x[0]===p[0]))PAGES.push(p)});
const addToGroup=(gid,id)=>{const g=NAV_GROUPS.find(x=>x[0]===gid);if(g&&!g[2].includes(id))g[2].push(id)};
addToGroup('overview','deadlines');addToGroup('overview','meetings');addToGroup('chamber-ops','hr');addToGroup('clients-files','clientdash');
Object.assign(PAGE_SUB,{deadlines:'Every deadline in the chamber — counsel, status, escalation',meetings:'Client meeting appointments and reminders',hr:'Staff, attendance, leave and payroll',clientdash:'Client login — own cases, hearings, documents and payments'});
/* category chips */
const CATS=['All','Active','Archive','Corporate','Advisory'];
window.setCat=c=>{catFilter=c;render()};
const catChips=()=>`<div class="chips" role="tablist" aria-label="Case category">${CATS.map(c=>`<button class="${catFilter===c?'on':''}" onclick="setCat('${c}')">${c} (${c==='All'?DB.cases.length:DB.cases.filter(k=>(k.category||'Active')===c).length})</button>`).join('')}</div>`;
const _cmdCat=VIEWS.command;VIEWS.command=function(){ensureNew();return catChips()+_cmdCat()};
const _casesCat=VIEWS.cases;VIEWS.cases=function(){ensureNew();
 if(catFilter!=='All'){const ks=DB.cases.filter(k=>(k.category||'Active')===catFilter&&matchQ(caseLabel(k)+' '+k.petitioner+' '+k.respondent+' '+clientName(k.client)));
  return catChips()+`<h2>${esc(catFilter)} cases (${ks.length})</h2>`+(ks.length?`<table><tr><th>Case</th><th>Court / Bench</th><th>Client</th><th>Next date</th><th>Status</th><th></th></tr>${ks.map(caseRow).join('')}</table>`:'<div class="empty">No '+esc(catFilter)+' cases.</div>')}
 return catChips()+_casesCat()};
/* expenses */
const expForCase=id=>DB.expenses.filter(e=>e.case===id),expForClient=id=>DB.expenses.filter(e=>e.client===id);
const expTotal=list=>list.reduce((s,e)=>s+(+e.amount||0),0);
function expenseList(list){return list.length?`<div class="list">${list.slice().reverse().map(e=>`<div class="item clickable" onclick="caseDetail('${e.case}')"><div><b>${esc(e.kind)}</b> · ${rawMoney(e.amount)}<div class="mut">${fmt(e.date)} · by ${esc(e.by||'—')}${e.note?' · '+esc(e.note):''} · ${esc(caseLabel(caseById(e.case)))}</div></div></div>`).join('')}</div>`:'<div class="empty">No expenses recorded.</div>'}
window.expenseForm=function(caseId,clientId){ensureNew();const k=caseId?caseById(caseId):null;
 const cid=clientId||(k?k.client:'');
 $('#dlg2body').innerHTML=`<h2>Add expense</h2><p class="mut">${k?esc(caseLabel(k))+' · ':''}${esc(clientName(cid))}</p>
 <form id="expform" style="padding:0">
 ${k?'':`<label class="full">Case<select id="exp-case">${DB.cases.filter(x=>x.client===cid).map(x=>`<option value="${x.id}">${esc(caseLabel(x))}</option>`).join('')}</select></label>`}
 <label>Expense type<select id="exp-kind"><option>Court fee</option><option>Process</option><option>Travel</option><option>Copies</option><option>Misc</option></select></label>
 <label>Amount (৳)<input id="exp-amount" type="number" min="1" required></label>
 <label>Date<input id="exp-date" type="date" value="${todayISO()}"></label>
 <label>Paid by<select id="exp-by">${DB.staff.map(s=>`<option>${esc(s.name)}</option>`).join('')}</select></label>
 <label class="full">Note<input id="exp-note" placeholder="What was this for?"></label>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button><button class="btn">Save expense</button></div></form>`;
 $('#expform').onsubmit=e=>{e.preventDefault();const amount=+$('#exp-amount').value;if(!(amount>0)){toast('Enter amount');return}
  const caseId2=k?k.id:$('#exp-case').value;const kk=caseById(caseId2);
  DB.expenses.push({id:uid('ex'),case:caseId2,client:kk?kk.client:cid,kind:$('#exp-kind').value,amount,date:$('#exp-date').value||todayISO(),by:$('#exp-by').value,note:$('#exp-note').value.trim()});
  logActivity('Recorded expense '+$('#exp-kind').value+' '+rawMoney(amount),caseId2,kk?kk.client:cid);
  save();$('#dlg2').close();render();if(k)caseDetail(k.id);else if(cid)clientDetail(cid);toast('Expense recorded')};
 $('#dlg2').showModal()};
function caseExpenseSection(k){const list=expForCase(k.id);
 return `<div id="case-expenses"><h3>Expenses — this case</h3>
 <p class="mut">Total expenses <b>${rawMoney(expTotal(list))}</b>${canFees()?' · Fee agreed '+money(k.feeAgreed)+' · Expenses are separate from professional fee':''}</p>
 ${expenseList(list)}<button class="btn ghost small" style="margin-top:10px" onclick="expenseForm('${k.id}')">+ Add expense</button></div>`}
function clientExpenseSection(c){const list=expForClient(c.id);const ks=DB.cases.filter(k=>k.client===c.id);
 const fees=ks.reduce((s,k)=>s+(k.feeAgreed||0),0),paid=ks.reduce((s,k)=>s+caseDue(k),0);
 return `<div id="client-expenses"><h3>Expenses — per client</h3>
 <p class="mut">Total expenses <b>${rawMoney(expTotal(list))}</b>${canFees()?' · Fees agreed '+money(fees)+' · Payment due '+money(paid):''}</p>
 ${expenseList(list)}<button class="btn ghost small" style="margin-top:10px" onclick="expenseForm('','${c.id}')">+ Add expense</button></div>`}
/* AI summary */
window.aiSummary=function(id){const k=caseById(id);if(!k)return;ensureNew();
 const acts=DB.activity.filter(a=>a.case===id).slice().reverse();
 const done=(k.checklist||[]).filter(d=>d.done),missing=(k.checklist||[]).filter(d=>!d.done);
 const tasks=DB.tasks.filter(x=>x.case===id&&x.status!=='Done');
 const dls=(k.deadlines||[]).filter(d=>!d.done);
 const orders=DB.orders.filter(o=>o.case===id);
 const risks=[...missing.map(d=>'Missing document: '+d.name),...(!k.next&&k.status==='Running'?['No next hearing date fixed']:[]),
  ...dls.filter(d=>d.date<todayISO()).map(d=>'Overdue deadline: '+d.label),
  ...orders.filter(o=>o.expires<=addDays(todayISO(),3)).map(o=>'Order expiring '+fmt(o.expires)+': '+o.type),
  ...(canFees()&&caseDue(k)>0?['Payment due '+money(caseDue(k))]:[])];
 const html=`<div class="ai-panel" id="ai-summary-panel"><h3>🤖 AI Summary</h3>
 <p class="mut">AI-style summary from chamber records — verify against the case file before court.</p>
 <p><b>Current status:</b> ${esc(k.status)} · ${esc(k.category||'Active')} · ${esc(COURTS[k.court]||'')} ${esc(k.bench||'')} · Counsel ${esc(k.handler||'—')} · Next ${k.next?fmt(k.next)+' ('+esc(k.purpose||'')+')':'not fixed'}.</p>
 <p><b>What work was done:</b> ${acts.length?acts.slice(0,5).map(a=>esc(a.action)+' ('+fmt(a.at)+')').join('; '):'No activity logged yet'}. Documents in file: ${done.map(d=>esc(d.name)).join(', ')||'none'}.</p>
 <p><b>Next steps:</b> ${esc(k.nextAction||'Review file')}${tasks.length?'; open tasks: '+tasks.map(x=>esc(x.title)+' ('+esc(x.assignee)+', due '+fmt(x.due)+')').join('; '):''}${dls.length?'; deadlines: '+dls.map(d=>esc(d.label)+' '+fmt(d.date)).join('; '):''}.</p>
 <p><b>Risks / attention:</b> ${risks.length?risks.map(esc).join('; '):'No major risk flagged from records.'}</p></div>`;
 const host=document.querySelector('#ai-summary-host');if(host)host.innerHTML=html;return html};
/* archive */
window.toggleArchiveCase=function(id){const k=caseById(id);if(!k)return;ensureNew();
 k.archived=!k.archived;if(k.archived){k._prevCategory=k.category;k.category='Archive'}else k.category=k._prevCategory||'Active';
 DB.files.filter(f=>f.case===id).forEach(f=>f.archived=k.archived);
 logActivity((k.archived?'Archived case ':'Unarchived case ')+caseLabel(k),id,k.client);
 save();render();caseDetail(id);toast(k.archived?'Case archived':'Case unarchived')};
window.toggleArchiveFile=function(id){const f=DB.files.find(x=>x.id===id);if(!f)return;ensureNew();
 f.archived=!f.archived;const k=caseById(f.case);
 logActivity((f.archived?'Archived file ':'Unarchived file ')+f.no,f.case,k?k.client:'');
 save();render();toast(f.archived?'File archived':'File unarchived')};
/* case drawer append: category, AI, expenses, archive */
const _caseDetailNew=caseDetail;
caseDetail=function(id){_caseDetailNew(id);const k=caseById(id);if(!k)return;ensureNew();
 const d=$('#drawer');if(!d||d.querySelector('#case-expenses'))return;
 const wrap=document.createElement('div');
 wrap.innerHTML=`<div class="row" style="margin-top:14px"><span class="pill">${esc(k.category||'Active')}</span>
 <button class="btn small" onclick="aiSummary('${k.id}')">🤖 AI Summary</button>
 <button class="btn ghost small" onclick="toggleArchiveCase('${k.id}')">${k.archived?'Unarchive case':'Archive case'}</button></div>
 <div id="ai-summary-host"></div>`+caseExpenseSection(k);
 d.appendChild(wrap)};
/* client drawer append: expenses, meetings, full history */
function clientHistoryEvents(c){ensureNew();const ks=DB.cases.filter(k=>k.client===c.id);const ev=[];
 ks.forEach(k=>{ev.push({at:k.filed,kind:'cases',text:'Case filed: '+caseLabel(k)+' ('+(k.category||'Active')+')',case:k.id});
  if(k.next)ev.push({at:k.next,kind:'cases',text:'Hearing: '+caseLabel(k)+' — '+(k.purpose||''),case:k.id});
  ensureBillingCase(k);(k.payments||[]).forEach(p=>ev.push({at:p.date,kind:'payments',text:'Payment '+rawMoney(p.amount)+' via '+p.method+' — '+caseLabel(k),case:k.id}));
  (k.invoices||[]).forEach(i=>ev.push({at:i.date,kind:'payments',text:'Invoice '+i.number+' '+rawMoney(i.amount)+' — '+caseLabel(k),case:k.id}))});
 expForClient(c.id).forEach(e=>ev.push({at:e.date,kind:'expenses',text:'Expense '+e.kind+' '+rawMoney(e.amount)+' — '+caseLabel(caseById(e.case)),case:e.case}));
 DB.meetings.filter(m=>m.client===c.id).forEach(m=>ev.push({at:m.date,kind:'meetings',text:'Meeting '+m.time+' at '+m.place+': '+m.purpose+' ('+m.status+')',case:m.case}));
 DB.notifications.filter(n=>n.client===c.id).forEach(n=>ev.push({at:n.at,kind:'notifications',text:n.channel+' sent: '+n.template,case:n.case}));
 DB.docs.filter(x=>x.client===c.id||ks.some(k=>k.id===x.case)).forEach(x=>ev.push({at:x.date,kind:'documents',text:'Document: '+x.title+' ('+x.type+')',case:x.case}));
 DB.activity.filter(a=>a.client===c.id).forEach(a=>ev.push({at:a.at,kind:'activity',text:a.actor+': '+a.action,case:a.case}));
 DB.matters.filter(m=>m.client===c.id).forEach(m=>ev.push({at:m.opened,kind:'cases',text:'Matter opened: '+m.title+' ('+m.status+')',case:''}));
 return ev.sort((a,b)=>(b.at||'').localeCompare(a.at||''))}
window.setHistFilter=f=>{histFilter=f;const id=window._histClient;if(id)clientDetail(id)};
function clientHistorySection(c){window._histClient=c.id;
 const ev=clientHistoryEvents(c).filter(e=>histFilter==='all'||e.kind===histFilter);
 const filters=[['all','All'],['cases','Cases'],['payments','Payments'],['expenses','Expenses'],['meetings','Meetings'],['notifications','Notifications'],['documents','Documents'],['activity','Activity']];
 return `<div id="client-full-history"><h3>Client history — full details</h3>
 <div class="hist-filter">${filters.map(([v,l])=>`<button class="btn ${histFilter===v?'small':'ghost small'}" onclick="setHistFilter('${v}')">${l}</button>`).join('')}</div>
 <div class="list">${ev.map(e=>`<div class="item ${e.case?'clickable':''}" ${e.case?`onclick="caseDetail('${e.case}')"`:''}><span class="pill grey">${esc(e.kind)}</span><div><b>${fmt(e.at)}</b> — ${esc(e.text)}</div></div>`).join('')||'<div class="empty">No history for this filter.</div>'}</div></div>`}
const _clientDetailNew=clientDetail;
clientDetail=function(id){_clientDetailNew(id);const c=DB.clients.find(x=>x.id===id);if(!c)return;ensureNew();
 const d=$('#drawer');if(!d||d.querySelector('#client-expenses'))return;
 const wrap=document.createElement('div');
 const ms=DB.meetings.filter(m=>m.client===id).sort((a,b)=>a.date.localeCompare(b.date));
 wrap.innerHTML=clientExpenseSection(c)+`<div id="client-meetings"><h3>Meeting appointments</h3>
 <div class="list">${ms.map(m=>`<div class="item clickable" onclick="meetingDetail('${m.id}')"><div><b>${fmt(m.date)} ${esc(m.time)}</b> · ${esc(m.purpose)}<div class="mut">${esc(m.place)} · with ${esc(m.with||'—')}</div></div><span class="sp"></span><span class="pill ${m.status==='Upcoming'?'warn':'grey'}">${esc(m.status)}</span></div>`).join('')||'<div class="empty">No meetings yet.</div>'}</div>
 <button class="btn ghost small" style="margin-top:10px" onclick="meetingForm('${c.id}')">+ Schedule meeting</button></div>`
 +clientHistorySection(c);
 d.appendChild(wrap)};
/* workload: who has what pending */
function pendingFor(name){const t=todayISO();
 const tasks=DB.tasks.filter(x=>x.assignee===name&&x.status!=='Done');
 const cases=DB.cases.filter(k=>k.handler===name&&k.status==='Running'&&!k.archived);
 const dls=cases.flatMap(k=>(k.deadlines||[]).filter(d=>!d.done).map(d=>({k,d})));
 return{tasks,cases,dls,overdue:tasks.filter(x=>x.due<t).length+dls.filter(x=>x.d.date<t).length}}
window.personDetail=function(name){ensureNew();const p=pendingFor(name);const s=DB.staff.find(x=>x.name===name);
 openDrawer(`<div class="row"><span class="pill">${esc(s?s.role:'Team')}</span><span class="sp"></span><button class="btn ghost small" onclick="closeDrawer()">✕ Close</button></div>
 <h2>${esc(name)}</h2><p class="mut">Pending work: <b>${p.tasks.length} tasks</b> · ${p.cases.length} running cases · ${p.dls.length} deadlines · <b>${p.overdue} overdue</b></p>
 <h3>Pending tasks</h3><div class="list">${p.tasks.map(x=>`<div class="item clickable" onclick="${x.case?`caseDetail('${x.case}')`:`taskDetail('${x.id}')`}"><div><b>${esc(x.title)}</b><div class="mut">Due ${fmt(x.due)} · ${esc(x.status)}${x.case?' · '+esc(caseLabel(caseById(x.case))):''}</div></div><span class="sp"></span><span class="pill ${x.due<todayISO()?'bad':'warn'}">${x.due<todayISO()?'Overdue':'Pending'}</span></div>`).join('')||'<div class="empty">No pending tasks. 🎉</div>'}</div>
 <h3>Cases as Counsel</h3><div class="list">${p.cases.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><div><b>${esc(caseLabel(k))}</b><div class="mut">${esc(clientName(k.client))} · Next ${k.next?fmt(k.next):'needs date'} · ${esc(k.nextAction||'')}</div></div></div>`).join('')||'<div class="empty">No running cases.</div>'}</div>
 <h3>Deadlines</h3><div class="list">${p.dls.map(({k,d})=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><div><b>${esc(d.label)}</b><div class="mut">${esc(caseLabel(k))} · ${fmt(d.date)}</div></div><span class="sp"></span><button class="btn ghost small" onclick="event.stopPropagation();deadlineDone('${k.id}','${d.id}');personDetail('${esc(name)}')">Mark done</button></div>`).join('')||'<div class="empty">No open deadlines.</div>'}</div>`)};
function workloadBoard(){ensureNew();
 const names=[...new Set([...DB.staff.map(s=>s.name),...DB.team.map(m=>m.name),...DB.cases.map(k=>k.handler).filter(Boolean)])];
 return `<h2>Who has what work pending</h2><div class="workload">${names.map(n=>{const p=pendingFor(n);
  return `<div class="card clickable" onclick="personDetail('${esc(n)}')"><h3>${esc(n)}</h3>
  <p class="mut" style="margin:4px 0">${p.tasks.length} pending tasks · ${p.cases.length} cases · ${p.dls.length} deadlines</p>
  <span class="pill ${p.overdue?'bad':'ok'}">${p.overdue?p.overdue+' overdue':'Nothing overdue'}</span></div>`}).join('')}</div>`}
const _workNew=VIEWS.work;VIEWS.work=function(){ensureNew();return workloadBoard()+_workNew()};
const _chamberNew=VIEWS.chamber;VIEWS.chamber=function(){ensureNew();return workloadBoard()+_chamberNew()};
/* deadlines page */
VIEWS.deadlines=function(){ensureNew();const t=todayISO();
 let items=DB.cases.flatMap(k=>(k.deadlines||[]).map(d=>({k,d})));
 if(dlCounsel!=='all')items=items.filter(x=>x.k.handler===dlCounsel);
 if(dlStatus==='open')items=items.filter(x=>!x.d.done);
 if(dlStatus==='overdue')items=items.filter(x=>!x.d.done&&x.d.date<t);
 if(dlStatus==='done')items=items.filter(x=>x.d.done);
 items=items.filter(x=>matchQ(x.d.label+' '+caseLabel(x.k)+' '+clientName(x.k.client)+' '+(x.k.handler||'')))
  .sort((a,b)=>(a.d.done-b.d.done)||a.d.date.localeCompare(b.d.date));
 const counsel=[...new Set(DB.cases.map(k=>k.handler).filter(Boolean))];
 const lvl=d=>d.done?['Done','ok']:d.date<t?['Overdue','bad']:d.date<=addDays(t,2)?['Critical','bad']:d.date<=addDays(t,7)?['Warn','warn']:['OK','ok'];
 return `<div class="row"><h2 style="margin:0">Deadlines for all</h2><span class="sp"></span>
 <select style="flex:0 1 200px" onchange="dlCounsel=this.value;render()"><option value="all">All counsel</option>${counsel.map(n=>`<option ${dlCounsel===n?'selected':''}>${esc(n)}</option>`).join('')}</select>
 <select style="flex:0 1 170px" onchange="dlStatus=this.value;render()">${[['open','Open'],['overdue','Overdue'],['done','Done'],['all','All']].map(([v,l])=>`<option value="${v}" ${dlStatus===v?'selected':''}>${l}</option>`).join('')}</select>
 <button class="btn small" onclick="deadlineForm()">+ Add deadline</button></div>
 <div class="grid" style="margin-top:16px">
 <div class="card kpi clickable" onclick="dlStatus='open';render()"><b>${DB.cases.flatMap(k=>(k.deadlines||[]).filter(d=>!d.done)).length}</b><span>Open deadlines</span></div>
 <div class="card kpi clickable" onclick="dlStatus='overdue';render()"><b>${DB.cases.flatMap(k=>(k.deadlines||[]).filter(d=>!d.done&&d.date<t)).length}</b><span>Overdue</span></div>
 <div class="card kpi clickable" onclick="dlStatus='done';render()"><b>${DB.cases.flatMap(k=>(k.deadlines||[]).filter(d=>d.done)).length}</b><span>Done</span></div></div>
 <div class="list">${items.map(({k,d})=>{const[l,cls]=lvl(d);return `<div class="item clickable" onclick="caseDetail('${k.id}')">
  <span class="pill ${cls}">${l} · ${fmt(d.date)}</span><div><b>${esc(d.label)}</b>
  <div class="mut">${esc(caseLabel(k))} · ${esc(clientName(k.client))} · Counsel ${esc(k.handler||'—')}</div></div>
  <span class="sp"></span>${d.done?'':`<button class="btn small" onclick="event.stopPropagation();deadlineDone('${k.id}','${d.id}')">Mark done</button>`}</div>`}).join('')||'<div class="empty">No deadlines for these filters.</div>'}</div>`};
window.deadlineForm=function(){ensureNew();
 $('#dlg2body').innerHTML=`<h2>Add deadline</h2><form id="dlform" style="padding:0">
 <label class="full">Case<select id="dlf-case">${DB.cases.filter(k=>k.status==='Running').map(k=>`<option value="${k.id}">${esc(caseLabel(k))} — ${esc(clientName(k.client))}</option>`).join('')}</select></label>
 <label class="full">Deadline label<input id="dlf-label" required placeholder="Limitation / filing / compliance"></label>
 <label>Date<input id="dlf-date" type="date" value="${addDays(todayISO(),7)}"></label>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button><button class="btn">Save deadline</button></div></form>`;
 $('#dlform').onsubmit=e=>{e.preventDefault();const k=caseById($('#dlf-case').value);if(!k)return;
  k.deadlines=k.deadlines||[];k.deadlines.push({id:uid('dl'),label:$('#dlf-label').value.trim(),date:$('#dlf-date').value,done:false});
  logActivity('Added deadline '+$('#dlf-label').value.trim()+' '+fmt($('#dlf-date').value),k.id,k.client);
  save();$('#dlg2').close();render();toast('Deadline added')};
 $('#dlg2').showModal()};
/* meetings */
window.meetingForm=function(clientId){ensureNew();
 $('#dlg2body').innerHTML=`<h2>Schedule meeting appointment</h2><form id="mtform" style="padding:0">
 <label>Client<select id="mt-client">${DB.clients.map(c=>`<option value="${c.id}" ${c.id===clientId?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
 <label>With<select id="mt-with">${DB.staff.map(s=>`<option>${esc(s.name)}</option>`).join('')}</select></label>
 <label>Date<input id="mt-date" type="date" value="${addDays(todayISO(),1)}"></label>
 <label>Time<input id="mt-time" type="time" value="16:00"></label>
 <label>Place<input id="mt-place" value="Chamber"></label>
 <label>Case (optional)<select id="mt-case"><option value="">—</option>${DB.cases.map(k=>`<option value="${k.id}">${esc(caseLabel(k))}</option>`).join('')}</select></label>
 <label class="full">Purpose<input id="mt-purpose" required placeholder="Hearing preparation / document review"></label>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button><button class="btn">Schedule meeting</button></div></form>`;
 $('#mtform').onsubmit=e=>{e.preventDefault();
  const m={id:uid('mt'),client:$('#mt-client').value,case:$('#mt-case').value,date:$('#mt-date').value,time:$('#mt-time').value,place:$('#mt-place').value.trim(),purpose:$('#mt-purpose').value.trim(),status:'Upcoming',with:$('#mt-with').value};
  DB.meetings.push(m);logActivity('Scheduled meeting '+fmt(m.date)+' '+m.time+' — '+m.purpose,m.case,m.client);
  save();$('#dlg2').close();page='meetings';render();toast('Meeting scheduled')};
 $('#dlg2').showModal()};
window.meetingDetail=function(id){const m=DB.meetings.find(x=>x.id===id);if(!m)return;ensureNew();
 openDrawer(`<div class="row"><span class="pill ${m.status==='Upcoming'?'warn':'grey'}">${esc(m.status)}</span><span class="sp"></span><button class="btn ghost small" onclick="closeDrawer()">✕ Close</button></div>
 <h2>Meeting — ${esc(clientName(m.client))}</h2>
 <dl class="kv"><dt>When</dt><dd>${fmt(m.date)} at ${esc(m.time)}</dd><dt>Place</dt><dd>${esc(m.place)}</dd>
 <dt>With</dt><dd>${esc(m.with||'—')}</dd><dt>Purpose</dt><dd>${esc(m.purpose)}</dd>
 <dt>Case</dt><dd>${m.case?esc(caseLabel(caseById(m.case))):'—'}</dd></dl>
 <div class="row"><button class="btn small" onclick="meetingNotify('${m.id}')">🔔 Notify client (WhatsApp)</button>
 ${m.status==='Upcoming'?`<button class="btn ghost small" onclick="meetingStatus('${m.id}','Done')">Mark done</button>
 <button class="btn ghost small" onclick="meetingStatus('${m.id}','Cancelled')">Cancel meeting</button>`:''}
 ${m.case?`<button class="btn ghost small" onclick="caseDetail('${m.case}')">Open case</button>`:''}
 <button class="btn ghost small" onclick="clientDetail('${m.client}')">View client</button></div>`)};
window.meetingStatus=function(id,s){const m=DB.meetings.find(x=>x.id===id);if(!m)return;m.status=s;
 logActivity('Meeting '+s.toLowerCase()+': '+m.purpose+' '+fmt(m.date),m.case,m.client);save();render();meetingDetail(id);toast('Meeting '+s)};
window.meetingNotify=function(id){const m=DB.meetings.find(x=>x.id===id);if(!m)return;
 const c=DB.clients.find(x=>x.id===m.client);const text='Assalamu alaikum '+clientName(m.client)+', reminder: meeting on '+fmt(m.date)+' at '+m.time+' at '+m.place+' regarding '+m.purpose+'. — MindCRM Legal Chamber';
 DB.notifications.push({id:uid('n'),at:todayISO(),channel:'WhatsApp',to:clientName(m.client),template:'Meeting appointment',case:m.case||'',client:m.client,text});
 logActivity('Sent WhatsApp meeting reminder to '+clientName(m.client),m.case,m.client);save();
 const phone=(c&&c.phone||'').replace(/\D/g,'');const intl=phone.startsWith('880')?phone:'880'+phone.replace(/^0/,'');
 try{window.open('https://wa.me/'+intl+'?text='+encodeURIComponent(text),'_blank')}catch(e){}
 toast('WhatsApp meeting reminder opened — logged')};
VIEWS.meetings=function(){ensureNew();const t=todayISO();
 const up=DB.meetings.filter(m=>m.status==='Upcoming'&&matchQ(m.purpose+' '+clientName(m.client))).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const past=DB.meetings.filter(m=>m.status!=='Upcoming').sort((a,b)=>b.date.localeCompare(a.date));
 const row=m=>`<div class="item clickable" onclick="meetingDetail('${m.id}')"><span class="pill ${m.date===t?'bad':m.status==='Upcoming'?'warn':'grey'}">${fmt(m.date)} ${esc(m.time)}</span>
  <div><b>${esc(clientName(m.client))}</b> · ${esc(m.purpose)}<div class="mut">${esc(m.place)} · with ${esc(m.with||'—')}${m.case?' · '+esc(caseLabel(caseById(m.case))):''}</div></div>
  <span class="sp"></span><span class="pill grey">${esc(m.status)}</span>
  ${m.status==='Upcoming'?`<button class="btn small" onclick="event.stopPropagation();meetingNotify('${m.id}')">Notify client</button>`:''}</div>`;
 return `<div class="row"><h2 style="margin:0">Meeting appointments</h2><span class="sp"></span><button class="btn small" onclick="meetingForm('')">+ Schedule meeting</button></div>
 <h2>Upcoming (${up.length})</h2><div class="list">${up.map(row).join('')||'<div class="empty">No upcoming meetings.</div>'}</div>
 <h2>Past / cancelled</h2><div class="list">${past.map(row).join('')||'<div class="empty">No past meetings.</div>'}</div>`};
/* HR */
window.markAttendance=function(name,status){ensureNew();const t=todayISO();
 DB.attendance[t]=DB.attendance[t]||{};DB.attendance[t][name]=status;
 logActivity('Attendance '+status+': '+name,'','');save();render();toast(name+' marked '+status)};
window.leaveDecision=function(id,s){const l=DB.leaveRequests.find(x=>x.id===id);if(!l)return;l.status=s;
 logActivity('Leave '+s.toLowerCase()+': '+l.name+' '+fmt(l.from)+'–'+fmt(l.to),'','');save();render();toast('Leave '+s)};
window.leaveForm=function(){ensureNew();
 $('#dlg2body').innerHTML=`<h2>Leave request</h2><form id="lvform" style="padding:0">
 <label>Staff<select id="lv-name">${DB.staff.map(s=>`<option>${esc(s.name)}</option>`).join('')}</select></label>
 <label>Reason<input id="lv-reason" required></label>
 <label>From<input id="lv-from" type="date" value="${addDays(todayISO(),1)}"></label>
 <label>To<input id="lv-to" type="date" value="${addDays(todayISO(),1)}"></label>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button><button class="btn">Submit request</button></div></form>`;
 $('#lvform').onsubmit=e=>{e.preventDefault();
  DB.leaveRequests.push({id:uid('lv'),name:$('#lv-name').value,from:$('#lv-from').value,to:$('#lv-to').value,reason:$('#lv-reason').value.trim(),status:'Pending'});
  save();$('#dlg2').close();render();toast('Leave request submitted')};
 $('#dlg2').showModal()};
window.staffDetail=function(name){ensureNew();const s=DB.staff.find(x=>x.name===name);if(!s)return;const p=pendingFor(name);
 openDrawer(`<div class="row"><span class="pill">${esc(s.role)}</span><span class="sp"></span><button class="btn ghost small" onclick="closeDrawer()">✕ Close</button></div>
 <h2>${esc(s.name)}</h2><dl class="kv"><dt>Role</dt><dd>${esc(s.role)}</dd><dt>Phone</dt><dd>${esc(s.phone||'—')}</dd>
 <dt>Joined</dt><dd>${s.joined?fmt(s.joined):'—'}</dd><dt>Attendance today</dt><dd>${esc((DB.attendance[todayISO()]||{})[name]||'Not marked')}</dd>
 ${canFees()?`<dt>Monthly salary</dt><dd>${money(s.salary)}</dd>`:''}
 <dt>Pending work</dt><dd>${p.tasks.length} tasks · ${p.cases.length} cases · ${p.overdue} overdue</dd></dl>
 <div class="row"><button class="btn small" onclick="personDetail('${esc(name)}')">View pending work</button>
 <button class="btn ghost small" onclick="markAttendance('${esc(name)}','Present')">Present</button>
 <button class="btn ghost small" onclick="markAttendance('${esc(name)}','Absent')">Absent</button>
 <button class="btn ghost small" onclick="markAttendance('${esc(name)}','Leave')">Leave</button></div>`)};
VIEWS.hr=function(){ensureNew();const t=todayISO();const att=DB.attendance[t]||{};
 const present=DB.staff.filter(s=>att[s.name]==='Present').length;
 return `<div class="row"><h2 style="margin:0">HR — staff, attendance, leave, payroll</h2><span class="sp"></span>
 <button class="btn small" onclick="leaveForm()">+ Leave request</button></div>
 <div class="grid" style="margin-top:16px">
 <div class="card kpi clickable" onclick="page='hr';render()"><b>${DB.staff.length}</b><span>Staff</span></div>
 <div class="card kpi"><b>${present}/${DB.staff.length}</b><span>Present today</span></div>
 <div class="card kpi"><b>${DB.leaveRequests.filter(l=>l.status==='Pending').length}</b><span>Leave pending</span></div>
 <div class="card kpi"><b>${canFees()?money(DB.staff.reduce((s,x)=>s+(x.salary||0),0)):'•••'}</b><span>Monthly payroll (owner-private)</span></div></div>
 <h2>Staff &amp; attendance today — ${fmt(t)}</h2><div class="list">
 ${DB.staff.map(s=>`<div class="item clickable" onclick="staffDetail('${esc(s.name)}')"><div><b>${esc(s.name)}</b>
  <div class="mut">${esc(s.role)}${canFees()?' · Salary '+money(s.salary):''} · ${pendingFor(s.name).tasks.length} pending tasks</div></div>
  <span class="sp"></span><span class="pill ${att[s.name]==='Present'?'ok':att[s.name]==='Absent'?'bad':'warn'}">${esc(att[s.name]||'Not marked')}</span>
  ${['Present','Absent','Leave'].map(x=>`<button class="btn ghost small" onclick="event.stopPropagation();markAttendance('${esc(s.name)}','${x}')">${x}</button>`).join('')}</div>`).join('')}</div>
 <h2>Leave requests</h2><div class="list">
 ${DB.leaveRequests.slice().reverse().map(l=>`<div class="item clickable" onclick="staffDetail('${esc(l.name)}')"><div><b>${esc(l.name)}</b>
  <div class="mut">${fmt(l.from)} – ${fmt(l.to)} · ${esc(l.reason)}</div></div><span class="sp"></span>
  <span class="pill ${l.status==='Approved'?'ok':l.status==='Rejected'?'bad':'warn'}">${esc(l.status)}</span>
  ${l.status==='Pending'?`<button class="btn small" onclick="event.stopPropagation();leaveDecision('${l.id}','Approved')">Approve</button>
  <button class="btn ghost small" onclick="event.stopPropagation();leaveDecision('${l.id}','Rejected')">Reject</button>`:''}</div>`).join('')||'<div class="empty">No leave requests.</div>'}</div>
 <h2>Payroll summary</h2>${canFees()?`<div class="list">${DB.staff.map(s=>`<div class="item clickable" onclick="staffDetail('${esc(s.name)}')"><b>${esc(s.name)}</b><span class="mut">${esc(s.role)}</span><span class="sp"></span><b>${money(s.salary)}</b></div>`).join('')}
 <div class="item"><b>Total monthly payroll</b><span class="sp"></span><b>${money(DB.staff.reduce((s,x)=>s+(x.salary||0),0))}</b></div></div>`
 :'<div class="empty">Payroll is visible to the Owner only.</div>'}`};
/* archive tab on Files */
const _filesNew=VIEWS.files;
VIEWS.files=function(){ensureNew();
 const tabs=`<div class="chips"><button class="${filesTab==='active'?'on':''}" onclick="filesTab='active';render()">Active files</button>
 <button class="${filesTab==='archive'?'on':''}" onclick="filesTab='archive';render()">Archive (${DB.cases.filter(k=>k.archived).length+DB.files.filter(f=>f.archived).length})</button></div>`;
 if(filesTab!=='archive')return tabs+_filesNew();
 const q=archiveQ.toLowerCase();
 const ac=DB.cases.filter(k=>k.archived&&(!q||(caseLabel(k)+' '+clientName(k.client)).toLowerCase().includes(q)));
 const af=DB.files.filter(f=>f.archived&&(!q||(f.no+' '+f.place+' '+caseLabel(caseById(f.case))).toLowerCase().includes(q)));
 return tabs+`<div class="row"><h2 style="margin:0">Archive — files &amp; cases</h2><span class="sp"></span>
 <input placeholder="Search archive…" value="${esc(archiveQ)}" style="flex:0 1 260px" oninput="archiveQ=this.value;render()"></div>
 <h2>Archived cases (${ac.length})</h2><div class="list">${ac.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><div><b>${esc(caseLabel(k))}</b>
 <div class="mut">${esc(clientName(k.client))} · ${esc(k.status)} · ${esc(k.locker||'')}</div></div><span class="sp"></span>
 <span class="pill grey">Archive</span><button class="btn ghost small" onclick="event.stopPropagation();toggleArchiveCase('${k.id}')">Unarchive</button></div>`).join('')||'<div class="empty">No archived cases match.</div>'}</div>
 <h2>Archived files (${af.length})</h2><div class="list">${af.map(f=>`<div class="item clickable" onclick="caseDetail('${f.case}')"><b>${esc(f.no)}</b>
 <span>${esc(caseLabel(caseById(f.case)))}</span><span class="mut">${esc(f.place)} · ${esc(f.status)}</span><span class="sp"></span>
 <button class="btn ghost small" onclick="event.stopPropagation();toggleArchiveFile('${f.id}')">Unarchive file</button></div>`).join('')||'<div class="empty">No archived files match.</div>'}</div>
 <h2>Active files — archive from here</h2><div class="list">${DB.files.filter(f=>!f.archived).map(f=>`<div class="item clickable" onclick="caseDetail('${f.case}')"><b>${esc(f.no)}</b>
 <span>${esc(caseLabel(caseById(f.case)))}</span><span class="mut">${esc(f.place)}</span><span class="sp"></span>
 <button class="btn ghost small" onclick="event.stopPropagation();toggleArchiveFile('${f.id}')">Archive file</button></div>`).join('')}</div>`};
/* reports: client expenses kind */
const _reportDataNew=reportData;
reportData=function(){ensureNew();
 if(repType==='expenses'){const rows=DB.expenses.filter(e=>e.date>=repFrom&&e.date<=repTo)
   .sort((a,b)=>b.date.localeCompare(a.date))
   .map(e=>[clientName(e.client),caseLabel(caseById(e.case)),e.kind,fmt(e.date),e.by||'—',rawMoney(e.amount),e.note||'']);
  return{title:'Client expenses',cols:['Client','Case','Expense type','Date','Paid by','Amount','Note'],rows}}
 return _reportDataNew()};
const _reportsNew=VIEWS.reports;
VIEWS.reports=function(){ensureNew();let html=_reportsNew();
 html=html.replace('<option value="monthly">','<option value="expenses" '+(repType==='expenses'?'selected':'')+'>Client expenses</option><option value="monthly">');
 if(repType==='expenses')html=html.replace(/<option value="register" selected>/,'<option value="register">');
 return html};
/* client dashboard + gateway */
function dashClientId(){if(SESSION&&SESSION.role==='Client'&&SESSION.clientId)return SESSION.clientId;
 return dashClient||(DB.clients[0]&&DB.clients[0].id)||''}
window.setDashClient=id=>{dashClient=id;render()};
VIEWS.clientdash=function(){ensureNew();const cid=dashClientId();const c=DB.clients.find(x=>x.id===cid);
 if(!c)return '<div class="empty">No client selected.</div>';
 const ks=DB.cases.filter(k=>k.client===cid);ks.forEach(ensureBillingCase);
 const due=ks.reduce((s,k)=>s+caseDue(k),0),exp=expTotal(expForClient(cid));
 const upcoming=ks.filter(k=>k.status==='Running'&&k.next).sort((a,b)=>a.next.localeCompare(b.next));
 const meetings=DB.meetings.filter(m=>m.client===cid&&m.status==='Upcoming').sort((a,b)=>a.date.localeCompare(b.date));
 const hist=clientHistoryEvents(c).slice(0,12);
 return `<div class="row"><h2 style="margin:0">Client dashboard — ${esc(c.name)}</h2><span class="sp"></span>
 ${SESSION&&SESSION.role==='Client'?'<span class="pill ok">Signed in as client</span>':
 `<label style="flex:0 1 240px">Preview as client<select onchange="setDashClient(this.value)">${DB.clients.map(x=>`<option value="${x.id}" ${x.id===cid?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`}</div>
 <div class="grid" style="margin-top:16px">
 <div class="card kpi clickable" onclick="page='clientdash';render()"><b>${ks.filter(k=>k.status==='Running').length}</b><span>My running cases</span></div>
 <div class="card kpi"><b>${upcoming.length?fmt(upcoming[0].next):'—'}</b><span>Next hearing</span></div>
 <div class="card kpi"><b>${rawMoney(due)}</b><span>Payment due</span></div>
 <div class="card kpi"><b>${rawMoney(exp)}</b><span>Case expenses</span></div></div>
 ${due>0?`<div class="card" style="margin-bottom:16px"><div class="row"><div><h3 style="margin:0">Payment due ${rawMoney(due)}</h3>
 <div class="mut">Pay online by bKash, card or bank. <span class="pill warn">Gateway demo</span></div></div>
 <span class="sp"></span><button class="btn" onclick="gatewayPay('${cid}')">Pay now</button></div></div>`
 :'<div class="card" style="margin-bottom:16px"><b>No payment due.</b> <span class="mut">Thank you — your account is clear.</span></div>'}
 <h2>My cases</h2><div class="list">${ks.map(k=>{const miss=(k.checklist||[]).filter(d=>!d.done);
  return `<div class="item clickable" onclick="caseDetail('${k.id}')"><div><b>${esc(caseLabel(k))}</b> <span class="pill">${esc(k.category||'Active')}</span>
  <div class="mut">Counsel ${esc(k.handler||'—')} · Next hearing ${k.next?fmt(k.next)+' ('+esc(k.purpose||'')+')':'to be fixed'} · Documents ${miss.length?miss.length+' needed: '+miss.map(d=>esc(d.name)).join(', '):'complete ✓'} · Due ${rawMoney(caseDue(k))}</div></div>
  <span class="sp"></span>${caseDue(k)>0?`<button class="btn small" onclick="event.stopPropagation();gatewayPay('${cid}','${k.id}')">Pay now</button>`:''}</div>`}).join('')||'<div class="empty">No cases yet.</div>'}</div>
 <h2>Upcoming hearings &amp; meetings</h2><div class="list">
 ${upcoming.map(k=>`<div class="item clickable" onclick="caseDetail('${k.id}')"><span class="pill warn">${fmt(k.next)}</span><div><b>${esc(caseLabel(k))}</b><div class="mut">${esc(k.purpose||'')} · ${esc(k.bench||'')}</div></div></div>`).join('')}
 ${meetings.map(m=>`<div class="item clickable" onclick="meetingDetail('${m.id}')"><span class="pill">${fmt(m.date)} ${esc(m.time)}</span><div><b>Meeting</b> · ${esc(m.purpose)}<div class="mut">${esc(m.place)} · with ${esc(m.with||'—')}</div></div></div>`).join('')}
 ${(!upcoming.length&&!meetings.length)?'<div class="empty">Nothing upcoming.</div>':''}</div>
 <h2>My history</h2><div class="list">${hist.map(e=>`<div class="item ${e.case?'clickable':''}" ${e.case?`onclick="caseDetail('${e.case}')"`:''}><span class="pill grey">${esc(e.kind)}</span><div><b>${fmt(e.at)}</b> — ${esc(e.text)}</div></div>`).join('')||'<div class="empty">No history yet.</div>'}</div>`};
let gwMethod='bKash';
window.gwPick=function(m,btn){gwMethod=m;document.querySelectorAll('.gw-methods button').forEach(b=>b.classList.toggle('on',b===btn))};
window.gatewayPay=function(clientId,caseId){ensureNew();
 const ks=DB.cases.filter(k=>k.client===clientId&&(!caseId||k.id===caseId)&&caseDue(k)>0);
 if(!ks.length){toast('No payment due');return}
 const k=ks[0],due=caseDue(k);gwMethod='bKash';
 $('#dlg2body').innerHTML=`<h2>Online payment</h2>
 <p class="mut">${esc(caseLabel(k))} · ${esc(clientName(clientId))} · Outstanding <b>${rawMoney(due)}</b></p>
 <p><span class="pill warn">Gateway demo</span> <span class="mut">Checkout flow preview — live gateway (bKash / card / bank) connects at deployment. No real money moves in this demo.</span></p>
 <div class="gw-methods">
 <button class="on" onclick="gwPick('bKash',this)">📱 bKash</button>
 <button onclick="gwPick('card',this)">💳 Card</button>
 <button onclick="gwPick('bank',this)">🏦 Bank</button></div>
 <form id="gwform" style="padding:0">
 <label class="full">Amount (৳)<input id="gw-amount" type="number" min="1" max="${due}" value="${due}" required></label>
 <label class="full">Mobile / card / account reference<input id="gw-ref" placeholder="01XXXXXXXXX or last 4 digits"></label>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button>
 <button class="btn">Confirm payment (demo)</button></div></form>`;
 $('#gwform').onsubmit=e=>{e.preventDefault();const amount=+$('#gw-amount').value;
  if(!(amount>0)){toast('Enter amount');return}
  if(amount>due){toast('Amount exceeds outstanding '+rawMoney(due));return}
  ensureBillingCase(k);
  const inv=(k.invoices||[]).find(x=>invoicePaid(k,x.id)<x.amount);
  const pay={id:uid('pay'),date:todayISO(),amount,method:'gateway-'+gwMethod.toLowerCase(),ref:($('#gw-ref').value.trim()||'Gateway demo')+' · GW-'+Date.now().toString(36).toUpperCase(),invoiceId:inv?inv.id:''};
  k.payments.push(pay);k.feeReceived=billTotals(k).paid;
  DB.paymentRequests.push({id:uid('pr'),client:clientId,case:k.id,amount,method:gwMethod,status:'Paid (gateway demo)',at:todayISO(),ref:pay.ref});
  logActivity('Client paid online ('+gwMethod+', gateway demo) '+rawMoney(amount),k.id,clientId);
  save();render();
  $('#dlg2body').innerHTML=`<h2>✅ Payment recorded (gateway demo)</h2>
  <p>${rawMoney(amount)} via ${esc(gwMethod)} for ${esc(caseLabel(k))}.<br>
  Reference: ${esc(pay.ref)}<br>Remaining due: <b>${rawMoney(caseDue(k))}</b></p>
  <p class="mut">Demo checkout — no real money moved. Live gateway receipt will be issued here after integration.</p>
  <div class="row" style="justify-content:flex-end"><button class="btn ghost" onclick="printReceipt('${k.id}','${pay.id}')">Print receipt</button>
  <button class="btn" onclick="document.querySelector('#dlg2').close()">Done</button></div>`;
  toast('Payment recorded (gateway demo)')};
 $('#dlg2').showModal()};
/* client login role */
const chips=document.querySelector('#rolechips');
if(chips&&!chips.querySelector('[data-role="Client"]')){
 const b=document.createElement('button');b.dataset.role='Client';b.textContent='Client';
 b.onclick=()=>pickRole(b);chips.appendChild(b);
 const sel=document.createElement('label');sel.id='loginclient-wrap';sel.style.display='none';
 sel.innerHTML='Select client<select id="loginclient"></select>';
 chips.after(sel)}
function fillLoginClients(){const s=$('#loginclient');if(!s)return;
 /* Pilot privacy: never list client names on the unauthenticated sign-in
    screen. Client identity resolves from the member email at sign-in. */
 s.innerHTML=''}
fillLoginClients();
const _pickRoleNew=pickRole;
pickRole=function(b){_pickRoleNew(b);
 /* Client selector stays hidden: identity resolves from member email. */
 const wrap=$('#loginclient-wrap');if(wrap)wrap.style.display='none'};
const _doLoginNew=doLogin;
doLogin=function(){const role=document.querySelector('#rolechips button.on')?.dataset.role;
 _doLoginNew();if(!SESSION)return;
 if(role==='Client'){ensureNew();const cid=($('#loginclient')||{}).value||(DB.clients[0]||{}).id;
  SESSION.clientId=cid;SESSION.name=clientName(cid)+' (Client)';
  sessionStorage.setItem('mindlegal-session',JSON.stringify(SESSION));
  page='clientdash';applySession();render();toast('Welcome, '+clientName(cid))}};
const _applySessionNew=applySession;
applySession=function(){_applySessionNew();
 document.body.classList.toggle('client-mode',!!(SESSION&&SESSION.role==='Client'))};
/* render: ensure + client restriction + category DOM filter */
const _renderNew=render;
render=function(){ensureNew();
 if(SESSION&&SESSION.role==='Client'&&!['clientdash','meetings'].includes(page))page='clientdash';
 _renderNew();
 if((page==='command')&&catFilter!=='All'){
  document.querySelectorAll('#view table tr.clickable').forEach(tr=>{
   const m=(tr.getAttribute('onclick')||'').match(/caseDetail\('([^']+)'\)/);
   if(m){const k=caseById(m[1]);if(k&&(k.category||'Active')!==catFilter)tr.style.display='none'}})}
 applySession()};
ensureNew();
})();

/* Sign-in must always work: Enter key submits; a render failure from legacy
   saved data is caught, data sanitized + retried, and any remaining error is
   shown on the login card instead of silently doing nothing. */
(function(){
 const _login=doLogin;
 doLogin=function(){
  const err=$('#loginerr');if(err)err.textContent='';
  try{_login()}catch(e){
   try{sanitizeDB();if(SESSION){applySession();render();toast('Welcome, '+SESSION.name);return}}catch(e2){}
   if(SESSION){applySession();
    const v=$('#view');if(v)v.innerHTML='<div class="card"><h2>Workspace data needs repair</h2><p class="mut">Signed in, but saved workspace data could not be displayed. Reset to starting data to continue — export a backup first if you can.</p><button class="btn" onclick="resetData()">Reset workspace</button></div>';
    toast('Signed in — workspace data needs repair');return}
   if(err)err.textContent='Sign-in failed: '+((e&&e.message)||e)+' — try Reset workspace or clear site data.'}};
 ['#loginemail','#loginpass','#loginclient'].forEach(sel=>{
  const el=$(sel);if(el)el.addEventListener('keydown',e=>{
   if(e.key==='Enter'){e.preventDefault();doLogin()}})});
})();

applyTheme();

applySession();
try{render()}catch(e){try{sanitizeDB();render()}catch(e2){
 const err=$('#loginerr');if(err&&!SESSION)err.textContent='Workspace data could not load — sign in to repair, or clear site data.'}}
;
/* ===== Members & Access — full RBAC =====
   Owner/Admin adds members from the dashboard and chooses per-module
   view/create/edit/delete + special permissions per member. Role presets
   fill the matrix; every member can be customized. Enforcement: nav +
   page guard, fees masking, major action buttons disabled. */
(function(){
const RBAC_MODULES=[['oneview','One View'],['cases','Cases'],['diary','Diary'],['clients','Clients'],
 ['files','Files'],['billing','Billing'],['expenses','Expenses'],['hr','HR'],['meetings','Meetings'],
 ['deadlines','Deadlines'],['reports','Reports'],['reminders','Reminders'],['archive','Archive'],
 ['settings','Settings / Members']];
const RBAC_ACTIONS=['view','create','edit','delete'];
const RBAC_SPECIAL=[['fees','See fees & billing amounts'],['payroll','See payroll / salaries'],
 ['export','Export / print reports'],['notify','Notify clients'],['approveLeave','Approve leave']];
const RBAC_ROLES=['Owner','Admin','Counsel','Junior','Clerk','Accountant','Viewer','Client'];
const PAGE_MODULE={command:'oneview',today:'oneview',activity:'oneview',diary:'diary',courtlists:'diary',
 cases:'cases',matters:'cases',work:'cases',clients:'clients',clientdash:'clients',files:'files',
 chamber:'settings',reminders:'reminders',reports:'reports',deadlines:'deadlines',meetings:'meetings',
 hr:'hr',members:'settings'};
const blankPerms=()=>{const p={special:{}};RBAC_MODULES.forEach(([m])=>p[m]={view:false,create:false,edit:false,delete:false});
 RBAC_SPECIAL.forEach(([s])=>p.special[s]=false);return p};
function presetPerms(role){const p=blankPerms();
 const set=(mods,acts)=>mods.forEach(m=>acts.forEach(a=>{if(p[m])p[m][a]=true}));
 const spec=list=>list.forEach(s=>p.special[s]=true);
 if(role==='Owner'||role==='Admin'){RBAC_MODULES.forEach(([m])=>RBAC_ACTIONS.forEach(a=>p[m][a]=true));
  RBAC_SPECIAL.forEach(([s])=>p.special[s]=true);return p}
 if(role==='Counsel'){set(['oneview','cases','diary','clients','files','meetings','deadlines','reminders','reports','archive'],['view','create','edit']);
  set(['billing','expenses','hr'],['view']);spec(['export','notify'])}
 else if(role==='Junior'){set(['oneview','cases','diary','clients','files','deadlines','meetings','reminders'],['view','create','edit']);
  set(['archive'],['view']);spec(['notify'])}
 else if(role==='Clerk'){set(['oneview','diary','cases','clients','files','deadlines','reminders','archive'],['view','create','edit']);
  spec(['notify'])}
 else if(role==='Accountant'){set(['oneview','clients','billing','expenses','reports','reminders'],['view','create','edit']);
  set(['cases'],['view']);spec(['fees','export','notify'])}
 else if(role==='Viewer'){set(['oneview','cases','diary','clients','files','reports','deadlines','meetings'],['view'])}
 else if(role==='Client'){set(['clients','meetings'],['view']);spec(['fees'])}
 return p}
function normalizePerms(raw,role){const base=presetPerms(role||'Viewer');
 if(!raw||typeof raw!=='object')return base;
 RBAC_MODULES.forEach(([m])=>{if(raw[m]&&typeof raw[m]==='object')
  RBAC_ACTIONS.forEach(a=>{if(typeof raw[m][a]==='boolean')base[m][a]=raw[m][a]})});
 if(raw.special&&typeof raw.special==='object')
  RBAC_SPECIAL.forEach(([s])=>{if(typeof raw.special[s]==='boolean')base.special[s]=raw.special[s]});
 return base}
const isCustom=m=>JSON.stringify(normalizePerms(m.perms,m.role))!==JSON.stringify(presetPerms(m.role));
function seedMembers(){const t=todayISO();const mk=(id,name,email,role,extra)=>Object.assign(
 {id,name,email,role,status:'Active',perms:presetPerms(role),lastActive:addDays(t,-1),inviteToken:''},extra||{});
 const counsel=mk('mb-counsel','Counsel — Senior','counsel@chamber.example','Counsel');
 counsel.perms.special.fees=true; /* customized: senior counsel sees fees */
 const acct=mk('mb-acct','Accountant — Farhana','accounts@chamber.example','Accountant');
 return [mk('mb-owner','Owner (Advocate)','owner@chamber.example','Owner',{lastActive:t}),
  counsel,
  mk('mb-junior','Junior — Tanvir','junior@chamber.example','Junior'),
  mk('mb-clerk','Clerk — Mamun','clerk@chamber.example','Clerk'),
  acct,
  mk('mb-viewer','Viewer — Intern','viewer@chamber.example','Viewer',{lastActive:addDays(t,-4)}),
  mk('mb-client','Arif Rahman (Client)','client@chamber.example','Client',{clientId:'c1'}),
  mk('mb-old','Former Clerk — Sumon','sumon@chamber.example','Clerk',{status:'Deactivated',lastActive:addDays(t,-40)})]}
function ensureMembers(){
 if(!Array.isArray(DB.members)||!DB.members.length)DB.members=seedMembers();
 DB.members=DB.members.filter(m=>m&&typeof m==='object');
 DB.members.forEach((m,i)=>{m.id=String(m.id||('mb-'+i));m.name=m.name||'Member';
  m.email=(m.email||'').toLowerCase();m.role=RBAC_ROLES.includes(m.role)?m.role:'Viewer';
  m.status=m.status==='Deactivated'?'Deactivated':'Active';
  m.perms=normalizePerms(m.perms,m.role);m.lastActive=m.lastActive||''});
 if(!DB.members.some(m=>m.role==='Owner'&&m.status==='Active'))
  DB.members.unshift(seedMembers()[0]);
 return DB.members}
window.ensureMembers=ensureMembers;
const memberByEmail=email=>ensureMembers().find(m=>m.email===String(email||'').trim().toLowerCase());
const currentMember=()=>SESSION&&SESSION.memberId?ensureMembers().find(m=>m.id===SESSION.memberId):null;
function currentPerms(){
 if(!SESSION)return presetPerms('Owner');
 const m=currentMember();
 if(m)return normalizePerms(m.perms,m.role);
 if(SESSION.role==='Owner')return presetPerms('Owner');
 if(SESSION.role==='Client')return presetPerms('Client');
 return presetPerms(SESSION.role)}
window.currentPerms=currentPerms;
const can=(mod,act)=>{const p=currentPerms();return !!(p[mod]&&p[mod][act||'view'])};
const canSpecial=s=>!!currentPerms().special[s];
window.rbacCan=can;window.rbacCanSpecial=canSpecial;
const isOwnerLike=()=>{const m=currentMember();
 return !SESSION||SESSION.role==='Owner'&&(!m||m.role==='Owner'||m.role==='Admin')||can('settings','view')};

/* page + nav registration */
if(!PAGES.some(p=>p[0]==='members'))PAGES.push(['members','🔐','Members & Access']);
const _g=NAV_GROUPS.find(x=>x[0]==='chamber-ops');
if(_g&&!_g[2].includes('members'))_g[2].push('members');
PAGE_SUB.members='Add members and choose exactly what access each person gets';
if(typeof BN_MAP!=='undefined')Object.assign(BN_MAP,{
 'Members & Access':'সদস্য ও প্রবেশাধিকার','Add member':'সদস্য যোগ করুন','Permissions':'অনুমতি',
 'Permission matrix':'অনুমতির তালিকা','Role':'ভূমিকা','Member':'সদস্য','Members':'সদস্য',
 'Active members':'সক্রিয় সদস্য','Deactivated':'নিষ্ক্রিয়','Deactivate':'নিষ্ক্রিয় করুন',
 'Activate':'সক্রিয় করুন','Remove member':'সদস্য সরান','Invite link':'আমন্ত্রণ লিংক',
 'Copy invite link':'আমন্ত্রণ লিংক কপি করুন','Last active':'শেষ সক্রিয়','Custom access':'কাস্টম প্রবেশাধিকার',
 'Role preset':'ভূমিকার প্রিসেট','View':'দেখুন','Create':'তৈরি করুন','Delete':'মুছুন',
 'See fees & billing amounts':'ফি ও বিলিংয়ের পরিমাণ দেখুন','See payroll / salaries':'বেতনের তথ্য দেখুন',
 'Export / print reports':'প্রতিবেদন এক্সপোর্ট / প্রিন্ট','Notify clients':'মক্কেলকে বার্তা দিন',
 'Approve leave':'ছুটি অনুমোদন করুন','Settings / Members':'সেটিংস / সদস্য',
 'Sign in as member':'সদস্য হিসেবে সাইন ইন করুন','Accountant':'হিসাবরক্ষক','Viewer':'দর্শক',
 'Admin':'অ্যাডমিন','Client':'মক্কেল','Save member':'সদস্য সংরক্ষণ করুন','Edit member':'সদস্য সম্পাদনা করুন'});


/* declutter helpers: grouped matrix + compact access chips */
const RBAC_GROUPS=[
 ['Practice',[['oneview','One View'],['cases','Cases'],['diary','Diary'],['clients','Clients'],['files','Files']]],
 ['Operations',[['meetings','Meetings'],['deadlines','Deadlines'],['reminders','Reminders'],['archive','Archive']]],
 ['Finance & admin',[['billing','Billing'],['expenses','Expenses'],['hr','HR'],['reports','Reports'],['settings','Settings / Members']]]];
const memberInitials=name=>String(name||'M').replace(/\(.*?\)/g,'').split(/[\s—-]+/).filter(Boolean).slice(0,2).map(x=>x[0].toUpperCase()).join('')||'M';
function accessChips(m){const p=normalizePerms(m.perms,m.role);
 const mods=RBAC_MODULES.filter(([mod])=>p[mod].view).map(([,l])=>l);
 const sp=RBAC_SPECIAL.filter(([sp])=>p.special[sp]).map(([,l])=>l.split(' /')[0].replace('See ',''));
 const all=[...mods,...sp];if(!all.length)return '<span class="access-chip muted-chip">No module access</span>';
 const shown=all.slice(0,4),extra=all.length-shown.length;
 return shown.map(x=>`<span class="access-chip">${esc(x)}</span>`).join('')+(extra?`<span class="access-chip more-chip" title="${esc(all.slice(4).join(', '))}">+${extra} more</span>`:'')}
function groupedMatrixHTML(perms,editable){
 return `<div class="rbac-groups">${RBAC_GROUPS.map(([gname,mods],gi)=>{
  const on=mods.reduce((n,[mod])=>n+RBAC_ACTIONS.filter(a=>perms[mod][a]).length,0);
  return `<details class="rbac-group" ${gi===0?'open':''}>
   <summary><span>${gname}</span><span class="rbac-group-count">${on} on</span></summary>
   <div class="rbac-matrix-wrap"><table class="rbac-matrix" ${editable&&gi===0?'id="mb-matrix"':''}>
   <thead><tr><th>Module</th>${RBAC_ACTIONS.map(a=>`<th>${a[0].toUpperCase()+a.slice(1)}</th>`).join('')}</tr></thead>
   <tbody>${mods.map(([mod,label])=>`<tr><td>${label}</td>${RBAC_ACTIONS.map(a=>editable
     ?`<td><input type="checkbox" data-perm="${mod}:${a}" ${perms[mod][a]?'checked':''} aria-label="${label} ${a}"></td>`
     :`<td class="${perms[mod][a]?'perm-yes':'perm-no'}">${perms[mod][a]?'✓':'—'}</td>`).join('')}</tr>`).join('')}</tbody>
   </table></div></details>`}).join('')}</div>`}

/* members page */
const permSummary=m=>{const p=normalizePerms(m.perms,m.role);
 const mods=RBAC_MODULES.filter(([mod])=>p[mod].view).map(([,l])=>l);
 const sp=RBAC_SPECIAL.filter(([s])=>p.special[s]).map(([,l])=>l.split(' /')[0].replace('See ',''));
 return (mods.length?mods.join(', '):'No module access')+(sp.length?' · '+sp.join(', '):'')};
VIEWS.members=function(){ensureMembers();
 if(!can('settings','view'))return `<div class="empty">🔐 Members &amp; Access is owner-only.
  Ask the chamber Owner/Admin to change your access.</div>`;
 const ms=DB.members.filter(m=>matchQ(m.name+' '+m.email+' '+m.role));
 return `<div class="members-page">
 <div class="members-toolbar">
  <p class="members-intro">Add your members and choose whom you give what access — per module, per person.</p>
  <button class="btn" onclick="memberForm()">+ Add member</button>
 </div>
 <div class="grid members-kpis">
  <div class="card kpi"><b>${DB.members.length}</b><span>Members</span><small>People in this workspace</small></div>
  <div class="card kpi"><b>${DB.members.filter(m=>m.status==='Active').length}</b><span>Active members</span><small>Can sign in now</small></div>
  <div class="card kpi"><b>${new Set(DB.members.map(m=>m.role)).size}</b><span>Roles in use</span><small>Role presets assigned</small></div>
  <div class="card kpi"><b>${DB.members.filter(isCustom).length}</b><span>Custom access</span><small>Adjusted beyond preset</small></div>
 </div>
 <div class="member-grid">${ms.map(m=>`<article class="member-card clickable ${m.status!=='Active'?'is-off':''}" onclick="memberDetail('${m.id}')">
   <div class="member-card-head">
    <span class="member-avatar" aria-hidden="true">${esc(memberInitials(m.name))}</span>
    <div class="member-ident">
     <div class="member-name-row"><b>${esc(m.name)}</b><span class="pill ${m.role==='Owner'?'ok':''}">${esc(m.role)}</span>${isCustom(m)?'<span class="pill warn">Custom</span>':''}</div>
     <div class="member-meta">${esc(m.email)}</div>
     <div class="member-meta">Last active ${m.lastActive?fmt(m.lastActive):'never'}</div>
    </div>
    <span class="pill ${m.status==='Active'?'ok':'bad'} member-status">${esc(m.status)}</span>
   </div>
   <div class="member-access"><span class="member-access-label">Access</span><div class="access-chips">${accessChips(m)}</div></div>
   <div class="member-actions">
    <button class="btn small" onclick="event.stopPropagation();memberForm('${m.id}')">Edit</button>
    <button class="btn ghost small" onclick="event.stopPropagation();memberInvite('${m.id}')">Invite</button>
    ${m.status==='Active'
     ?`<button class="btn ghost small" onclick="event.stopPropagation();memberToggle('${m.id}')">Deactivate</button>`
     :`<button class="btn ghost small" onclick="event.stopPropagation();memberToggle('${m.id}')">Activate</button>`}
    <button class="btn ghost small danger-btn" onclick="event.stopPropagation();memberRemove('${m.id}')">Remove</button>
   </div>
  </article>`).join('')||'<div class="empty">No members match.</div>'}</div>
 <p class="mut members-footnote">Members sign in from the login screen by choosing their name/email.
 Access changes apply at their next sign-in and immediately to page guards.</p></div>`};
window.memberDetail=function(id){const m=ensureMembers().find(x=>x.id===id);if(!m)return;
 const p=normalizePerms(m.perms,m.role);
 openDrawer(`<div class="drawer-section member-drawer-head">
 <div class="row"><span class="pill">${esc(m.role)}</span>
 <span class="pill ${m.status==='Active'?'ok':'bad'}">${esc(m.status)}</span>
 ${isCustom(m)?'<span class="pill warn">Custom access</span>':''}
 <span class="sp"></span><button class="btn ghost small" onclick="closeDrawer()">✕ Close</button></div>
 <div class="member-drawer-ident"><span class="member-avatar large" aria-hidden="true">${esc(memberInitials(m.name))}</span>
 <div><h2>${esc(m.name)}</h2><div class="mut">${esc(m.email)}</div></div></div></div>
 <div class="drawer-section"><h3>Details</h3>
 <dl class="kv"><dt>Email</dt><dd>${esc(m.email)}</dd><dt>Role</dt><dd>${esc(m.role)}${isCustom(m)?' (custom access)':' (role preset)'}</dd>
 <dt>Last active</dt><dd>${m.lastActive?fmt(m.lastActive):'never'}</dd></dl></div>
 <div class="drawer-section"><h3>Special permissions</h3>
 <div class="access-chips">${RBAC_SPECIAL.filter(([sp])=>p.special[sp]).map(([,l])=>`<span class="access-chip">${esc(l)}</span>`).join('')||'<span class="access-chip muted-chip">None</span>'}</div></div>
 <div class="drawer-section"><h3>Permission matrix</h3>${groupedMatrixHTML(p,false)}</div>
 <div class="drawer-section member-drawer-actions">
 <button class="btn small" onclick="memberForm('${m.id}')">Edit access</button>
 <button class="btn ghost small" onclick="memberInvite('${m.id}')">Copy invite link</button>
 <button class="btn ghost small" onclick="memberToggle('${m.id}');memberDetail('${m.id}')">${m.status==='Active'?'Deactivate':'Activate'}</button>
 </div>`)};

/* add / edit member with matrix */
function matrixHTML(perms){return `<div id="mb-matrix-root">${groupedMatrixHTML(perms,true)}
 <section class="rbac-special-card"><h3>Special permissions</h3>
 <p class="mut">Sensitive access, granted separately from module permissions.</p>
 <div class="rbac-special">
 ${RBAC_SPECIAL.map(([sp,label])=>`<label class="rbac-check"><input type="checkbox" data-special="${sp}" ${perms.special[sp]?'checked':''}> <span>${label}</span></label>`).join('')}
 </div></section></div>`}
window.memberPresetFill=function(role){
 const p=presetPerms(role);
 document.querySelectorAll('#mb-matrix-root [data-perm]').forEach(cb=>{
  const [mod,act]=cb.dataset.perm.split(':');cb.checked=!!p[mod][act]});
 document.querySelectorAll('[data-special]').forEach(cb=>{cb.checked=!!p.special[cb.dataset.special]});
 document.querySelectorAll('.role-preset-chip').forEach(ch=>ch.classList.toggle('on',ch.dataset.role===role));
 document.querySelectorAll('#mb-matrix-root .rbac-group').forEach((g,gi)=>{const mods=RBAC_GROUPS[gi][1];
  const on=mods.reduce((n,[mod])=>n+RBAC_ACTIONS.filter(a=>p[mod][a]).length,0);
  const c=g.querySelector('.rbac-group-count');if(c)c.textContent=on+' on'});
 const cw=$('#mb-client-wrap');if(cw)cw.style.display=role==='Client'?'grid':'none'};
window.memberRoleChip=function(role){const sel=$('#mb-role');if(sel)sel.value=role;memberPresetFill(role)};
window.memberForm=function(id){ensureMembers();
 if(!can('settings','edit')&&!can('settings','create')){toast('Members & Access is owner-only');return}
 const m=id?DB.members.find(x=>x.id===id):null;
 const role=m?m.role:'Counsel',perms=m?normalizePerms(m.perms,m.role):presetPerms(role);
 $('#dlg2body').innerHTML=`<div class="member-form-head"><h2>${m?'Edit member':'Add member'}</h2>
 <p class="mut">Start from a role preset, then fine-tune exactly what this person may view, create, edit and delete.</p></div>
 <form id="mbform" class="member-form" style="padding:0">
 <label>Full name<input id="mb-name" required value="${esc(m?m.name:'')}" placeholder="e.g. Counsel — Rahman"></label>
 <label>Email<input id="mb-email" type="email" required value="${esc(m?m.email:'')}" placeholder="name@yourchamber.com"></label>
 <div class="full role-preset-field"><span class="field-label">Role preset</span>
  <div class="role-preset-chips">${RBAC_ROLES.map(r=>`<button type="button" class="role-preset-chip ${r===role?'on':''}" data-role="${r}" onclick="memberRoleChip('${r}')">${r}</button>`).join('')}</div>
  <label class="role-preset-select">Role<select id="mb-role" onchange="memberPresetFill(this.value)">
  ${RBAC_ROLES.map(r=>`<option ${r===role?'selected':''}>${r}</option>`).join('')}</select></label></div>
 <label>Status<select id="mb-status">
  <option ${(!m||m.status==='Active')?'selected':''}>Active</option>
  <option ${m&&m.status==='Deactivated'?'selected':''}>Deactivated</option></select></label>
 <label id="mb-client-wrap" style="display:${role==='Client'?'grid':'none'}">Linked client
  <select id="mb-client">${DB.clients.map(c=>`<option value="${c.id}" ${m&&m.clientId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
 <div class="full member-matrix-head"><h3>Permission matrix</h3>
 <span class="mut">Grouped by area — expand a group to adjust its modules.</span></div>
 <div class="full">${matrixHTML(perms)}</div>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button>
 <button class="btn">${m?'Save member':'Add member'}</button></div></form>`;
 $('#mbform').onsubmit=e=>{e.preventDefault();
  const name=$('#mb-name').value.trim(),email=$('#mb-email').value.trim().toLowerCase(),
   newRole=$('#mb-role').value,status=$('#mb-status').value;
  if(!name||!email.includes('@')){toast('Enter name and valid email');return}
  if(DB.members.some(x=>x.email===email&&(!m||x.id!==m.id))){toast('A member with this email already exists');return}
  const p=blankPerms();
  document.querySelectorAll('#mb-matrix-root [data-perm]').forEach(cb=>{
   const [mod,act]=cb.dataset.perm.split(':');p[mod][act]=cb.checked});
  document.querySelectorAll('[data-special]').forEach(cb=>{p.special[cb.dataset.special]=cb.checked});
  if(newRole==='Owner'){const full=presetPerms('Owner');Object.assign(p,full)}
  const actor=SESSION?SESSION.name:'Owner (Advocate)';
  if(m){const before=m.role+'/'+m.status;
   Object.assign(m,{name,email,role:newRole,status,perms:p,
    clientId:newRole==='Client'?$('#mb-client').value:undefined});
   logActivity('Updated member access: '+name+' ('+before+' → '+newRole+'/'+status+')','','',actor);
   toast('Member access updated')}
  else{const nm={id:'mb-'+Date.now().toString(36),name,email,role:newRole,status,perms:p,
    lastActive:'',inviteToken:'',clientId:newRole==='Client'?$('#mb-client').value:undefined};
   DB.members.push(nm);
   logActivity('Added member: '+name+' as '+newRole+' ('+email+')','','',actor);
   toast('Member added — copy their invite link')}
  if(newRole!=='Client'&&!DB.team.some(t=>t.name===name))DB.team.push({name,role:newRole});
  save();fillMemberLogin();$('#dlg2').close();page='members';render()};
 $('#dlg2').showModal()};
window.memberInvite=function(id){const m=ensureMembers().find(x=>x.id===id);if(!m)return;
 if(!m.inviteToken){const b=new Uint8Array(18);crypto.getRandomValues(b);m.inviteToken='inv-'+[...b].map(x=>x.toString(16).padStart(2,'0')).join('')}
 const link=location.href.split('#')[0]+'#invite='+m.inviteToken+'&email='+encodeURIComponent(m.email);
 logActivity('Created invite link for member '+m.name+' ('+m.role+')','','',SESSION?SESSION.name:'Owner (Advocate)');
 save();
 const done=()=>toast('Invite link copied for '+m.name+' (demo)');
 if(navigator.clipboard&&navigator.clipboard.writeText)
  navigator.clipboard.writeText(link).then(done).catch(()=>prompt('Copy invite link (demo)',link));
 else prompt('Copy invite link (demo)',link)};
window.memberToggle=function(id){const m=ensureMembers().find(x=>x.id===id);if(!m)return;
 if(SESSION&&SESSION.memberId===id){toast('You cannot deactivate yourself');return}
 if(m.role==='Owner'&&m.status==='Active'&&
   DB.members.filter(x=>x.role==='Owner'&&x.status==='Active').length<=1){
  toast('Cannot deactivate the last active Owner');return}
 m.status=m.status==='Active'?'Deactivated':'Active';
 logActivity((m.status==='Active'?'Activated member: ':'Deactivated member: ')+m.name+' ('+m.role+')','','',SESSION?SESSION.name:'Owner (Advocate)');
 save();fillMemberLogin();render();toast(m.name+' '+m.status.toLowerCase())};
window.memberRemove=function(id){const m=ensureMembers().find(x=>x.id===id);if(!m)return;
 if(SESSION&&SESSION.memberId===id){toast('You cannot remove yourself');return}
 if(m.role==='Owner'&&DB.members.filter(x=>x.role==='Owner').length<=1){
  toast('Cannot remove the last Owner');return}
 if(!confirm('Remove member '+m.name+' ('+m.role+')? Their access ends immediately.'))return;
 DB.members=DB.members.filter(x=>x.id!==id);
 logActivity('Removed member: '+m.name+' ('+m.role+', '+m.email+')','','',SESSION?SESSION.name:'Owner (Advocate)');
 save();fillMemberLogin();closeDrawer();render();toast('Member removed')};

/* login: no member selector on the sign-in screen (pilot privacy — member
   names/roles/emails must not be listed before authentication). Members
   sign in by typing their own email; role resolves from the member record.
   Kept as a no-op because member add/edit/remove flows call it. */
function fillMemberLogin(){const wrap=$('#loginmember-wrap');if(wrap)wrap.remove()}
window.fillMemberLogin=fillMemberLogin;
fillMemberLogin();

/* doLogin wrapper: resolve member, block deactivated, fees via role */
const _doLoginRBAC=doLogin;
doLogin=function(){ensureMembers();
 const email=($('#loginemail')||{}).value||'';
 const m=memberByEmail(email);
 if(m&&m.status!=='Active'){const err=$('#loginerr');
  if(err)err.textContent='This member account is deactivated. Ask the chamber Owner/Admin to reactivate it.';
  toast('Member deactivated');return}
 _doLoginRBAC();
 if(!SESSION)return;
 if(m){SESSION.memberId=m.id;SESSION.displayRole=m.role;SESSION.name=m.name;SESSION.email=m.email;
  if(m.role==='Client'){SESSION.role='Client';SESSION.clientId=m.clientId||SESSION.clientId||
   (DB.clients[0]||{}).id;SESSION.name=m.name}
  else SESSION.role=(m.perms.special.fees||m.role==='Owner'||m.role==='Admin')?'Owner':m.role;
  m.lastActive=todayISO();save();
  sessionStorage.setItem('mindlegal-session',JSON.stringify(SESSION));
  page=m.role==='Client'?'clientdash':(can('oneview','view')?'command':firstAllowedPage());
  applySession();render();toast('Welcome, '+m.name+' ('+m.role+')')}
 else if(SESSION.role==='Junior'||SESSION.role==='Clerk'){
  const seed=DB.members.find(x=>x.role===SESSION.role&&x.status==='Active');
  if(seed){SESSION.memberId=seed.id;SESSION.displayRole=seed.role;
   sessionStorage.setItem('mindlegal-session',JSON.stringify(SESSION));applySession();render()}}};
function firstAllowedPage(){
 const order=['command','today','diary','cases','clients','files','deadlines','meetings',
  'reminders','reports','hr','members','clientdash'];
 return order.find(p=>can(PAGE_MODULE[p]||'oneview','view'))||'command'}

/* applySession: show real role, not fees-mapping role */
const _applyRBAC=applySession;
applySession=function(){_applyRBAC();
 const who=$('#whoami');
 if(who&&SESSION)who.innerHTML='<b style="color:#fff">'+esc(SESSION.name)+'</b><br>'+
  esc(SESSION.displayRole||SESSION.role)+' · '+esc(SESSION.email)+'<br>'};

/* enforcement in render */
function guardButtons(){
 if(!SESSION||SESSION.role==='Client')return;
 const p=currentPerms();
 const dis=(btn,why)=>{btn.disabled=true;btn.classList.add('rbac-disabled');
  btn.title='No permission: '+why;btn.setAttribute('aria-disabled','true')};
 document.querySelectorAll('#view button, .top button').forEach(btn=>{
  const oc=btn.getAttribute('onclick')||'',tx=btn.textContent.trim();
  if(/openForm\('case'\)/.test(oc)&&!p.cases.create)dis(btn,'Cases create');
  else if(/openForm\('client'\)/.test(oc)&&!p.clients.create)dis(btn,'Clients create');
  else if(/openForm\('matter'\)/.test(oc)&&!p.cases.create)dis(btn,'Cases create');
  else if(/openForm\('task'\)|openForm\('order'\)/.test(oc)&&!p.cases.create)dis(btn,'Cases create');
  else if(/openForm\('doc'\)/.test(oc)&&!p.files.create)dis(btn,'Files create');
  else if(/memberForm\(\)/.test(oc)&&!p.settings.create)dis(btn,'Settings / Members create');
  else if(/meetingForm/.test(oc)&&!p.meetings.create)dis(btn,'Meetings create');
  else if(/deadlineForm/.test(oc)&&!p.deadlines.create)dis(btn,'Deadlines create');
  else if(/expenseForm/.test(oc)&&!p.expenses.create)dis(btn,'Expenses create');
  else if(/leaveForm/.test(oc)&&!p.hr.create)dis(btn,'HR create');
  else if(/leaveDecision\([^)]*'Approved'\)/.test(oc)&&!p.special.approveLeave)dis(btn,'Approve leave');
  else if(/disposeCase|memberRemove|toggleArchive/.test(oc)&&
    !p.cases.delete&&!p.archive.delete&&!p.settings.delete)dis(btn,'Delete');
  else if(/export|Export CSV|download/i.test(oc+' '+tx)&&!p.special.export&&
    /csv|export/i.test(oc+' '+tx))dis(btn,'Export');
  else if(/notifyComposer|meetingNotify|Send reminder|Notify client/.test(oc+' '+tx)&&
    !p.special.notify)dis(btn,'Notify clients');
  else if(/billingForm|convertQuotation|retainer|gatewayPay/.test(oc)&&
    !p.billing.edit&&SESSION.role!=='Client')dis(btn,'Billing edit')});
 /* payroll masking when fees allowed but payroll not */
 if(page==='hr'&&!p.special.payroll){
  document.querySelectorAll('#view .item,#view .card').forEach(el=>{
   if(/payroll|salary/i.test(el.textContent))el.style.display='none'})}
 if(page==='reports'&&!p.special.export){
  document.querySelectorAll('#view button').forEach(btn=>{
   if(/csv|print|export/i.test(btn.textContent))dis(btn,'Export')})}}
function guardNav(){
 if(!SESSION)return;
 document.querySelectorAll('#nav .nav-item').forEach(btn=>{
  const m=(btn.getAttribute('onclick')||'').match(/page='([^']+)'/);
  if(!m)return;const pid=m[1];
  if(SESSION.role==='Client'){if(!['clientdash','meetings'].includes(pid))btn.style.display='none';return}
  if(!can(PAGE_MODULE[pid]||'oneview','view'))btn.style.display='none'});
 document.querySelectorAll('#nav .nav-group').forEach(gr=>{
  const visible=[...gr.querySelectorAll('.nav-item')].some(b=>b.style.display!=='none');
  if(!visible)gr.style.display='none'})}
const _renderRBAC=render;
render=function(){ensureMembers();
 if(SESSION&&SESSION.role!=='Client'){
  const mod=PAGE_MODULE[page];
  if(mod&&!can(mod,'view')){const dest=firstAllowedPage();
   if(dest!==page){page=dest;setTimeout(()=>toast('No access to that page — ask Owner/Admin'),50)}}}
 _renderRBAC();guardNav();guardButtons()};

/* drawer sections: billing/expenses visibility */
const _caseDetailRBAC=caseDetail;
caseDetail=function(id){_caseDetailRBAC(id);
 if(!SESSION||SESSION.role==='Client')return;
 const d=$('#drawer');if(!d)return;const p=currentPerms();
 if(!p.billing.view)d.querySelectorAll('h3').forEach(h=>{
  if(/billing|retainer/i.test(h.textContent)){let n=h;
   while(n){const nx=n.nextElementSibling;n.style.display='none';
    if(nx&&nx.tagName==='H3')break;n=nx}}});
 if(!p.expenses.view){const ex=d.querySelector('#case-expenses');if(ex)ex.style.display='none'}};
const _clientDetailRBAC=clientDetail;
clientDetail=function(id){_clientDetailRBAC(id);
 if(!SESSION||SESSION.role==='Client')return;
 const d=$('#drawer');if(!d)return;const p=currentPerms();
 if(!p.expenses.view){const ex=d.querySelector('#client-expenses');if(ex)ex.style.display='none'}
 if(!p.billing.view)d.querySelectorAll('h3').forEach(h=>{
  if(/billing|retainer/i.test(h.textContent))h.style.display='none'})};

ensureMembers();fillMemberLogin();
if(SESSION){applySession();try{render()}catch(e){}}
})();
;
/* ===== Client dashboard v2: client-only nav + interactive rich portal ===== */
(function(){
if(typeof BN_MAP!=='undefined')Object.assign(BN_MAP,{
 'My running cases':'আমার চলমান মামলা','Documents needed':'প্রয়োজনীয় নথি','My cases':'আমার মামলা',
 'Hearing timeline':'শুনানির সময়রেখা','Payments & invoices':'পরিশোধ ও ইনভয়েস','Expense summary':'খরচের সারসংক্ষেপ',
 'Upload documents':'নথি আপলোড করুন','Upcoming meetings':'আসন্ন সাক্ষাৎ','Message the chamber':'চেম্বারে বার্তা পাঠান',
 'Notifications':'বিজ্ঞপ্তি','My history':'আমার ইতিহাস','Search my cases':'আমার মামলা খুঁজুন',
 'Confirm meeting':'সাক্ষাৎ নিশ্চিত করুন','Request reschedule':'সময় পরিবর্তনের অনুরোধ','Send message':'বার্তা পাঠান',
 'Mark uploaded':'আপলোড হয়েছে','Fee paid vs due':'পরিশোধিত বনাম বকেয়া ফি','Next action':'পরবর্তী করণীয়',
 'Preview client dashboard':'মক্কেল ড্যাশবোর্ড দেখুন','Exit preview':'প্রিভিউ বন্ধ করুন','Welcome back':'আবার স্বাগতম',
 'Call counsel':'আইনজীবীকে কল করুন','Email counsel':'আইনজীবীকে ইমেইল করুন','WhatsApp counsel':'আইনজীবীকে হোয়াটসঅ্যাপ করুন',
 'All':'সব','Payments':'পরিশোধ','Documents':'নথি','Meetings':'সাক্ষাৎ','Cases':'মামলা',
 'Overview':'সারসংক্ষেপ','My Cases':'আমার মামলা','Documents & Meetings':'নথি ও সাক্ষাৎ'});
const isClient=()=>!!(SESSION&&(SESSION.role==='Client'||SESSION.displayRole==='Client'));
window._clientPreview=false;window.cdHist='all';window.cdOpen={};window.cdTab='overview';window._cdSessionKey=null;
const raw=n=>'৳'+Number(n||0).toLocaleString('en-IN');
const daysTo=iso=>iso?Math.round((new Date(iso+'T00:00')-new Date(todayISO()+'T00:00'))/864e5):null;
const cdId=()=>isClient()?(SESSION.clientId||window.dashClient||(DB.clients[0]||{}).id):(window.dashClient||(DB.clients[0]||{}).id);
function ensureCD(){ensureNew();
 if(!Array.isArray(DB.clientMessages))DB.clientMessages=[];
 if(!Array.isArray(DB.notifications))DB.notifications=[];
 const phones={'Owner (Advocate)':'01700000011','Junior — Tanvir':'01700000012','Clerk — Mamun':'01700000013','Counsel — Senior':'01700000014'};
 (DB.staff||[]).forEach(x=>{if(!x.phone&&phones[x.name])x.phone=phones[x.name]});
 return DB}
function counselContact(name){ensureCD();
 const st=(DB.staff||[]).find(x=>x.name===name)||{};
 const mb=(DB.members||[]).find(x=>x.name===name)||{};
 const phone=st.phone||'01700000011',email=mb.email||'owner@chamber.example';
 const intl='880'+String(phone).replace(/\D/g,'').replace(/^880/,'').replace(/^0/,'');
 return{phone,email,wa:'https://wa.me/'+intl+'?text='+encodeURIComponent('Assalamu alaikum, I am writing about my case. — Client portal')}};
function historyEvents(c){ensureCD();const ks=DB.cases.filter(k=>k.client===c.id),ev=[];
 ks.forEach(k=>{ev.push({at:k.filed,kind:'cases',text:'Case filed: '+caseLabel(k),case:k.id});
  if(k.next)ev.push({at:k.next,kind:'cases',text:'Hearing: '+caseLabel(k)+' — '+(k.purpose||''),case:k.id});
  ensureBillingCase(k);
  (k.invoices||[]).forEach(i=>ev.push({at:i.date,kind:'payments',text:'Invoice '+i.number+' '+raw(i.amount)+' — '+caseLabel(k),case:k.id}));
  (k.payments||[]).forEach(x=>ev.push({at:x.date,kind:'payments',text:'Payment '+raw(x.amount)+' via '+x.method+' — '+caseLabel(k),case:k.id}));
  (k.checklist||[]).filter(d=>d.uploadedAt).forEach(d=>ev.push({at:d.uploadedAt,kind:'documents',text:'Document uploaded: '+(d.uploadedName||d.name)+' — '+caseLabel(k),case:k.id}))});
 (DB.expenses||[]).filter(e=>e.client===c.id).forEach(e=>ev.push({at:e.date,kind:'expenses',text:'Expense '+e.kind+' '+raw(e.amount),case:e.case}));
 (DB.meetings||[]).filter(m=>m.client===c.id).forEach(m=>ev.push({at:m.date,kind:'meetings',text:'Meeting '+m.time+' at '+m.place+': '+m.purpose+' ('+m.status+(m.clientConfirmed?', confirmed by you':'')+(m.rescheduleRequest?', reschedule requested':'')+')',case:m.case}));
 (DB.notifications||[]).filter(n=>n.client===c.id).forEach(n=>ev.push({at:n.at,kind:'notifications',text:n.channel+': '+(n.template||n.text||''),case:n.case}));
 (DB.clientMessages||[]).filter(m=>m.client===c.id).forEach(m=>ev.push({at:m.at,kind:'notifications',text:'You messaged the chamber: '+m.text,case:m.case}));
 (DB.docs||[]).filter(x=>x.client===c.id||ks.some(k=>k.id===x.case)).forEach(x=>ev.push({at:x.date,kind:'documents',text:'Document: '+x.title+' ('+x.type+')',case:x.case}));
 (DB.activity||[]).filter(a=>a.client===c.id).forEach(a=>ev.push({at:a.at,kind:'activity',text:a.actor+': '+a.action,case:a.case}));
 return ev.sort((a,b)=>(b.at||'').localeCompare(a.at||''))}
/* --- nav: client dashboard is client-segment only --- */
NAV_GROUPS.forEach(g=>{g[2]=g[2].filter(id=>id!=='clientdash')});
function guardClientNav(){document.querySelectorAll('#nav .nav-item').forEach(btn=>{
 const m=(btn.getAttribute('onclick')||'').match(/page='([^']+)'/);if(!m)return;
 if(m[1]==='clientdash')btn.style.display=isClient()?'':'none'});
 document.querySelectorAll('#nav .nav-group').forEach(gr=>{
  const vis=[...gr.querySelectorAll('.nav-item')].some(b=>b.style.display!=='none');
  if(!vis)gr.style.display='none';else if(!isClient())gr.style.display=''});
 /* command palette: hide client dashboard entry for chamber roles */
 document.querySelectorAll('.cmdk-item').forEach(el=>{
  if(!isClient()&&/Client dashboard/.test(el.textContent))el.style.display='none'})}
const _renderCD=render;
render=function(){ensureCD();
 if(!SESSION){window._cdSessionKey=null;window.cdTab='overview'}
 if(page==='clientdash'&&!isClient()&&!window._clientPreview){
  const order=['command','today','diary','cases','clients','files','deadlines','meetings','reminders','reports','hr','members'];
  page=order.find(p=>{try{return !window.rbacCan||rbacCan({command:'oneview',today:'oneview',diary:'diary',cases:'cases',clients:'clients',files:'files',deadlines:'deadlines',meetings:'meetings',reminders:'reminders',reports:'reports',hr:'hr',members:'settings'}[p],'view')}catch(e){return p==='command'}})||'command';
  setTimeout(()=>toast('Client dashboard is for client login only'),50)}
 if(isClient()&&!['clientdash','meetings'].includes(page))page='clientdash';
 _renderCD();guardClientNav()};
/* preview only from Clients drawer */
window.previewClientDash=function(id){window.dashClient=id;window._clientPreview=true;window.cdTab='overview';window._cdSessionKey=null;closeDrawer();page='clientdash';render();toast('Previewing client dashboard — exit preview to return')};
window.exitClientPreview=function(){window._clientPreview=false;page='clients';render()};
const _doLogoutCD=doLogout;
doLogout=function(){window.cdTab='overview';window._cdSessionKey=null;_doLogoutCD()};
const _clientDetailCD=clientDetail;
clientDetail=function(id){_clientDetailCD(id);
 if(isClient())return;const d=$('#drawer');if(!d||d.querySelector('#cd-preview-btn'))return;
 const wrap=document.createElement('div');wrap.className='row';wrap.style.marginTop='14px';
 wrap.innerHTML=`<button class="btn ghost small" id="cd-preview-btn" onclick="previewClientDash('${id}')">🧑 Preview client dashboard</button>`;
 d.appendChild(wrap)};
/* --- interactions (persisted) --- */
const CD_TAB_OF={'cd-cases':'cases','cd-timeline':'overview','cd-payments':'payments','cd-documents':'docs','cd-meetings':'docs','cd-message':'docs','cd-history':'overview','cd-notifications':'overview'};
window.cdSetTab=function(tab,scrollId){window.cdTab=['overview','cases','payments','docs'].includes(tab)?tab:'overview';render();
 if(scrollId)setTimeout(()=>{const el=document.getElementById(scrollId);if(el&&el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'start'})},40);
 else try{window.scrollTo(0,0)}catch(e){}};
window.cdScroll=id=>{const tab=CD_TAB_OF[id]||(String(id).startsWith('cd-case-')?'cases':null);
 if(tab&&window.cdTab!==tab){cdSetTab(tab,id);return}
 const el=document.getElementById(id);if(el&&el.scrollIntoView)el.scrollIntoView({behavior:'smooth',block:'start'})};
window.cdToggleCase=function(id){window.cdOpen[id]=!window.cdOpen[id];window.cdTab='cases';render();
 setTimeout(()=>cdScroll('cd-case-'+id),30)};
window.cdExpandCase=function(id){window.cdOpen[id]=true;window.cdTab='cases';render();setTimeout(()=>cdScroll('cd-case-'+id),30)};
window.cdSearch=function(q){q=String(q||'').toLowerCase();let shown=0;
 document.querySelectorAll('.cd-case-card').forEach(card=>{
  const hit=!q||(card.dataset.search||'').includes(q);card.style.display=hit?'':'none';if(hit)shown++});
 const n=$('#cd-search-count');if(n)n.textContent=shown+' case(s)'};
window.cdHistFilter=f=>{window.cdHist=f;window.cdTab='overview';render();setTimeout(()=>cdScroll('cd-history'),30)};
window.cdAi=function(id){const host=document.getElementById('cd-ai-'+id);if(!host)return;
 if(host.innerHTML){host.innerHTML='';return}
 host.innerHTML=aiSummary(id)||''};
window.cdDocTick=function(caseId,idx,checked){ensureCD();const k=caseById(caseId);if(!k||!k.checklist[idx])return;
 const d=k.checklist[idx];d.done=!!checked;
 if(checked&&!d.uploadedAt)d.uploadedAt=todayISO();
 logActivity((checked?'Client marked document ready: ':'Client unchecked document: ')+d.name+' — '+caseLabel(k),caseId,k.client,clientName(k.client)+' (Client)');
 save();render();toast(checked?'Document marked ready':'Document unchecked')};
window.cdDocUpload=function(caseId,idx){ensureCD();const k=caseById(caseId);if(!k||!k.checklist[idx])return;
 const inp=document.getElementById('cd-doc-name-'+caseId+'-'+idx);
 const name=(inp&&inp.value.trim())||k.checklist[idx].name;
 const d=k.checklist[idx];d.done=true;d.uploadedName=name;d.uploadedAt=todayISO();
 DB.docs.push({id:'d'+Date.now().toString(36),title:name,type:'Client upload',case:caseId,client:k.client,link:'',place:'Client portal upload',date:todayISO(),priv:false});
 logActivity('Client uploaded document: '+name+' — '+caseLabel(k),caseId,k.client,clientName(k.client)+' (Client)');
 save();render();toast('Document uploaded: '+name)};
window.cdDocFile=function(caseId,idx,input){const f=input.files&&input.files[0];if(!f)return;
 const nameInp=document.getElementById('cd-doc-name-'+caseId+'-'+idx);if(nameInp)nameInp.value=f.name;
 cdDocUpload(caseId,idx)};
window.cdMeetingConfirm=function(id){ensureCD();const m=DB.meetings.find(x=>x.id===id);if(!m)return;
 m.clientConfirmed=true;m.confirmedAt=todayISO();delete m.rescheduleRequest;
 DB.notifications.push({id:'n'+Date.now().toString(36),at:todayISO(),channel:'Portal',to:'Chamber',template:'Meeting confirmed by client',case:m.case||'',client:m.client,text:clientName(m.client)+' confirmed meeting '+fmt(m.date)+' '+m.time});
 logActivity('Client confirmed meeting '+fmt(m.date)+' '+m.time+' — '+m.purpose,m.case,m.client,clientName(m.client)+' (Client)');
 save();render();toast('Meeting confirmed — chamber notified')};
window.cdMeetingReschedule=function(id){ensureCD();const m=DB.meetings.find(x=>x.id===id);if(!m)return;
 $('#dlg2body').innerHTML=`<h2>Request reschedule</h2><p class="mut">${esc(m.purpose)} · currently ${fmt(m.date)} ${esc(m.time)} at ${esc(m.place)}</p>
 <form id="cd-rs-form" style="padding:0">
 <label>Preferred date<input id="cd-rs-date" type="date" value="${addDays(m.date,1)}"></label>
 <label>Preferred time<input id="cd-rs-time" type="time" value="${esc(m.time)}"></label>
 <label class="full">Reason<input id="cd-rs-reason" placeholder="Why do you need a new time?"></label>
 <div class="formfoot"><button type="button" class="btn ghost" onclick="document.querySelector('#dlg2').close()">Cancel</button>
 <button class="btn">Send request</button></div></form>`;
 $('#cd-rs-form').onsubmit=e=>{e.preventDefault();
  m.rescheduleRequest={date:$('#cd-rs-date').value,time:$('#cd-rs-time').value,reason:$('#cd-rs-reason').value.trim(),at:todayISO()};
  m.clientConfirmed=false;
  DB.notifications.push({id:'n'+Date.now().toString(36),at:todayISO(),channel:'Portal',to:'Chamber',template:'Meeting reschedule requested',case:m.case||'',client:m.client,text:clientName(m.client)+' asked to move meeting to '+fmt(m.rescheduleRequest.date)+' '+m.rescheduleRequest.time});
  logActivity('Client requested meeting reschedule to '+fmt(m.rescheduleRequest.date)+' '+m.rescheduleRequest.time,m.case,m.client,clientName(m.client)+' (Client)');
  save();$('#dlg2').close();render();toast('Reschedule request sent to chamber')};
 $('#dlg2').showModal()};
window.cdSendMessage=function(){ensureCD();const cid=cdId();
 const text=($('#cd-msg-text')||{}).value||'';const caseId=($('#cd-msg-case')||{}).value||'';
 if(!text.trim()){toast('Write a message first');return}
 const msg={id:'cm'+Date.now().toString(36),client:cid,case:caseId,text:text.trim(),at:todayISO(),status:'Sent to chamber'};
 DB.clientMessages.push(msg);
 DB.notifications.push({id:'n'+Date.now().toString(36),at:todayISO(),channel:'Portal message',to:'Chamber',template:'Client message',case:caseId,client:cid,text:text.trim()});
 logActivity('Client messaged chamber: '+text.trim().slice(0,120),caseId,cid,clientName(cid)+' (Client)');
 save();render();toast('Message sent to chamber')};
/* --- rich dashboard view --- */
VIEWS.clientdash=function(){ensureCD();
 if(!isClient()&&!window._clientPreview)
  return '<div class="empty"><strong>Client dashboard is for client login only.</strong>Chamber roles use One View, Cases and Clients. Preview is available from a client drawer.</div>';
 const cid=cdId(),c=DB.clients.find(x=>x.id===cid);
 const _cdKey=(SESSION?SESSION.email+'|'+(SESSION.displayRole||SESSION.role):'preview')+'|'+cid+'|'+(window._clientPreview?'p':'');
 if(window._cdSessionKey!==_cdKey){window._cdSessionKey=_cdKey;window.cdTab='overview'}
 if(!['overview','cases','payments','docs'].includes(window.cdTab))window.cdTab='overview';
 const tab=window.cdTab;
 if(!c)return '<div class="empty">No client selected.</div>';
 const ks=DB.cases.filter(k=>k.client===cid);ks.forEach(ensureBillingCase);
 const running=ks.filter(k=>k.status==='Running'&&!k.archived);
 const due=ks.reduce((s,k)=>s+caseDue(k),0);
 const paid=ks.reduce((s,k)=>s+billTotals(k).paid,0);
 const agreed=ks.reduce((s,k)=>s+(billTotals(k).invoiced||billTotals(k).agreed),0);
 const exps=(DB.expenses||[]).filter(e=>e.client===cid);
 const expTotal=exps.reduce((s,e)=>s+(+e.amount||0),0);
 const upcoming=running.filter(k=>k.next).sort((a,b)=>a.next.localeCompare(b.next));
 const nextH=upcoming[0],nd=nextH?daysTo(nextH.next):null;
 const missing=ks.flatMap(k=>(k.checklist||[]).map((d,i)=>({k,d,i})).filter(x=>!x.d.done));
 const meetings=(DB.meetings||[]).filter(m=>m.client===cid&&m.status==='Upcoming').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const invoices=ks.flatMap(k=>(k.invoices||[]).map(inv=>({k,inv}))).sort((a,b)=>b.inv.date.localeCompare(a.inv.date));
 const feed=[...(DB.notifications||[]).filter(n=>n.client===cid).map(n=>({at:n.at,icon:'🔔',title:n.template||n.channel,text:n.text||'',case:n.case})),
  ...(DB.clientMessages||[]).filter(m=>m.client===cid).map(m=>({at:m.at,icon:'✉️',title:'You → Chamber',text:m.text,case:m.case})),
  ...(DB.paymentRequests||[]).filter(p=>p.client===cid).map(p=>({at:p.at,icon:'💳',title:p.status,text:raw(p.amount)+' via '+p.method,case:p.case}))]
  .sort((a,b)=>(b.at||'').localeCompare(a.at||'')).slice(0,10);
 const hist=historyEvents(c).filter(e=>window.cdHist==='all'||e.kind===window.cdHist);
 const hour=new Date().getHours(),greet=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';
 const paidPct=agreed?Math.min(100,Math.round(paid/agreed*100)):100;
 const expByKind={};exps.forEach(e=>expByKind[e.kind]=(expByKind[e.kind]||0)+(+e.amount||0));
 const expMax=Math.max(1,...Object.values(expByKind));
 if(!Object.keys(window.cdOpen).length&&running[0])window.cdOpen[running[0].id]=true;
 const caseCard=k=>{const b=billTotals(k),miss=(k.checklist||[]).filter(d=>!d.done);
  const doneN=(k.checklist||[]).filter(d=>d.done).length,totN=(k.checklist||[]).length;
  const prog=totN?Math.round(doneN/totN*100):100,open=!!window.cdOpen[k.id];
  const ct=counselContact(k.handler||'Owner (Advocate)');
  const search=(caseLabel(k)+' '+k.petitioner+' '+k.respondent+' '+(k.handler||'')+' '+(k.category||'')).toLowerCase();
  return `<article class="card cd-case-card" id="cd-case-${k.id}" data-search="${esc(search)}">
   <div class="row cd-case-head clickable" onclick="cdToggleCase('${k.id}')">
    <div><b>${esc(caseLabel(k))}</b> <span class="pill">${esc(k.category||'Active')}</span>
     <span class="pill ${k.status==='Running'?'ok':'grey'}">${esc(k.status)}</span>
     <div class="mut">${esc(k.petitioner)} vs ${esc(k.respondent)} · ${esc(COURTS[k.court]||'')} ${esc(k.bench||'')}</div></div>
    <span class="sp"></span>
    <div class="cd-case-meta"><span>Next hearing</span><b>${k.next?fmt(k.next):'To be fixed'}</b>
     <span>${k.next?(daysTo(k.next)===0?'Today':daysTo(k.next)===1?'Tomorrow':'in '+daysTo(k.next)+' day(s)'):esc(k.purpose||'')}</span></div>
    <button class="btn ghost small" onclick="event.stopPropagation();cdToggleCase('${k.id}')">${open?'Hide details':'Show details'}</button></div>
   <div class="cd-progress"><div class="cd-bar"><i style="width:${prog}%"></i></div>
    <span class="mut">Documents ${doneN}/${totN} ready · Fee ${b.pct}% paid · Due ${raw(b.outstanding)}</span></div>
   ${open?`<div class="cd-case-body">
    <div class="cd-cols">
     <div><h3>Next action</h3><p>${esc(k.nextAction||'Review file with counsel')}</p>
      <p class="mut">Purpose: ${esc(k.purpose||'—')} · Filed ${fmt(k.filed)} · File ${esc(k.locker||'—')}</p>
      <h3>Counsel</h3><p><b>${esc(k.handler||'Owner (Advocate)')}</b></p>
      <div class="row cd-contact">
       <a class="btn small" href="${ct.wa}" target="_blank" rel="noopener">WhatsApp counsel</a>
       <a class="btn ghost small" href="tel:${esc(ct.phone)}">Call counsel</a>
       <a class="btn ghost small" href="mailto:${esc(ct.email)}?subject=${encodeURIComponent(caseLabel(k))}">Email counsel</a></div></div>
     <div><h3>Document checklist</h3><div class="list">
      ${(k.checklist||[]).map((d,i)=>`<label class="item cd-doc-row"><input type="checkbox" style="width:auto" ${d.done?'checked':''} onchange="cdDocTick('${k.id}',${i},this.checked)">
       <span>${esc(d.name)}${d.uploadedName?'<div class="mut">Uploaded: '+esc(d.uploadedName)+' · '+fmt(d.uploadedAt)+'</div>':''}</span>
       <span class="sp"></span><span class="pill ${d.done?'ok':'bad'}">${d.done?'In file':'Missing'}</span></label>`).join('')||'<div class="empty">No checklist yet.</div>'}
      </div></div>
    </div>
    <div class="cd-fee"><div class="row"><b>Fee paid vs due</b><span class="sp"></span><span class="mut">Paid ${raw(b.paid)} · Due ${raw(b.outstanding)} · Total ${raw(b.invoiced||b.agreed)}</span></div>
     <div class="cd-stacked"><i class="cd-paid" style="width:${b.pct}%"></i><i class="cd-due" style="width:${100-b.pct}%"></i></div></div>
    <div class="row" style="margin-top:12px">
     <button class="btn ghost small" onclick="cdAi('${k.id}')">🤖 AI Summary</button>
     ${b.outstanding>0?`<button class="btn small" onclick="gatewayPay('${cid}','${k.id}')">Pay now ${raw(b.outstanding)}</button>`:''}
     <button class="btn ghost small" onclick="cdScroll('cd-message')">Message the chamber</button></div>
    <div id="cd-ai-${k.id}"></div>
   </div>`:''}
  </article>`};
 return `<div class="cd-wrap">
 ${window._clientPreview&&!isClient()?`<div class="card cd-preview-bar"><b>Previewing client dashboard — ${esc(c.name)}</b>
  <span class="mut">Chamber preview only; this page is not in chamber navigation.</span><span class="sp"></span>
  <button class="btn ghost small" onclick="exitClientPreview()">Exit preview</button></div>`:''}
 <nav class="cd-tabs" role="tablist" aria-label="Client dashboard">
  ${[['overview','Overview'],['cases','My Cases'],['payments','Payments'],['docs','Documents & Meetings']]
   .map(([t,l])=>`<button type="button" role="tab" aria-selected="${tab===t}" class="cd-tab ${tab===t?'on':''}" onclick="cdSetTab('${t}')">${l}</button>`).join('')}
 </nav>
 ${tab==='overview'?` <section class="cd-hero">
  <div><p class="cd-eyebrow">Client dashboard</p>
   <h2>${greet}, ${esc(c.name)}</h2>
   <p>${running.length} running case(s)${nextH?' · next hearing '+fmt(nextH.next)+' ('+(nd===0?'today':nd===1?'tomorrow':'in '+nd+' day(s)')+')':''}${missing.length?' · '+missing.length+' document(s) needed from you':''}${due>0?' · '+raw(due)+' payment due':' · no payment due'}.</p>
   <div class="row cd-hero-actions">
    ${due>0?`<button class="btn" onclick="gatewayPay('${cid}')">Pay now ${raw(due)}</button>`:''}
    <button class="btn ghost" onclick="cdScroll('cd-documents')">Upload documents</button>
    <button class="btn ghost" onclick="cdScroll('cd-message')">Message the chamber</button>
    <button class="btn ghost" onclick="cdScroll('cd-meetings')">Upcoming meetings</button></div></div>
  <div class="cd-hero-ring" style="--pct:${paidPct}"><b>${paidPct}%</b><span>fee paid</span></div>
 </section>
 <div class="grid cd-kpis">
  <button type="button" class="card kpi clickable cd-kpi" onclick="cdScroll('cd-cases')"><b>${running.length}</b><span>My running cases</span><small>${ks.length} total incl. archive</small></button>
  <button type="button" class="card kpi clickable cd-kpi" onclick="cdScroll('cd-timeline')"><b>${nextH?fmt(nextH.next):'—'}</b><span>Next hearing</span><small>${nextH?(nd===0?'Today':nd===1?'Tomorrow':'in '+nd+' day(s)')+' · '+esc(caseLabel(nextH)):'No date fixed yet'}</small></button>
  <button type="button" class="card kpi clickable cd-kpi" onclick="cdScroll('cd-payments')"><b>${raw(due)}</b><span>Payment due</span><small>${paidPct}% of fee paid</small></button>
  <button type="button" class="card kpi clickable cd-kpi" onclick="cdScroll('cd-documents')"><b>${missing.length}</b><span>Documents needed</span><small>${missing.length?'Tap to upload':'All documents ready ✓'}</small></button>
 </div>
 <div class="cd-two">
  <section id="cd-timeline" class="card cd-section"><h2>Hearing timeline</h2>
   <div class="cd-timeline">${upcoming.map(k=>`<button type="button" class="cd-tl-item" onclick="cdExpandCase('${k.id}')">
     <span class="cd-tl-dot"></span><span><b>${fmt(k.next)}</b> · ${daysTo(k.next)===0?'Today':daysTo(k.next)===1?'Tomorrow':'in '+daysTo(k.next)+' day(s)'}
     <span class="mut">${esc(caseLabel(k))} — ${esc(k.purpose||'')} · ${esc(k.bench||'')} · Counsel ${esc(k.handler||'—')}</span></span></button>`).join('')
    ||'<div class="empty">No upcoming hearings. Counsel will update you when a date is fixed.</div>'}</div></section>
  <section id="cd-notifications" class="card cd-section"><h2>Notifications</h2>
   <div class="list">${feed.map(n=>`<div class="item ${n.case?'clickable':''}" ${n.case?`onclick="cdExpandCase('${n.case}')"`:''}>
     <span>${n.icon}</span><div><b>${esc(n.title)}</b> <span class="mut">${fmt(n.at)}</span>
     <div class="mut">${esc(n.text||'')}</div></div></div>`).join('')
    ||'<div class="empty">No notifications yet. Hearing, payment and document updates will appear here.</div>'}</div>
  </section>
 
 </div>
 <section id="cd-history" class="card cd-section"><h2>My history</h2>
  <div class="hist-filter">${[['all','All'],['cases','Cases'],['payments','Payments'],['expenses','Expenses'],['meetings','Meetings'],['documents','Documents'],['notifications','Notifications'],['activity','Activity']]
   .map(([v,l])=>`<button class="btn ${window.cdHist===v?'small':'ghost small'}" onclick="cdHistFilter('${v}')">${l}</button>`).join('')}</div>
  <div class="list">${hist.slice(0,25).map(e=>`<div class="item ${e.case?'clickable':''}" ${e.case?`onclick="cdExpandCase('${e.case}')"`:''}>
   <span class="pill grey">${esc(e.kind)}</span><div><b>${fmt(e.at)}</b> — ${esc(e.text)}</div></div>`).join('')
   ||'<div class="empty">No history for this filter.</div>'}</div>
 </section>` : tab==='cases'?` <section id="cd-cases" class="cd-section">
  <div class="row"><h2 style="margin:0">My cases</h2><span class="sp"></span>
   <input class="cd-search" placeholder="Search my cases" aria-label="Search my cases" oninput="cdSearch(this.value)">
   <span class="mut" id="cd-search-count">${ks.length} case(s)</span></div>
  <div class="cd-case-list">${ks.map(caseCard).join('')||'<div class="empty">No cases yet. Message the chamber to get started.</div>'}</div>
 </section>
` : tab==='payments'?` <div class="cd-two">
  <section id="cd-payments" class="card cd-section"><h2>Payments &amp; invoices</h2>
   <div class="cd-fee"><div class="row"><b>Fee paid vs due</b><span class="sp"></span><span class="mut">Paid ${raw(paid)} · Due ${raw(due)}</span></div>
    <div class="cd-stacked"><i class="cd-paid" style="width:${paidPct}%"></i><i class="cd-due" style="width:${100-paidPct}%"></i></div></div>
   <div class="list" style="margin-top:12px">${invoices.map(({k,inv})=>{const ip=invoicePaid(k,inv.id),st=invoiceStatus(k,inv);
     return `<div class="item clickable" onclick="cdExpandCase('${k.id}')"><div><b>${esc(inv.number)}</b> · ${raw(inv.amount)}
      <div class="mut">${esc(caseLabel(k))} · Issued ${fmt(inv.date)} · Due ${fmt(inv.due)} · Paid ${raw(ip)}</div></div>
      <span class="sp"></span><span class="pill ${st==='paid'?'ok':st.includes('overdue')?'bad':'warn'}">${esc(st)}</span>
      ${ip<inv.amount?`<button class="btn small" onclick="event.stopPropagation();gatewayPay('${cid}','${k.id}')">Pay now</button>`:''}
      <button class="btn ghost small" onclick="event.stopPropagation();printInvoice('${k.id}','${inv.id}')">Print invoice</button></div>`}).join('')
    ||'<div class="empty">No invoices yet.</div>'}</div>
   ${due>0?`<button class="btn" style="margin-top:12px" onclick="gatewayPay('${cid}')">Pay now ${raw(due)} (bKash / card / bank)</button>`:''}
  </section>
  <section class="card cd-section"><h2>Expense summary</h2>
   <p class="mut">Total case expenses <b>${raw(expTotal)}</b> (court fee, process, travel, copies)</p>
   ${Object.entries(expByKind).map(([kind,amt])=>`<div class="cd-exp-row"><span>${esc(kind)}</span>
     <div class="cd-bar"><i style="width:${Math.round(amt/expMax*100)}%"></i></div><b>${raw(amt)}</b></div>`).join('')
    ||'<div class="empty">No expenses recorded.</div>'}
   <div class="list" style="margin-top:12px">${exps.slice().reverse().slice(0,6).map(e=>`<div class="item clickable" onclick="cdExpandCase('${e.case}')">
     <div><b>${esc(e.kind)}</b> · ${raw(e.amount)}<div class="mut">${fmt(e.date)} · ${esc(caseLabel(caseById(e.case)))}${e.note?' · '+esc(e.note):''}</div></div></div>`).join('')}</div>
  </section>
 </div>
` : ` <section id="cd-documents" class="card cd-section"><h2>Upload documents</h2>
  <p class="mut">Tick or upload each document counsel needs. Uploads are saved to your case file list and logged for the chamber.</p>
  <div class="list">${missing.map(({k,d,i})=>`<div class="item cd-upload-row">
    <div><b>${esc(d.name)}</b><div class="mut">${esc(caseLabel(k))} · Counsel ${esc(k.handler||'—')}</div></div>
    <input id="cd-doc-name-${k.id}-${i}" placeholder="File name (e.g. ${esc(d.name)}.pdf)" aria-label="Upload file name">
    <label class="btn ghost small cd-file-btn">Choose file<input type="file" hidden onchange="cdDocFile('${k.id}',${i},this)"></label>
    <button class="btn small" onclick="cdDocUpload('${k.id}',${i})">Mark uploaded</button>
   </div>`).join('')||'<div class="empty">🎉 All documents are in file. Nothing needed from you right now.</div>'}</div>
 </section>
 <div class="cd-two">
  <section id="cd-meetings" class="card cd-section"><h2>Upcoming meetings</h2>
   <div class="list">${meetings.map(m=>`<div class="item cd-meeting">
     <div><b>${fmt(m.date)} ${esc(m.time)}</b> · ${esc(m.purpose)}
      <div class="mut">${esc(m.place)} · with ${esc(m.with||'—')}${m.case?' · '+esc(caseLabel(caseById(m.case))):''}</div>
      ${m.clientConfirmed?'<span class="pill ok">Confirmed by you ✓</span>':''}
      ${m.rescheduleRequest?`<span class="pill warn">Reschedule requested → ${fmt(m.rescheduleRequest.date)} ${esc(m.rescheduleRequest.time)}</span>`:''}</div>
     <span class="sp"></span>
     ${!m.clientConfirmed?`<button class="btn small" onclick="cdMeetingConfirm('${m.id}')">Confirm meeting</button>`:''}
     <button class="btn ghost small" onclick="cdMeetingReschedule('${m.id}')">Request reschedule</button>
    </div>`).join('')||'<div class="empty">No upcoming meetings.</div>'}</div></section>
 
  <section id="cd-message" class="card cd-section"><h2>Message the chamber</h2>
   <label>About case<select id="cd-msg-case"><option value="">General</option>
    ${ks.map(k=>`<option value="${k.id}">${esc(caseLabel(k))}</option>`).join('')}</select></label>
   <label style="margin-top:10px">Your message<textarea id="cd-msg-text" rows="4" placeholder="Assalamu alaikum, I want to ask about…"></textarea></label>
   <button class="btn" style="margin-top:12px" onclick="cdSendMessage()">Send message</button>
   <div class="list" style="margin-top:14px">${(DB.clientMessages||[]).filter(m=>m.client===cid).slice().reverse().slice(0,5)
     .map(m=>`<div class="item"><div><b>You</b> · ${fmt(m.at)}<div class="mut">${esc(m.text)}</div></div><span class="sp"></span><span class="pill ok">${esc(m.status||'Sent')}</span></div>`).join('')}</div>
  </section>
 </div>
`}</div>`};
ensureCD();guardClientNav();
if(SESSION)try{render()}catch(e){}
})();
;
/* Navigation: login landing + page-change scroll-to-top.
   Chamber roles always land on One View (page id 'command'); Client lands
   on Client Dashboard only. Any page switch starts at the top; same-page
   re-renders preserve scroll position. */
(function(){
 let lastPage=null;
 const _renderNav=render;
 const isClientSession=()=>!!(SESSION&&(SESSION.role==='Client'||SESSION.displayRole==='Client'));
 render=function(){
  /* Client segment only: no chamber pages (incl. Meetings) for client login;
     meetings live as a section inside the Client Dashboard. */
  if(isClientSession()&&page!=='clientdash')page='clientdash';
  _renderNav();
  document.querySelectorAll('#nav .nav-item').forEach(btn=>{
   const mm=(btn.getAttribute('onclick')||'').match(/page='([^']+)'/);if(!mm)return;
   if(isClientSession())btn.style.display=(mm[1]==='clientdash')?'':'none';
   else if(mm[1]==='clientdash')btn.style.display='none'});
  document.querySelectorAll('#nav .nav-group').forEach(gr=>{
   const vis=[...gr.querySelectorAll('.nav-item')].some(b=>b.style.display!=='none');
   gr.style.display=vis?'':'none'});
  if(page!==lastPage){lastPage=page;
   try{window.scrollTo(0,0)}catch(e){}
   const m=document.querySelector('.main');if(m)m.scrollTop=0;
   if(document.documentElement)document.documentElement.scrollTop=0;
   if(document.body)document.body.scrollTop=0}};
 const _doLoginNav=doLogin;
 doLogin=function(){
  try{
   const email=($('#loginemail')||{}).value||'';
   const m=(typeof memberByEmail==='function')?memberByEmail(email):null;
   const role=m?m.role:((document.querySelector('#rolechips button.on')||{}).dataset||{}).role;
   window._clientPreview=false;
   page=(role==='Client')?'clientdash':'command';
   lastPage=null;
  }catch(e){}
  _doLoginNav();
  if(SESSION){
   const want=(SESSION.role==='Client'||SESSION.displayRole==='Client')?'clientdash':'command';
   if(page!==want){page=want;lastPage=null;render()}}};
})();
;
/* Permission: Reset workspace + backup export/restore are Super Admin/Owner only.
   Effective role uses displayRole first: RBAC maps fee-capable members to
   SESSION.role='Owner' for fee visibility, so Admin/Counsel-with-fees must
   not inherit reset rights from that mapping. */
(function(){
 const isSuperAdminOwner=function(){
  if(!SESSION)return false;
  const role=SESSION.displayRole||SESSION.role;
  return role==='Owner'||role==='Super Admin'||role==='SuperAdmin'};
 window.isSuperAdminOwner=isSuperAdminOwner;
 const deny=function(){toast('No permission — Super Admin / Owner only');return false};
 function syncResetVisibility(){
  const ok=isSuperAdminOwner();
  document.querySelectorAll('#reset-workspace-btn,[onclick*="resetData()"],#export-workspace,#import-workspace-file').forEach(el=>{
   const target=(el.id==='import-workspace-file'&&el.closest('label'))?el.closest('label'):el;
   target.style.display=ok?'':'none'})}
 window.syncResetVisibility=syncResetVisibility;
 const _resetData=resetData;
 resetData=function(){if(!isSuperAdminOwner())return deny();return _resetData.apply(this,arguments)};
 if(typeof window.exportWorkspace==='function'){const _export=window.exportWorkspace;
  window.exportWorkspace=function(){if(!isSuperAdminOwner())return deny();return _export.apply(this,arguments)}}
 if(typeof window.restoreWorkspaceData==='function'){const _restore=window.restoreWorkspaceData;
  window.restoreWorkspaceData=function(){if(!isSuperAdminOwner())return deny();return _restore.apply(this,arguments)}}
 if(typeof window.importWorkspaceFile==='function'){const _import=window.importWorkspaceFile;
  window.importWorkspaceFile=function(input){if(!isSuperAdminOwner()){if(input)input.value='';return deny()}
   return _import.apply(this,arguments)}}
 const _applySessionReset=applySession;
 applySession=function(){_applySessionReset();syncResetVisibility()};
 const _renderReset=render;
 render=function(){_renderReset();syncResetVisibility()};
 syncResetVisibility();
})();
;
/* PWA: register only over http(s); file:// demo and failures stay silent */
if(('serviceWorker' in navigator)&&/^https?:$/.test(location.protocol)){
  addEventListener('load',()=>{navigator.serviceWorker.register('pwa/service-worker.js').catch(()=>{});});
}
;
/* ===== UI-API wiring (product step 1) =====
   Connect API: Supabase email/password -> JWT, workspace header, live
   One View board / Cases / Clients / Diary from /v1/legal/*. Demo login and
   localStorage data are untouched until a successful connect; any failure
   keeps local data with a clear Offline badge. Disconnect restores the
   pre-connect local snapshot. Token lives in sessionStorage only. */
(function(){
 const API={connected:false,email:'',workspace:'',role:'',permissions:null,fees:false,lastSync:'',empty:false};
 window.MINDLEGAL_API=API;
 const uuidRe=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const rows=x=>Array.isArray(x)?x:(x&&(x.rows||x.items||x.entries))||[];
 function badge(){
  let b=document.querySelector('#api-badge');
  if(!b){const top=document.querySelector('.top');if(!top)return;
   b=document.createElement('span');b.id='api-badge';
   const btn=[...top.querySelectorAll('button')].find(x=>/Connect API|API/.test(x.textContent));
   if(btn){btn.id='api-connect-btn';top.insertBefore(b,btn)}else top.appendChild(b)}
  b.textContent=API.connected?('● Connected'+(API.empty?' · empty workspace, local shown':'')+(API.role?' · '+API.role:'')):'○ Offline · local data';
  b.title=API.connected?('Live API · '+API.email+' · workspace '+API.workspace+' · synced '+API.lastSync):'Demo/local workspace. Use Connect API for live server data.';
  b.style.cssText='align-self:center;font-size:12px;font-weight:650;padding:6px 10px;border-radius:999px;white-space:nowrap;'+
   (API.connected?'background:#e7f6ee;color:#137547;border:1px solid #bfe6cf':'background:#f3f4f8;color:#667085;border:1px solid #e2e5ee');
  const btn=document.querySelector('#api-connect-btn');
  if(btn)btn.textContent=API.connected?'API ✓':'Connect API'}
 window.apiBadge=badge;
 const _renderApi=render;render=function(){_renderApi();badge()};
 async function apiFetch(path,opts){
  const tok=sessionStorage.getItem('mindlegal-api-token');
  const r=await fetch(path,{...(opts||{}),headers:{'Content-Type':'application/json',
   ...(tok?{Authorization:'Bearer '+tok}:{}),
   ...(API.workspace?{'X-Workspace':API.workspace}:{}),...((opts&&opts.headers)||{})}});
  let body=null;try{body=await r.json()}catch(e){}
  if(!r.ok)throw new Error(path+' '+r.status+((body&&body.message)?' — '+(Array.isArray(body.message)?body.message.join(', '):body.message):''));
  return body}
 window.apiFetch=apiFetch;
 async function fetchAll(path,limit){const result=[];let offset=0;
  for(let page=0;page<500;page++){
   const sep=path.includes('?')?'&':'?',part=rows(await apiFetch('/v1/legal/'+path+sep+'limit='+limit+'&offset='+offset));
   result.push(...part);if(part.length<limit)break;offset+=limit;
  }
  return result}
 function mapClient(c){return{id:c.id,name:c.legal_name||c.name||'Client',
  type:{individual:'Individual',company:'Company',other:'Other'}[c.client_type]||c.client_type||'Individual',
  phone:c.phone||'',email:c.email||'',referred:c.referred_by||'',
  pref:{whatsapp:'WhatsApp',phone:'Phone call',email:'Email'}[c.contact_pref]||c.contact_pref||'WhatsApp',
  notes:c.notes||'',active:c.active!==false,_api:true,_version:c.version||1}}
 function mapCase(k,prev){prev=prev||{};return{...prev,id:k.case_id||k.id,
  court:k.court_system,type:k.case_type,no:k.case_no,year:k.case_year,
  petitioner:k.party_a||'',respondent:k.party_b||'',
  side:k.appear_for==='party_b'?(k.party_b||'Respondent'):k.appear_for==='other'?'Other':(k.party_a||'Petitioner'),
  client:k.client_id||k.party_id||prev.client||'',instructed:k.instructing_advocate||prev.instructed||'',
  section:k.section_law||'',district:k.district||'',bench:k.court_name||'',
  filed:(k.filing_date||prev.filed||todayISO()).slice(0,10),
  next:k.next_date?String(k.next_date).slice(0,10):'',purpose:k.next_purpose||'',
  status:k.status==='disposed'?'Disposed':'Running',
  feeAgreed:API.fees?(k.fee_agreed!==undefined?+k.fee_agreed:(prev.feeAgreed||0)):0,
  feeReceived:API.fees?(k.fee_received!==undefined?+k.fee_received:(prev.feeReceived||0)):0,
  tell:k.tell_client!==undefined?k.tell_client:true,own:k.is_own_case!==undefined?k.is_own_case:true,
  oppAdv:k.opposite_advocate||prev.oppAdv||'',
  handler:k.handler_name||prev.handler||'Owner (Advocate)',
  locker:k.file_place?((k.file_no?k.file_no+' · ':'')+k.file_place):(prev.locker||'—'),
  nextAction:k.next_action||prev.nextAction||'Review file and set next step',
  checklist:prev.checklist||[],archived:!!k.archived_at,_api:true,_version:k.version||1}}
 function mapMatter(m){return{id:m.id,title:m.title,client:m.party_id||'',opposite:m.opposite_party||'',
  nature:m.nature||'',status:({new:'New',in_progress:'In progress',waiting:'Waiting',filed:'Filed',closed:'Closed'})[m.status]||m.status,
  opened:m.opened_on?String(m.opened_on).slice(0,10):todayISO(),case:m.case_id||'',_api:true,_version:m.version||1}}
 function mapTask(t){return{id:t.id,title:t.title,case:t.case_id||'',assignee:t.assignee||'',
  due:String(t.due_date||'').slice(0,10),status:({open:'Open',for_review:'For review',done:'Done'})[t.status]||'Open',
  notes:t.notes||'',_api:true,_version:t.version||1,_assigneeId:t.assignee_id}}
 function mapPaperFile(f){return{id:f.id,no:f.file_no,case:f.case_id||'',place:f.place||'',
  status:({in_place:'In place',out:'Out',missing:'Missing'})[f.status]||'In place',
  outTo:'',since:'',archived:!!f.archived_at,_api:true,_version:f.version||1}}
 function mapDocument(d){return{id:d.id,title:d.title,type:d.doc_type||'other',case:d.case_id||'',
  client:d.party_id||'',link:d.link_url||'',place:d.paper_location||'',date:d.doc_date?String(d.doc_date).slice(0,10):'',
  priv:!!d.is_private,archived:!!d.archived_at,_api:true,_version:d.version||1}}
 async function refreshFromApi(){
  const [board,clients,cases,diary]=await Promise.all([
   apiFetch('/v1/legal/board?limit=100'),fetchAll('clients',100),
   fetchAll('cases',100),
   apiFetch('/v1/legal/diary?view=month&date='+todayISO())]);
  const bRows=rows(board),cRows=rows(clients),kRows=rows(cases);
  API.empty=!bRows.length&&!cRows.length&&!kRows.length;
  if(!API.empty){
   if(!sessionStorage.getItem('mindlegal-local-snapshot'))
    sessionStorage.setItem('mindlegal-local-snapshot',JSON.stringify(DB));
   const prevById={};DB.cases.forEach(k=>prevById[k.id]=k);
   const byId={};
   kRows.forEach(k=>byId[k.id]=mapCase(k,prevById[k.id]));
   bRows.forEach(k=>byId[k.case_id]=mapCase(k,byId[k.case_id]||prevById[k.case_id]));
   rows(diary).forEach(e=>{const k=e.case_id&&byId[e.case_id];
    if(k&&e.entry_date&&(!k.next||String(e.entry_date).slice(0,10)<k.next)){
     k.next=String(e.entry_date).slice(0,10);k.purpose=e.purpose||k.purpose}});
   if(cRows.length)DB.clients=cRows.map(mapClient);
   if(Object.keys(byId).length)DB.cases=Object.values(byId);
   const from=addDays(todayISO(),-90),to=addDays(todayISO(),90);
   const extraJobs=[()=>fetchAll('matters',100),()=>fetchAll('work-tasks',200),
    ()=>fetchAll('paper-files',100),()=>fetchAll('documents',100),
    ()=>apiFetch('/v1/legal/hr/staff'),()=>fetchAll('hr/attendance?from='+from+'&to='+to,200),
    ()=>fetchAll('hr/leave',200)];
   const extra=await Promise.allSettled(extraJobs.map(run=>run()));
   const getExtra=i=>extra[i].status==='fulfilled'?(Array.isArray(extra[i].value)?extra[i].value:rows(extra[i].value)):null;
   const mRows=getExtra(0),tRows=getExtra(1),fRows=getExtra(2),dRows=getExtra(3),sRows=getExtra(4),aRows=getExtra(5),lRows=getExtra(6);
   if(mRows&&mRows.length)DB.matters=mRows.map(mapMatter);
   if(tRows&&tRows.length)DB.tasks=tRows.map(mapTask);
   if(fRows&&fRows.length)DB.files=fRows.map(mapPaperFile);
   if(dRows&&dRows.length)DB.docs=dRows.map(mapDocument);
   if(sRows&&sRows.length){
    const localStaff=DB.staff.slice(),localTeam=DB.team.slice();
    DB.team=sRows.filter(x=>x.active!==false).map(x=>({name:x.display_name,
     role:localTeam.find(m=>m.name===x.display_name)?.role||x.designation||'Member',_memberId:x.member_id}));
    DB.staff=sRows.map(x=>{const old=localStaff.find(y=>y.name===x.display_name)||{};return{
     name:x.display_name,role:x.designation||old.role||'Staff',salary:API.fees?(x.monthly_salary!=null?Number(x.monthly_salary):old.salary||0):0,
     phone:x.phone||old.phone||'',joined:x.joined_on?String(x.joined_on).slice(0,10):old.joined||'',
     status:({active:'Active',on_leave:'On leave',exited:'Exited'})[x.status]||'Active',_memberId:x.member_id,_api:true}});
   }
   if(aRows&&aRows.length){DB.attendance={};aRows.forEach(x=>{
    const name=x.display_name||DB.staff.find(s=>s._memberId===x.member_id)?.name;if(!name)return;
    const date=String(x.work_date).slice(0,10);DB.attendance[date]=DB.attendance[date]||{};
    DB.attendance[date][name]=({present:'Present',absent:'Absent',late:'Late',half_day:'Half day',leave:'Leave',remote:'Remote',holiday:'Holiday'})[x.status]||x.status;
   })}
   if(lRows&&lRows.length)DB.leaveRequests=lRows.map(x=>({id:x.id,_apiId:x.id,_version:x.version||1,
    name:x.display_name||DB.staff.find(s=>s._memberId===x.member_id)?.name||'',from:String(x.from_date).slice(0,10),
    to:String(x.to_date).slice(0,10),reason:x.reason||'',status:(x.status||'pending').replace(/^./,c=>c.toUpperCase()),_memberId:x.member_id}));
   sanitizeDB();save()}
  API.lastSync=new Date().toLocaleTimeString();badge();render();
  return{board:bRows.length,clients:cRows.length,cases:kRows.length,diary:rows(diary).length}}
 window.refreshFromApi=refreshFromApi;
 async function connectWith(email,password,workspace){
  const cfg=await apiFetch('/v1/config');
  if(!cfg.supabaseUrl||!cfg.anonKey)throw new Error('Server has no Supabase auth configured');
  const ws=(workspace||cfg.defaultWorkspace||'').trim();
  if(!uuidRe.test(ws))throw new Error('Workspace ID (tenant UUID) required');
  const r=await fetch(cfg.supabaseUrl.replace(/\/$/,'')+'/auth/v1/token?grant_type=password',
   {method:'POST',headers:{apikey:cfg.anonKey,'Content-Type':'application/json'},
    body:JSON.stringify({email,password})});
  const tok=await r.json().catch(()=>null);
  if(!r.ok||!tok||!tok.access_token)
   throw new Error('Supabase sign-in failed '+r.status+((tok&&(tok.error_description||tok.msg))?' — '+(tok.error_description||tok.msg):''));
  sessionStorage.setItem('mindlegal-api-token',tok.access_token);
  API.workspace=ws;API.email=email;
  try{
   const me=await apiFetch('/v1/me');
   API.role=me.role||'';API.permissions=me.permissions;
   API.fees=me.permissions===null||(Array.isArray(me.permissions)&&me.permissions.some(p=>p.permission==='legal:fees'));
   const counts=await refreshFromApi();
   API.connected=true;
   sessionStorage.setItem('mindlegal-api',JSON.stringify({email,workspace:ws,role:API.role}));
   badge();render();
   toast('Connected — live workspace loaded ('+counts.cases+' cases, '+counts.clients+' clients'+(API.empty?', empty workspace: local data shown':'')+')');
   return counts;
  }catch(e){sessionStorage.removeItem('mindlegal-api-token');API.workspace='';throw e}}
 window.connectApiWith=connectWith;
 function disconnectApi(){
  const snap=sessionStorage.getItem('mindlegal-local-snapshot');
  sessionStorage.removeItem('mindlegal-api-token');sessionStorage.removeItem('mindlegal-api');
  sessionStorage.removeItem('mindlegal-local-snapshot');
  Object.assign(API,{connected:false,email:'',workspace:'',role:'',permissions:null,fees:false,empty:false});
  if(snap){try{DB=JSON.parse(snap);sanitizeDB();save()}catch(e){}}
  badge();render();toast('Disconnected — local workspace restored')}
 window.disconnectApi=disconnectApi;
 connectApi=function(){
  const saved=(()=>{try{return JSON.parse(sessionStorage.getItem('mindlegal-api'))||{}}catch(e){return{}}})();
  $('#dlg2body').innerHTML='<div class="row"><h2 style="margin:0">Connect API</h2><span class="sp"></span>'+
   '<button class="btn ghost small" onclick="document.querySelector(\'#dlg2\').close()">Close</button></div>'+
   '<p class="mut">Sign in with your chamber account. Live One View, Cases, Clients and Diary load from the server; demo/local data stays as fallback until connected.</p>'+
   (API.connected?'<p><b>● Connected</b> as '+esc(API.email)+' · '+esc(API.role)+' · synced '+esc(API.lastSync)+'</p>'+
    '<div class="row"><button class="btn small" id="api-refresh">Refresh from server</button>'+
    '<button class="btn ghost small" id="api-disconnect">Disconnect</button></div>':'')+
   '<form id="api-form" style="display:grid;gap:12px;margin-top:14px">'+
   '<label>Email<input id="api-email" type="email" required autocomplete="username" value="'+esc(saved.email||'')+'" placeholder="adittya.mindnetik@gmail.com"></label>'+
   '<label>Password<input id="api-pass" type="password" required autocomplete="current-password"></label>'+
   '<label>Workspace ID <span class="mut">(blank = server default)</span><input id="api-ws" value="'+esc(saved.workspace||'')+'" placeholder="tenant UUID"></label>'+
   '<div class="loginerr" id="api-err"></div>'+
   '<button class="btn" id="api-submit">Connect</button></form>';
  $('#dlg2').showModal();
  const rf=$('#api-refresh');if(rf)rf.onclick=async()=>{try{await refreshFromApi();toast('Refreshed from server')}catch(e){toast('Refresh failed: '+e.message)}};
  const dc=$('#api-disconnect');if(dc)dc.onclick=()=>{disconnectApi();$('#dlg2').close()};
  $('#api-form').onsubmit=async e=>{e.preventDefault();
   const btn=$('#api-submit');btn.disabled=true;btn.textContent='Connecting…';$('#api-err').textContent='';
   try{await connectWith($('#api-email').value.trim(),$('#api-pass').value,$('#api-ws').value);
    $('#dlg2').close()}
   catch(err){$('#api-err').textContent=err.message+' — local workspace unchanged.';badge()}
   finally{btn.disabled=false;btn.textContent='Connect'}}};
 /* Local-first writes: server failure leaves the existing local workspace usable. */
 const _openFormApi=openForm;
 openForm=function(kind){_openFormApi(kind);
  if(!API.connected||!['client','case','matter','task','file','doc'].includes(kind))return;
  const form=$('#form'),orig=form.onsubmit;
  form.onsubmit=async e=>{const d=Object.fromEntries(new FormData(form));
   const collection={client:'clients',case:'cases',matter:'matters',task:'tasks',file:'files',doc:'docs'}[kind];
   const before=DB[collection][0];
   orig(e);
   try{
    const local=DB[collection].find(x=>before&&x.id!==before.id)||DB[collection][0];if(!local)return;
    let path,body,created;
    if(kind==='client'){
     path='/v1/legal/clients';body={
      legal_name:d.name,email:d.email||null,phone:d.phone||null,
      client_type:(d.type||'Individual').toLowerCase(),
      contact_pref:{WhatsApp:'whatsapp','Phone call':'phone',Email:'email'}[d.pref]||'phone',
      referred_by:d.referred||null};
    }else if(kind==='case'){
     path='/v1/legal/cases';body={court_system:d.court,case_type:d.type,case_no:d.no,
      case_year:+d.year||new Date().getFullYear(),party_a:d.petitioner,party_b:d.respondent||null,
      appear_for:/respond|defend|accus/i.test(d.side||'')?'party_b':'party_a',
      district:d.district||null,court_name:d.bench||null,section_law:d.section||null,
      next_date:d.next||null,next_purpose:d.purpose||null,
      instructing_advocate:d.instructed||null,filing_date:local.filed||todayISO(),
      status:'running',tell_client:true,is_own_case:true};
     if(uuidRe.test(d.client||''))body.party_id=d.client;
     if(API.fees){body.fee_agreed=String(+d.feeAgreed||0);body.fee_received=String(+d.feeReceived||0)}
     }else if(kind==='matter'){
     path='/v1/legal/matters';body={title:d.title,opposite_party:d.opposite||null,nature:d.nature||null,
      status:'in_progress',opened_on:local.opened||todayISO()};if(uuidRe.test(d.client||''))body.party_id=d.client;
    }else if(kind==='task'){
     const member=DB.team.find(m=>m.name===d.assignee&&m._memberId);
     if(!member)throw new Error('Choose a chamber member present in the connected workspace');
     path='/v1/legal/work-tasks';body={title:d.title,due_date:d.due||todayISO(),assignee_id:member._memberId,
      status:'open',case_id:uuidRe.test(d.case||'')?d.case:null};
    }else if(kind==='file'){
     path='/v1/legal/paper-files';body={file_no:d.no,title:null,place:d.place||null,
      status:({'In place':'in_place','Out':'out','Missing':'missing'})[d.status]||'in_place',
      case_id:uuidRe.test(d.case||'')?d.case:null};
    }else{
     path='/v1/legal/documents';body={title:d.title,doc_type:(d.type||'Other').toLowerCase(),
      paper_location:d.place||null,case_id:uuidRe.test(d.case||'')?d.case:null,
      party_id:uuidRe.test(local.client||'')?local.client:
       (uuidRe.test((caseById(d.case)||{}).client||'')?(caseById(d.case)||{}).client:null),
      is_private:!!local.priv,doc_date:local.date||todayISO()};
    }
    created=await apiFetch(path,{method:'POST',body:JSON.stringify(body)});
    if(created&&created.id){const old=local.id;local.id=created.id;local._api=true;local._version=created.version||1;
     if(kind==='client')DB.cases.forEach(k=>{if(k.client===old)k.client=created.id});
     if(kind==='matter')local.client=created.party_id||local.client;
     save();render()}
    toast((kind[0].toUpperCase()+kind.slice(1))+' saved to server ✓');
   }catch(err){toast('Saved locally; server sync failed: '+err.message)}}};

 const apiCanWrite=()=>!API.connected||API.permissions===null||
  (Array.isArray(API.permissions)&&API.permissions.some(p=>p.permission==='legal:write'));
 function apiEditClient(id){const c=DB.clients.find(x=>x.id===id);if(!c||!apiCanWrite()||!window.rbacCan('clients','edit'))return;
  _openFormApi('client');const form=$('#form');
  form.querySelector('h2').textContent='Edit client';form.querySelector('[name=name]').value=c.name||'';
  form.querySelector('[name=type]').value=c.type||'Individual';
  form.querySelector('[name=pref]').value=c.pref||'Phone call';
  form.querySelector('[name=phone]').value=c.phone||'';form.querySelector('[name=email]').value=c.email||'';
  form.querySelector('[name=referred]').value=c.referred||'';
  form.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));
   Object.assign(c,{name:d.name.trim()||c.name,type:d.type,pref:d.pref,phone:d.phone.trim(),email:d.email.trim(),referred:d.referred.trim()});
   save();$('#dlg').close();render();clientDetail(id);
   if(API.connected&&c._api)try{const x=await apiFetch('/v1/legal/clients/'+id,{method:'PATCH',body:JSON.stringify({version:c._version||1,changes:{
    legal_name:c.name,client_type:c.type.toLowerCase(),contact_pref:{WhatsApp:'whatsapp','Phone call':'phone',Email:'email'}[c.pref]||'phone',
    phone:c.phone||null,email:c.email||null,referred_by:c.referred||null}})});c._version=x.version||c._version;save();toast('Client changes synced')}
    catch(err){toast('Client changes kept locally; sync failed: '+err.message)}
   else toast('Client changes saved locally')};
  $('#dlg').showModal()}
 window.editClientApi=apiEditClient;
 function apiEditCase(id){const k=caseById(id);if(!k||!apiCanWrite()||!window.rbacCan('cases','edit'))return;
  _openFormApi('case');const form=$('#form');
  form.querySelector('h2').textContent='Edit case';
  ['court','type','no','year','petitioner','respondent','side','client','bench','district','section','instructed','next','purpose','feeAgreed','feeReceived']
   .forEach(n=>{const el=form.querySelector('[name="'+n+'"]');if(el)el.value=({court:k.court,type:k.type,no:k.no,year:k.year,
    petitioner:k.petitioner,respondent:k.respondent,side:k.side,client:k.client,bench:k.bench,district:k.district,
    section:k.section,instructed:k.instructed,next:k.next,purpose:k.purpose,feeAgreed:k.feeAgreed,feeReceived:k.feeReceived})[n]??''});
  form.onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));
   Object.assign(k,{court:d.court,type:d.type,no:d.no,year:+d.year||k.year,petitioner:d.petitioner.trim(),respondent:d.respondent.trim(),
    side:d.side,client:d.client||'',bench:d.bench.trim(),district:d.district.trim(),section:d.section.trim(),instructed:d.instructed.trim(),
    next:d.next||'',purpose:d.purpose.trim()});
   if(!API.connected||API.fees){k.feeAgreed=+d.feeAgreed||0;k.feeReceived=+d.feeReceived||0}
   save();$('#dlg').close();render();caseDetail(id);
   if(API.connected&&k._api){const changes={court_system:k.court,case_type:k.type,case_no:k.no,case_year:k.year,
    party_a:k.petitioner,party_b:k.respondent||null,appear_for:/respond|defend|accus/i.test(k.side||'')?'party_b':'party_a',
    district:k.district||null,court_name:k.bench||null,section_law:k.section||null,next_date:k.next||null,
    next_purpose:k.purpose||null,instructing_advocate:k.instructed||null,party_id:uuidRe.test(k.client||'')?k.client:null};
    if(API.fees){changes.fee_agreed=String(k.feeAgreed||0);changes.fee_received=String(k.feeReceived||0)}
    try{const x=await apiFetch('/v1/legal/cases/'+id,{method:'PATCH',body:JSON.stringify({version:k._version||1,changes})});
     k._version=x.version||k._version;save();toast('Case changes synced')}
    catch(err){toast('Case changes kept locally; sync failed: '+err.message)}}
   else toast('Case changes saved locally')};
  $('#dlg').showModal()}
 window.editCaseApi=apiEditCase;
 const _caseDetailEdit=caseDetail;caseDetail=function(id){_caseDetailEdit(id);const k=caseById(id);if(!k)return;
  const row=$('#drawer .row');if(row&&apiCanWrite()&&window.rbacCan('cases','edit')&&!row.querySelector('[data-api-edit-case]'))row.insertAdjacentHTML('beforeend',
   '<button class="btn ghost small" data-api-edit-case aria-label="Edit case" onclick="editCaseApi(\''+id+'\')">Edit case</button>')};
 const _clientDetailEdit=clientDetail;clientDetail=function(id){_clientDetailEdit(id);const c=DB.clients.find(x=>x.id===id);if(!c)return;
  const row=$('#drawer .row');if(row&&apiCanWrite()&&window.rbacCan('clients','edit')&&!row.querySelector('[data-api-edit-client]'))row.insertAdjacentHTML('beforeend',
   '<button class="btn ghost small" data-api-edit-client aria-label="Edit client" onclick="editClientApi(\''+id+'\')">Edit client</button>'+
   (window.rbacCan('clients','delete')?'<button class="btn ghost small" aria-label="Deactivate client" onclick="deactivateClientApi(\''+id+'\')">Deactivate</button>':''))};
 window.deactivateClientApi=async function(id){const c=DB.clients.find(x=>x.id===id);if(!apiCanWrite()||!window.rbacCan('clients','delete')||!c||!confirm('Deactivate this client? Their linked history will remain.'))return;
  c.active=false;save();render();closeDrawer();
  if(API.connected&&c._api)try{await apiFetch('/v1/legal/clients/'+id,{method:'DELETE'});toast('Client deactivated on server')}
   catch(e){toast('Client deactivation kept locally; sync failed: '+e.message)}};
 const _toggleArchiveCase=window.toggleArchiveCase;window.toggleArchiveCase=function(id){_toggleArchiveCase(id);
  const k=caseById(id);if(API.connected&&k&&k._api)apiFetch('/v1/legal/archive/case/'+id,{method:'POST',body:JSON.stringify({archived:!!k.archived})})
   .then(x=>{k._version=x.version||k._version;toast(k.archived?'Case archive synced':'Case restored on server')})
   .catch(e=>toast('Case archive kept locally; sync failed: '+e.message))};
 const _toggleArchiveFile=window.toggleArchiveFile;window.toggleArchiveFile=function(id){_toggleArchiveFile(id);
  const f=DB.files.find(x=>x.id===id);if(API.connected&&f&&f._api)apiFetch('/v1/legal/archive/file/'+id,{method:'POST',body:JSON.stringify({archived:!!f.archived})})
   .then(x=>{f._version=x.version||f._version;toast('File archive synced')}).catch(e=>toast('File archive kept locally; sync failed: '+e.message))};
 const _taskStatus=taskStatus;taskStatus=function(id,status){_taskStatus(id,status);const t=DB.tasks.find(x=>x.id===id);
  if(!API.connected||!t||!t._api)return;const apiStatus=({'Open':'open','For review':'for_review','Done':'done'})[status]||'open';
  apiFetch('/v1/legal/work-tasks/'+id,{method:'PATCH',body:JSON.stringify({version:t._version||1,changes:{status:apiStatus}})})
   .then(x=>{t._version=x.version||t._version;toast('Task status synced')}).catch(e=>toast('Task status kept locally; sync failed: '+e.message))};
 const _moveFile=moveFile;moveFile=function(id){const f=DB.files.find(x=>x.id===id),before=f&&{place:f.place,status:f.status,outTo:f.outTo};
  _moveFile(id);if(!API.connected||!f||!f._api)return;
  apiFetch('/v1/legal/paper-files/'+id,{method:'PATCH',body:JSON.stringify({version:f._version||1,changes:{
   place:f.place||null,status:({'In place':'in_place','Out':'out','Missing':'missing'})[f.status]||'in_place',
   notes:f.outTo?'Out to '+f.outTo+(f.since?' since '+f.since:''):null}})})
   .then(x=>{f._version=x.version||f._version;toast('File location synced')})
   .catch(e=>{Object.assign(f,before);save();render();toast('File location reverted; sync failed: '+e.message)})};
 const _fileMatter=fileMatter;fileMatter=function(id){const m=DB.matters.find(x=>x.id===id);_fileMatter(id);
  const k=DB.cases[0];if(!API.connected||!m||!m._api||!k)return;
  const body={court_system:k.court,case_type:k.type,case_no:k.no,case_year:k.year,party_a:k.petitioner,
   party_b:k.respondent||null,appear_for:'party_a',party_id:uuidRe.test(k.client||'')?k.client:null,
   filing_date:k.filed||todayISO(),status:'running',tell_client:!!k.tell,is_own_case:!!k.own};
  apiFetch('/v1/legal/matters/'+id+'/file',{method:'POST',body:JSON.stringify(body)})
   .then(x=>{const remote=x.case||{};Object.assign(k,mapCase(remote,k));m.status='Filed';
    m._version=x.matter&&x.matter.version||m._version;save();render()})
   .catch(e=>toast('Matter filing kept locally; sync failed: '+e.message))};
 const _markAttendance=window.markAttendance;window.markAttendance=function(name,status){_markAttendance(name,status);
  const s=DB.staff.find(x=>x.name===name&&x._memberId);if(!API.connected||!s)return;
  const apiStatus=({'Present':'present','Absent':'absent','Late':'late','Half day':'half_day','Leave':'leave','Remote':'remote','Holiday':'holiday'})[status]||'present';
  apiFetch('/v1/legal/hr/attendance',{method:'POST',body:JSON.stringify({member_id:s._memberId,work_date:todayISO(),status:apiStatus})})
   .then(()=>toast('Attendance synced')).catch(e=>toast('Attendance kept locally; sync failed: '+e.message))};
 const _leaveDecision=window.leaveDecision;window.leaveDecision=function(id,status){const l=DB.leaveRequests.find(x=>x.id===id);_leaveDecision(id,status);
  if(!API.connected||!l||!l._apiId)return;
  apiFetch('/v1/legal/hr/leave/'+l._apiId,{method:'PATCH',body:JSON.stringify({status:status.toLowerCase()})})
   .then(()=>toast('Leave decision synced')).catch(e=>toast('Leave decision kept locally; sync failed: '+e.message))};
 const _leaveForm=window.leaveForm;window.leaveForm=function(){_leaveForm();const form=$('#lvform');if(!form||!API.connected)return;
  const original=form.onsubmit;form.onsubmit=async e=>{const name=$('#lv-name').value,member=DB.staff.find(s=>s.name===name&&s._memberId);
   const from=$('#lv-from').value,to=$('#lv-to').value,reason=$('#lv-reason').value.trim();original(e);
   if(!member)return;try{const x=await apiFetch('/v1/legal/hr/leave',{method:'POST',body:JSON.stringify({member_id:member._memberId,
    leave_type:'other',from_date:from,to_date:to,reason})});const l=DB.leaveRequests.find(v=>v.name===name&&v.from===from&&v.to===to&&v.reason===reason);
    if(l&&x.id){l.id=x.id;l._apiId=x.id;l._version=x.version||1;save()};toast('Leave request synced')}
    catch(err){toast('Leave request kept locally; sync failed: '+err.message)}}};
 badge();
 /* Silent restore: token from this tab session only; failure = Offline badge */
 (async()=>{try{
   const saved=JSON.parse(sessionStorage.getItem('mindlegal-api')||'null');
   if(!saved||!sessionStorage.getItem('mindlegal-api-token'))return;
   API.email=saved.email||'';API.workspace=saved.workspace||'';API.role=saved.role||'';
   const me=await apiFetch('/v1/me');API.role=me.role||API.role;API.permissions=me.permissions;
   API.fees=me.permissions===null||(Array.isArray(me.permissions)&&me.permissions.some(p=>p.permission==='legal:fees'));
   await refreshFromApi();API.connected=true;badge();render();
  }catch(e){API.connected=false;badge()}})();
})();
