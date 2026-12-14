#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DEFAULT_SEED = 'mindcrm-legal-pilot-v1';
const COURTS = {
  appellate: { label: 'Appellate Division', types: ['civil petition','criminal petition','civil appeal','criminal appeal','civil misc petition'] },
  high_court: { label: 'High Court Division', types: ['writ petition','civil revision','criminal revision','first appeal','criminal misc'] },
  judge_court: { label: 'Judge Court', types: ['title suit','money suit','partition suit','criminal case','sessions case'] },
  tribunal: { label: 'Tribunal', types: ['artha rin suit','labour case','administrative tribunal application','tax appeal'] }
};
const CHECKLIST = ['Vakalatnama','Pleading / petition copy','Client identity document','Supporting annexures','Court fee receipt','Previous order'];
const PLACES = ['File room · Shelf A-1','Locker 02','Clerk desk · Cabinet B','Court bag rack','File room · Shelf C-4'];
const CLIENT_NAMES = ['Fictional Client','Fictional Enterprise'];
const OPPONENTS = ['Fictional Opposing Party','Fictional Trading House','Fictional Public Office','Fictional Estate Group'];
const PURPOSES = ['For hearing','For order','For evidence','For argument','For steps'];

function parseArgs(argv) {
  const args = { seed: DEFAULT_SEED, asOf: '2026-01-05', outDir: 'backend/seed-output', tenantId: '', memberIds: [] };
  for (let i=0;i<argv.length;i++) {
    const key=argv[i];
    if (key==='--help') { args.help=true; continue; }
    const value=argv[++i];
    if (!value || value.startsWith('--')) throw new Error(`Value required after ${key}`);
    if (key==='--seed') args.seed=value;
    else if (key==='--as-of') args.asOf=value;
    else if (key==='--out-dir') args.outDir=value;
    else if (key==='--tenant-id') args.tenantId=value;
    else if (key==='--member-ids') args.memberIds=value.split(',').map(x=>x.trim()).filter(Boolean);
    else throw new Error(`Unknown option: ${key}`);
  }
  return args;
}
function usage() {
  return 'Usage: node backend/scripts/seed-chamber.cjs --tenant-id UUID --member-ids UUID[,UUID...] [--seed TEXT] [--as-of YYYY-MM-DD] [--out-dir DIR]\nWrites chamber-seed.json and chamber-seed.sql. IDs must belong to the disposable demo tenant; the SQL creates no tenant/member accounts and sends no notifications.';
}
function assertArgs(a) {
  if (!a.tenantId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(a.tenantId)) throw new Error('--tenant-id must be an existing tenant UUID');
  if (!a.memberIds.length || a.memberIds.some(id=>!/^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.test(id))) throw new Error('--member-ids must contain one or more existing member UUIDs');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.asOf) || Number.isNaN(Date.parse(`${a.asOf}T00:00:00Z`))) throw new Error('--as-of must be YYYY-MM-DD');
}
function rngFor(seed) {
  let state=crypto.createHash('sha256').update(seed).digest().readUInt32LE(0)||1;
  return () => { state^=state<<13; state^=state>>>17; state^=state<<5; return (state>>>0)/0x100000000; };
}
function idFor(seed,kind,n) {
  const b=crypto.createHash('sha256').update(`${seed}/${kind}/${n}`).digest().subarray(0,16);
  b[6]=(b[6]&0x0f)|0x50; b[8]=(b[8]&0x3f)|0x80;
  const h=b.toString('hex'); return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
function dateAt(start,offset) { const d=new Date(`${start}T00:00:00Z`); d.setUTCDate(d.getUTCDate()+offset); return d.toISOString().slice(0,10); }
function buildDataset({seed=DEFAULT_SEED,asOf='2026-01-05',memberIds=[]}) {
  const rand=rngFor(seed), pick=a=>a[Math.floor(rand()*a.length)], chooseMember=()=>memberIds.length?pick(memberIds):null;
  const clients=Array.from({length:30},(_,i)=>{
    const n=i+1, company=i%3===0, name=`${company?'Fictional Enterprise':'Fictional Client'} ${String(n).padStart(3,'0')}${company?' Ltd':''}`;
    return {id:idFor(seed,'party',n),legal_name:name,client_type:company?'company':'individual',phone:`+8801XX000${String(n).padStart(4,'0')}`,email:`client${String(n).padStart(3,'0')}@example.invalid`,contact_pref:['whatsapp','email','phone'][i%3],referred_by:'Fictional pilot referral',address:`Fictional Address ${n}, ${['Dhaka','Chattogram','Rajshahi','Sylhet'][i%4]}`,notes:'Fictional pilot record; do not contact.'};
  });
  const courts=Object.keys(COURTS), counts={appellate:12,high_court:24,judge_court:28,tribunal:16}, cases=[];
  for(const court of courts) for(let j=0;j<counts[court];j++) {
    const n=cases.length+1, client=clients[(n*7)%clients.length], type=pick(COURTS[court].types), opened=dateAt(asOf,-(20+Math.floor(rand()*700))), next=dateAt(asOf,Math.floor(rand()*50)-5), disposed=n%11===0;
    const partyA=client.legal_name, partyB=`${pick(OPPONENTS)} ${String(n).padStart(3,'0')}`;
    cases.push({id:idFor(seed,'case',n),court_system:court,case_type:type,case_no:String(100+n),case_year:2024+(n%3),party_a:partyA,party_b:partyB,appear_for:n%2?'party_a':'party_b',district:['Dhaka','Gazipur','Chattogram','Rajshahi','Sylhet','Khulna','Cumilla','Bogura'][n%8],court_name:`${COURTS[court].label} · Fictional Bench ${String((n%12)+1).padStart(2,'0')}`,section_law:'',filing_date:opened,next_date:disposed?'':next,next_purpose:disposed?'':pick(PURPOSES),status:disposed?'disposed':'running',disposed_on:disposed?dateAt(asOf, -1):null,dispose_reason:disposed?'Fictional pilot closeout':null,fee_agreed:10000+Math.floor(rand()*190000),fee_received:Math.floor(rand()*90000),currency:'BDT',tell_client:true,is_own_case:true,responsible_id:chooseMember(),notes:'Fictional training record; not a real proceeding.',party_id:client.id,matter_id:null,next_action:disposed?'':pick(['Review order','Prepare client update','Collect certified copy','Check filing status']),next_action_due:disposed?null:dateAt(asOf,Math.floor(rand()*25)-2)});
  }
  const matters=Array.from({length:18},(_,i)=>{const n=i+1,client=clients[(n*11)%clients.length];return {id:idFor(seed,'matter',n),title:`Fictional pre-filing matter ${String(n).padStart(3,'0')}`,party_id:client.id,opposite_party:`${pick(OPPONENTS)} M${String(n).padStart(3,'0')}`,nature:['Property query','Contract review','Employment dispute','Debt recovery intake'][i%4],status:['new','in_progress','waiting'][i%3],responsible_id:chooseMember(),opened_on:dateAt(asOf,-i-1),notes:'Fictional pilot intake.'};});
  const diary=cases.filter(c=>c.status==='running').map((c,i)=>({id:idFor(seed,'diary',i+1),case_id:c.id,matter_id:null,entry_date:c.next_date,entry_time:`${10+(i%5)}:${i%2?'30':'00'}:00`,source:'manual',purpose:c.next_purpose,court_name:c.court_name,notes:'Fictional date; verify against court record.',completed:false}));
  const orders=cases.filter((c,i)=>i%4===0).map((c,i)=>({id:idFor(seed,'order',i+1),case_id:c.id,matter_id:null,order_type:['stay','bail','injunction','status quo'][i%4],granted_on:dateAt(asOf,-10-i),expires_on:dateAt(asOf,4+i),runs_till_next_date:false,status:i%6===0?'closed':'active',notes:'Fictional pilot order; not an actual court order.'}));
  const files=cases.map((c,i)=>({id:idFor(seed,'file',i+1),file_no:`PILOT-${String(i+1).padStart(4,'0')}`,title:`Fictional case folder ${String(i+1).padStart(3,'0')}`,case_id:c.id,party_id:c.party_id,place:PLACES[i%PLACES.length],status:i%19===0?'out':i%37===0?'missing':'in_place',notes:'Fictional physical-file location.'}));
  const checklist=[];cases.forEach((c,i)=>CHECKLIST.forEach((label,j)=>{const received=(i+j)%4===0;checklist.push({id:idFor(seed,'check',i*CHECKLIST.length+j+1),case_id:c.id,label,required:j!==5,status:received?'received':'missing',document_id:null,received_at:received?`${dateAt(asOf,-3)}T09:00:00Z`:null,updated_by:received?chooseMember():null,notes:'Fictional checklist fixture.',sort_order:j});}));
  const notifications=Array.from({length:36},(_,i)=>{const c=cases[(i*2)%cases.length],client=clients.find(x=>x.id===c.party_id);const kind=['hearing','payment','document','handover'][i%4],channel=client.contact_pref;return {id:idFor(seed,'notification',i+1),party_id:client.id,case_id:c.id,channel,kind,lang:i%2?'bn':'en',recipient:channel==='email'?client.email:client.phone,subject:`[FICTIONAL PILOT] ${kind} reminder`,body:`FICTIONAL PILOT MESSAGE. Do not send. ${kind} · ${c.case_type} ${c.case_no}/${c.case_year}.`,status:'draft',scheduled_for:null,provider_ref:null,error:null,attempt_count:0,created_by:chooseMember(),sent_at:null};});
  const activity=Array.from({length:120},(_,i)=>{const kind=i%5, entity=kind===1?checklist[i%checklist.length]:kind===2?files[i%files.length]:kind===3?notifications[i%notifications.length]:cases[i%cases.length];return {id:idFor(seed,'activity',i+1),actor_id:chooseMember(),action:['legal.case.seeded','legal.checklist.seeded','legal.file.seeded','legal.notification.drafted','legal.case.handover'][kind],entity_type:kind===1?'legal_document_checklist':kind===2?'legal_paper_file':kind===3?'legal_notification':'legal_case',entity_id:entity.id,before_data:null,after_data:{fixture:true,seed,summary:`Fictional activity ${String(i+1).padStart(3,'0')}`},request_id:`pilot-seed-${seed}-${i+1}`,created_at:`${dateAt(asOf,-(i%45))}T12:00:00Z`};});
  return {meta:{fixture:true,fictional:true,seed,as_of:asOf,warning:'All records are fictional training data. Notification records are drafts and must never be sent.',counts:{clients:clients.length,cases:cases.length,matters:matters.length,diary:diary.length,orders:orders.length,files:files.length,checklist:checklist.length,notifications:notifications.length,activity:activity.length}},clients,cases,matters,diary,orders,files,checklist,notifications,activity};
}
function sqlValue(v) {
  if(v===null||v===undefined) return 'NULL';
  if(typeof v==='boolean') return v?'TRUE':'FALSE';
  if(typeof v==='number') return String(v);
  if(typeof v==='object') return `'${JSON.stringify(v).replaceAll("'","''")}'::jsonb`;
  return `'${String(v).replaceAll("'","''")}'`;
}
function insertSql(table,tenantId,rows,columns) {
  if(!rows.length) return '';
  const all=rows.map(r=>[tenantId,...columns.map(k=>r[k])]);
  return `INSERT INTO mindcrm.${table} (tenant_id,${columns.join(',')})\nVALUES\n${all.map(row=>'  ('+row.map(sqlValue).join(',')+')').join(',\n')}\nON CONFLICT DO NOTHING;\n`;
}
function toSql(dataset,tenantId) {
  const partyRows=dataset.clients.map(c=>({id:c.id,legal_name:c.legal_name,is_customer:true,is_supplier:false,email:c.email,phone:c.phone,owner_id:null}));
  const statements=[`-- Fictional MindCRM chamber pilot seed. Review README before use.\nBEGIN;\nSELECT set_config('mindcrm.tenant_id',${sqlValue(tenantId)},true);\n`];
  statements.push(insertSql('parties',tenantId,partyRows,['id','legal_name','is_customer','is_supplier','email','phone','owner_id']));
  statements.push(insertSql('legal_client_profiles',tenantId,dataset.clients.map(c=>({party_id:c.id,client_type:c.client_type,referred_by:c.referred_by,contact_pref:c.contact_pref,address:c.address,notes:c.notes})),['party_id','client_type','referred_by','contact_pref','address','notes']));
  statements.push(insertSql('legal_matters',tenantId,dataset.matters,['id','title','party_id','opposite_party','nature','status','responsible_id','opened_on','notes']));
  statements.push(insertSql('legal_cases',tenantId,dataset.cases,['id','matter_id','party_id','court_system','case_type','case_no','case_year','party_a','party_b','appear_for','district','court_name','section_law','filing_date','next_date','next_purpose','opposite_advocate','instructing_advocate','status','disposed_on','dispose_reason','fee_agreed','fee_received','currency','tell_client','is_own_case','responsible_id','notes','next_action','next_action_due']));
  statements.push(insertSql('legal_diary_entries',tenantId,dataset.diary,['id','case_id','matter_id','entry_date','entry_time','source','purpose','court_name','notes','completed']));
  statements.push(insertSql('legal_orders',tenantId,dataset.orders,['id','case_id','matter_id','order_type','granted_on','expires_on','runs_till_next_date','status','notes']));
  statements.push(insertSql('legal_paper_files',tenantId,dataset.files,['id','file_no','title','case_id','party_id','place','status','notes']));
  statements.push(insertSql('legal_document_checklist',tenantId,dataset.checklist,['id','case_id','label','required','status','document_id','received_at','updated_by','notes','sort_order']));
  statements.push(insertSql('legal_notifications',tenantId,dataset.notifications,['id','party_id','case_id','channel','kind','lang','recipient','subject','body','status','scheduled_for','provider_ref','error','attempt_count','created_by','sent_at']));
  const activity=dataset.activity.map(a=>({...a,after_data:JSON.stringify(a.after_data)}));
  statements.push(insertSql('audit_events',tenantId,activity,['id','actor_id','action','entity_type','entity_id','before_data','after_data','request_id','created_at']));
  statements.push('COMMIT;\n');
  return statements.join('\n');
}
function main(argv=process.argv.slice(2)) {
  const args=parseArgs(argv); if(args.help){console.log(usage());return 0;} assertArgs(args);
  const dataset=buildDataset({seed:args.seed,asOf:args.asOf,memberIds:args.memberIds});
  const out=path.resolve(args.outDir);fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'chamber-seed.json'),JSON.stringify(dataset,null,2)+'\n');
  fs.writeFileSync(path.join(out,'chamber-seed.sql'),toSql(dataset,args.tenantId));
  console.log(`Wrote fictional seed: ${JSON.stringify(dataset.meta.counts)}\n${out}`);
  return dataset;
}
if(require.main===module) {
  try { const result=main(); if(result===0) process.exitCode=0; }
  catch(err) { console.error(err.message); console.error(usage()); process.exitCode=1; }
}
module.exports={buildDataset,toSql,idFor,parseArgs,assertArgs,usage};
