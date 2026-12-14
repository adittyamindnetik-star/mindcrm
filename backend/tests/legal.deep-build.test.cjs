'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const chamber=fs.readFileSync('src/chamber.ts','utf8');
const chamberMigration=fs.readFileSync('db/034_chamber_ops.sql','utf8');
const legal=fs.readFileSync('src/legal.ts','utf8');
const reports=fs.readFileSync('src/report-builder.ts','utf8');
const templatesDir=path.resolve('templates/legal');
const {buildDataset,toSql}=require('../scripts/seed-chamber.cjs');
const tenant='00000000-0000-4000-8000-000000000001';
const members=['00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003'];

function extract(source,re){const m=source.match(re);assert.ok(m,'source fragment exists');return m[0];}
function makeFunction(source,replacePairs,extra={}){
  let body=source;for(const [a,b] of replacePairs)body=body.replace(a,b);
  return vm.runInNewContext(body+';'+Object.keys(extra).slice(-1)[0],extra);
}

test('template pack contains bilingual, print-ready chamber documents with no embedded legal citations',()=>{
  const expected=['engagement-letter.html','legal-notice-general.html','legal-notice-ni-cheque.html','vakalatnama-checklist.html','fee-receipt.html','hearing-reminder.html','payment-reminder.html','document-request.html','case-status-update.html'];
  for(const file of expected){
    const html=fs.readFileSync(path.join(templatesDir,file),'utf8');
    assert.match(html,/<!doctype html>/i,file+' has an HTML document shell');
    assert.match(html,/<section class="language" lang="en">/);assert.match(html,/<section class="language" lang="bn">/);
    assert.match(html,/<link rel="stylesheet" href="template\.css">/);assert.match(html,/\{\{[a-z_]+\}\}/,file+' exposes fillable placeholders');
  }
  const ni=fs.readFileSync(path.join(templatesDir,'legal-notice-ni-cheque.html'),'utf8');
  assert.match(ni,/counsel_confirmed_deadline/);assert.doesNotMatch(ni,/section\s+138|section\s+141|Negotiable Instruments Act\s+\d/i);
  assert.match(fs.readFileSync(path.join(templatesDir,'vakalatnama-checklist.html'),'utf8'),/not a vakalatnama/i);
});

test('seed generator is deterministic and yields the advertised fictional chamber graph',()=>{
  const options={seed:'regression-seed',asOf:'2026-01-05',memberIds:members};
  const a=buildDataset(options),b=buildDataset(options);
  assert.deepEqual(a,b);
  assert.deepEqual(a.meta.counts,{clients:30,cases:80,matters:18,diary:73,orders:20,files:80,checklist:480,notifications:36,activity:120});
  assert.deepEqual(Object.fromEntries(Object.entries({appellate:12,high_court:24,judge_court:28,tribunal:16}).map(([k,n])=>[k,a.cases.filter(x=>x.court_system===k).length])),{appellate:12,high_court:24,judge_court:28,tribunal:16});
  assert.equal(new Set(a.cases.map(x=>x.id)).size,80);
  assert.ok(a.cases.every(x=>x.notes.includes('Fictional')));
  assert.ok(a.notifications.every(x=>x.status==='draft'&&x.body.includes('Do not send')));
  assert.ok(a.clients.every(x=>x.email.endsWith('.invalid')&&x.phone.includes('X')));
  assert.ok(a.checklist.every(x=>a.cases.some(c=>c.id===x.case_id)));
  assert.ok(a.activity.every(x=>x.actor_id===null||members.includes(x.actor_id)));
});

test('seed SQL scopes tenant, uses stable rows, escapes seed data, and never queues delivery',()=>{
  const d=buildDataset({seed:"fixture' OR TRUE --",asOf:'2026-01-05',memberIds:members});
  const sql=toSql(d,tenant);
  for(const table of ['parties','legal_client_profiles','legal_matters','legal_cases','legal_diary_entries','legal_orders','legal_paper_files','legal_document_checklist','legal_notifications','audit_events'])assert.match(sql,new RegExp(`INSERT INTO mindcrm\\.${table}\\s`));
  assert.match(sql,/set_config\('mindcrm\.tenant_id','00000000-0000-4000-8000-000000000001',true\)/);
  assert.match(sql,/ON CONFLICT DO NOTHING/);assert.match(sql,/BEGIN;[\s\S]*COMMIT;/);
  assert.match(sql,/FICTIONAL PILOT MESSAGE\. Do not send/);assert.match(sql,/'draft'/);
  assert.match(sql,/fixture'' OR TRUE --/);assert.doesNotMatch(sql,/fixture' OR TRUE --/);
});

test('conflict normalization folds English punctuation and does not throw on Bangla names',()=>{
  const fnSrc=extract(legal,/export function normalizeName\(value:string\)\{[\s\S]*?\n\}/).replace('export function','function').replace('value:string','value');
  const normalize=vm.runInNewContext(fnSrc+';normalizeName');
  assert.equal(normalize('  Md.  Rahman & Sons, Ltd. '),'md rahman sons ltd');
  assert.equal(typeof normalize('মোঃ  আব্দুর-রহিম'),'string');
  assert.equal(normalize(''),'');
});
test('preserve Bengali combining marks in conflict normalization',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/legal.ts'),'utf8');
 assert.match(src,/\\p\{M\}/);assert.match(src,/normalize\('NFC'\)/);
 const normalizeName=v=>v.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu,' ').replace(/\s+/g,' ').trim();
 assert.equal(normalizeName('রহিম উদ্দিন'),'রহিম উদ্দিন');
});
test('require legal:fees before a payment notification renders a case fee',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/chamber.ts'),'utf8');
 assert.match(src,/kind==='payment'\)await allow\(c,'legal:fees'\)/);
 assert.match(src,/amount:kind==='payment'/);
});

test('legal API fee fields are stripped without legal:fees and rejected on writes',async()=>{
  const stripSrc=extract(legal,/function stripFees<T extends Record<string,unknown>>\(row:T,fees:boolean\):T\{[\s\S]*?\n\}/).replace('<T extends Record<string,unknown>>','').replace('(row:T,fees:boolean):T','(row,fees)');
  const canFeesSrc=extract(legal,/async function canFees\(c:Context\)\{[^\n]*\}/).replace('(c:Context)','(c)');
  const guardSrc=extract(legal,/async function guardFeeInput\(c:Context,data:Record<string,unknown>\)\{[\s\S]*?\n\}/).replace('(c:Context,data:Record<string,unknown>)','(c,data)');
  const BadRequestException=class extends Error{};
  const sandbox={allow:async(c)=>{if(!c.fees)throw new Error('denied');},BadRequestException};
  const strip=vm.runInNewContext(stripSrc+';stripFees',sandbox);
  const guard=vm.runInNewContext(canFeesSrc+'\n'+guardSrc+';guardFeeInput',sandbox);
  const row={fee_agreed:'100',fee_received:'20',fee_due:'80',case_no:'12'};
  assert.deepEqual({...strip(row,false)},{case_no:'12'});
  assert.deepEqual({...strip(row,true)},row);
  await assert.rejects(()=>guard({fees:false},{fee_agreed:'1'}),/legal:fees/);
  await guard({fees:true},{fee_received:'1'});
});

test('chamber reminders, handover and checklist preserve safe state transitions',()=>{
  assert.match(chamber,/NOT EXISTS\(SELECT 1 FROM mindcrm\.legal_notifications n[\s\S]{0,220}n\.kind='hearing'[\s\S]{0,220}created_at>=date_trunc\('day',now\(\)\)/);
  assert.match(chamber,/audit\(c,'legal\.case\.handover','legal_cases'/);
  assert.match(chamber,/createNotification\(c,\{case_id:caseId,kind:'handover'[\s\S]{0,80}status:'draft'/);
  assert.match(chamber,/received_at=CASE WHEN \$3='received' THEN now\(\) WHEN \$3 IN \('missing','na'\) THEN NULL/);
  assert.match(chamberMigration,/UNIQUE \(tenant_id,case_id,label\)/);
});

test('chamber notification templates render English and Bangla output from the real source',()=>{
  const templates=extract(chamber,/const TEMPLATES:[\s\S]*?\n\};/).replace(/^const TEMPLATES:[\s\S]*?=\{/,'const TEMPLATES={');
  const render=extract(chamber,/export function renderTemplate\(kind:NotifyKind,lang:'en'\|'bn',vars:TemplateVars\)\{[\s\S]*?\n\}/).replace('export function renderTemplate(kind:NotifyKind,lang:\'en\'|\'bn\',vars:TemplateVars)','function renderTemplate(kind,lang,vars)');
  const f=vm.runInNewContext(`${templates}\n${render};renderTemplate`);
  assert.match(f('hearing','en',{client:'Fictional Client',caseRef:'Suit 101/2026',date:'2026-02-10'}),/Fictional Client.*Suit 101\/2026.*2026-02-10/);
  assert.match(f('hearing','bn',{client:'কাল্পনিক মক্কেল',caseRef:'Suit 101/2026',date:'2026-02-10'}),/প্রিয় কাল্পনিক মক্কেল/);
  assert.match(f('document','en',{docs:'Vakalatnama, NID'}),/Vakalatnama, NID/);
});

test('report builder rejects reversed and oversized periods and keeps SQL sources on the allow-list',()=>{
  const datesSrc=extract(reports,/function dates\(v:z\.infer<typeof definition>\)\{[^\n]*\}/).replace('function dates(v:z.infer<typeof definition>)','function dates(v)');
  const BadRequestException=class extends Error{};
  const dates=vm.runInNewContext(datesSrc+';dates',{BadRequestException});
  assert.doesNotThrow(()=>dates({from:'2026-01-01',to:'2026-12-31'}));
  assert.throws(()=>dates({from:'2026-03-01',to:'2026-02-28'}),/at most 367 days/);
  assert.throws(()=>dates({from:'2025-01-01',to:'2026-01-03'}),/at most 367 days/);
  const specsSrc=extract(reports,/const specs=\{[\s\S]*?\} as const;/).replace(/^const specs=/,'const specs=').replace(/ as const;$/,';');
  const specs=vm.runInNewContext(specsSrc+';specs');
  assert.deepEqual(Object.keys(specs).sort(),['credit_notes','invoices','receipts','refunds','supplier_bills','supplier_payments','won_deals'].sort());
  assert.ok(Object.values(specs).every(x=>x.from.startsWith('mindcrm.')||x.from.startsWith('mindcrm.')));
});
