const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('src/legal-reports.ts','utf8');

function extract(name){
  const match=src.match(new RegExp('(?:export )?function '+name+'\\([\\s\\S]*?\\n\\}'));
  assert.ok(match,name+' exists in src/legal-reports.ts');
  const lines=match[0].replace('export function','function').split('\n');
  lines[0]=lines[0].replace(/\((\w+):[^,)]+/g,'($1').replace(/,(\w+):[^,)]+/g,',$1');
  return lines.join('\n')
    .replace(/\(v:[^)]+\)/g,'(v)')
    .replace(/const joined:string=/g,'const joined=')
    .replace('(columns as (string|ReportColumn)[])','columns');
}
test('reportCsv quotes, escapes and labels',()=>{
  const code=[extract('csvCell'),extract('reportCsv')].join('\n')
    .replace('function csvCell(value)','function csvCell(value)')
    +';({reportCsv})';
  const {reportCsv}=vm.runInNewContext(code);
  const csv=reportCsv(
    [{case_ref:'writ petition 4521/2026',client:'Rahman, Arif',note:'said "urgent"\ncall',due:null,tags:['a','b']}],
    [{key:'case_ref',label:'Case'},{key:'client',label:'Client'},{key:'note',label:'Note'},
     {key:'due',label:'Due'},{key:'tags',label:'Tags'}]);
  assert.equal(csv,'Case,Client,Note,Due,Tags\n'+
    'writ petition 4521/2026,"Rahman, Arif","said ""urgent""\ncall",,a; b\n');
  assert.equal(reportCsv([],['a','b']),'a,b\n');
});
test('diaryRange day/week(Sun-Sat)/month',()=>{
  const code='const iso=d=>d.toISOString().slice(0,10);'+
    extract('addDays')+'\n'+extract('diaryRange')+';({diaryRange})';
  const {diaryRange}=vm.runInNewContext(code);
  assert.deepEqual({...diaryRange('2026-12-14','day')},{from:'2026-12-14',to:'2026-12-14'});
  // 2026-12-14 is a Monday; Bangladesh court week runs Sunday-Saturday.
  assert.deepEqual({...diaryRange('2026-12-14','week')},{from:'2026-12-13',to:'2026-12-19'});
  assert.deepEqual({...diaryRange('2026-02-10','month')},{from:'2026-02-01',to:'2026-02-28'});
  assert.deepEqual({...diaryRange('2024-02-10','month')},{from:'2024-02-01',to:'2024-02-29'});
});
test('agingBucket boundaries',()=>{
  const {agingBucket}=vm.runInNewContext(extract('agingBucket')+';({agingBucket})');
  assert.equal(agingBucket(0),'0-30');assert.equal(agingBucket(30),'0-30');
  assert.equal(agingBucket(31),'31-60');assert.equal(agingBucket(60),'31-60');
  assert.equal(agingBucket(61),'61-90');assert.equal(agingBucket(90),'61-90');
  assert.equal(agingBucket(91),'90+');
});
test('client history summary is deterministic and fee-aware',()=>{
  const {summarizeClientHistory}=vm.runInNewContext(
    extract('summarizeClientHistory')+';({summarizeClientHistory})');
  const facts={client_name:'Arif Rahman',since:'2026-01-01',tenure_days:347,
    cases_total:2,running:1,disposed:1,matters_open:1,hearings_past:5,
    hearings_upcoming:1,next_hearing:'2026-12-20',
    next_hearing_ref:'writ petition 4521/2026',docs_missing:2,
    fee_due:'50000.00',currency:'BDT',
    last_activity_at:'2026-12-14T10:00:00Z',last_notification_at:null};
  const text=summarizeClientHistory(facts);
  assert.match(text,/Arif Rahman has been a client since 2026-01-01 \(347 days\)/);
  assert.match(text,/2 case\(s\) on record: 1 running, 1 disposed, plus 1 open matter/);
  assert.match(text,/next on 2026-12-20 \(writ petition 4521\/2026\)/);
  assert.match(text,/2 required document\(s\) still missing/);
  assert.match(text,/Fees due: BDT 50000\.00/);
  assert.match(text,/Last recorded activity: 2026-12-14/);
  const noFees=summarizeClientHistory({...facts,fee_due:null});
  assert.ok(!noFees.includes('Fees due'),'fee line omitted without legal:fees');
});
test('module exports diary, history, reports, file register, parity',()=>{
  for(const fn of ['courtDiary','clientHistory','generateReport',
    'clientFileRegister','causeListParity'])
    assert.ok(src.includes('export async function '+fn),'missing '+fn);
  for(const kind of ['register','hearings','fees_aging','handler_workload',
    'orders_expiring','docs_missing','monthly_practice'])
    assert.ok(src.includes("'"+kind+"'"),'report kind '+kind);
  assert.match(src,/allow\(c,'legal:read'\)/);
  assert.match(src,/allow\(c,'legal:fees'\)/); // fees_aging hard gate
  assert.match(src,/legal_case_board/); // one-view board reused
  assert.match(src,/cause_list_matches/); // 033 tables reused
  assert.match(src,/CAUSE_LIST_DISCLAIMER/);
  assert.match(src,/source='next_date'|source.*next_date|'next_date',b\.next_purpose/);
});
