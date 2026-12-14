const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('src/legal-logic.ts','utf8');
const migration=fs.readFileSync('db/037_legal_logic.sql','utf8');

function extract(name){
  const match=src.match(new RegExp('export function '+name+'\\([\\s\\S]*?\\n\\}'));
  assert.ok(match,name+' exists in src/legal-logic.ts');
  return match[0].replace('export function','function')
    .replace(/\((\w+):(string|number|boolean|DeadlineTemplate|CaseHealthInput)(?=[,)])/g,'($1')
    .replace(/,(\w+):(string|number|boolean|DeadlineTemplate|CaseHealthInput)(?=[,)])/g,',$1')
    .replace(/\)\s*:\s*[\w\[\]']+\s*\{/,'){')
    .replace(/\s+as\s+[\w\[\]']+/g,'').replace(/\s+as const/g,'');
}
const pure=vm.runInNewContext([
  extract('moneyToCents'),extract('centsToMoney'),extract('addDays'),
  extract('daysBetween'),extract('computeDueDate'),extract('escalationLevel'),
  extract('templateMatches'),extract('caseHealthScore'),
].join('\n')+';({moneyToCents,centsToMoney,addDays,daysBetween,computeDueDate,'
  +'escalationLevel,templateMatches,caseHealthScore})');

test('money cents round-trip, no float drift',()=>{
  assert.equal(pure.moneyToCents('150000.00'),15000000);
  assert.equal(pure.moneyToCents('0.1')+pure.moneyToCents('0.2'),30);
  assert.equal(pure.centsToMoney(30),'0.30');
  assert.equal(pure.centsToMoney(12000000),'120000.00');
  assert.throws(()=>pure.moneyToCents('1.234'));
  assert.throws(()=>pure.moneyToCents('-5'));
});

test('deadline due computation and escalation levels',()=>{
  assert.equal(pure.computeDueDate('2026-12-14',30),'2027-01-13');
  assert.equal(pure.computeDueDate('2026-12-14',-7),'2026-12-07');
  assert.equal(pure.daysBetween('2026-12-14','2026-12-14'),0);
  assert.equal(pure.escalationLevel('2026-12-13','2026-12-14',7,2),'overdue');
  assert.equal(pure.escalationLevel('2026-12-16','2026-12-14',7,2),'critical');
  assert.equal(pure.escalationLevel('2026-12-20','2026-12-14',7,2),'warn');
  assert.equal(pure.escalationLevel('2027-01-13','2026-12-14',7,2),'ok');
});

test('template matching by court system and case-type pattern',()=>{
  const t={court_system:'judge_court',case_type_pattern:'money suit'};
  assert.equal(pure.templateMatches(t,'judge_court','Money Suit'),true);
  assert.equal(pure.templateMatches(t,'high_court','Money Suit'),false);
  assert.equal(pure.templateMatches(t,'judge_court','Writ Petition'),false);
  assert.equal(pure.templateMatches(
    {court_system:null,case_type_pattern:null},'appellate','Civil Appeal'),true);
});

const baseHealth={status:'running',docs_missing:0,docs_total:5,
  next_date:'2026-12-20',today:'2026-12-14',fee_due_cents:0,
  fee_agreed_cents:15000000,fees_visible:true,
  last_activity_date:'2026-12-13',open_deadlines_overdue:0,
  order_expiring_days:null,handler_assigned:true};

test('health score: clean case is 100 healthy, disposed is 100',()=>{
  const clean=pure.caseHealthScore(baseHealth);
  assert.equal(clean.score,100);assert.equal(clean.grade,'healthy');
  assert.equal(clean.reasons.length,0);
  assert.equal(pure.caseHealthScore({...baseHealth,status:'disposed',
    docs_missing:9,next_date:null}).score,100);
});

test('health score: deductions name reasons, worst first',()=>{
  const h=pure.caseHealthScore({...baseHealth,docs_missing:2,next_date:null,
    fee_due_cents:10000000,last_activity_date:'2026-10-01',
    open_deadlines_overdue:1,handler_assigned:false});
  // docs 16 + no date 25 + fee 20 (>=50% due) + stale 15 + deadline 15 + handler 10
  assert.equal(h.score,0);
  assert.equal(h.grade,'critical');
  assert.equal(h.reasons[0].code,'no_next_date');
  assert.ok(h.reasons.every(r=>r.points>0&&r.detail.length>0));
});

test('health score: fee-blind without legal:fees, past date penalized',()=>{
  const blind=pure.caseHealthScore({...baseHealth,fees_visible:false,
    fee_due_cents:15000000});
  assert.equal(blind.score,100);
  const past=pure.caseHealthScore({...baseHealth,next_date:'2026-12-10'});
  assert.equal(past.score,75);
  assert.equal(past.reasons[0].code,'next_date_passed');
});

test('migration: 5 tables, composite FKs, RLS forced, append-only ledger',()=>{
  for(const table of ['legal_retainer_accounts','legal_retainer_entries',
    'legal_deadline_templates','legal_deadlines','legal_hearing_outcomes'])
    assert.match(migration,new RegExp('CREATE TABLE mindcrm\\.'+table));
  assert.match(migration,/balance numeric\(18,2\) NOT NULL DEFAULT 0 CHECK\(balance>=0\)/);
  assert.match(migration,/entry_kind text NOT NULL CHECK\(entry_kind IN \('deposit','apply','refund'\)\)/);
  assert.match(migration,/method text CHECK\(method IN \('cash','bank','cheque'\)\)/);
  assert.match(migration,/outcome text NOT NULL CHECK\(outcome IN \('heard','adjourned','disposed','order'\)\)/);
  assert.match(migration,/UNIQUE \(tenant_id,party_id,currency\)/);
  assert.match(migration,/legal_deadlines_template_event/);
  for(const fk of ['legal_cases','documents','payments','legal_diary_entries',
    'legal_orders','legal_notifications','legal_deadline_templates','members','parties'])
    assert.match(migration,new RegExp(
      'FOREIGN KEY \\(tenant_id,\\w+\\) REFERENCES mindcrm\\.'+fk+'\\(tenant_id,id\\)'),fk);
  assert.match(migration,/FORCE ROW LEVEL SECURITY/);
  assert.match(migration,/GRANT SELECT,INSERT ON mindcrm\.legal_retainer_entries/);
  assert.doesNotMatch(migration,/workspace_editions/); // independent of 036
});

test('retainer: fee-gated, locked account, existing payment engine on apply',()=>{
  for(const fn of ['retainerDeposit','retainerRefund','retainerApply','retainerStatement'])
    assert.ok(src.includes('export async function '+fn),'missing '+fn);
  assert.match(src,/async function feeGate\(c:Context,write=false\)/);
  assert.equal((src.match(/await feeGate\(c,true\)/g)||[]).length,3);
  assert.match(src,/ON CONFLICT\(tenant_id,party_id,currency\) DO NOTHING/);
  assert.match(src,/FOR UPDATE/);
  assert.match(src,/is less than/); // overdraw rejected
  assert.match(src,/mindcrm\.allocate_payment/);
  assert.match(src,/'retainer'/); // payment method
  assert.match(src,/fee_received=fee_received\+\$3/);
  assert.match(src,/idempotency_key/);
  for(const action of ['legal.retainer.'])
    assert.ok(src.includes(action),action);
});

test('deadlines: builtin starters flagged counsel-review, generation idempotent',()=>{
  assert.match(src,/BUILTIN_DEADLINE_TEMPLATES/);
  assert.match(src,/counsel verify limitation/);
  assert.match(src,/ON CONFLICT\(tenant_id,case_id,template_id,event_date\)/);
  for(const fn of ['listDeadlineTemplates','createDeadlineTemplate',
    'generateCaseDeadlines','createCaseDeadline','listCaseDeadlines',
    'updateDeadlineStatus','deadlinesNeedingAttention'])
    assert.ok(src.includes('export async function '+fn),'missing '+fn);
});

test('hearing outcome: diary, order, disposal, draft notification, audit',()=>{
  assert.ok(src.includes('export async function recordHearingOutcome'));
  assert.ok(src.includes('export async function listHearingOutcomes'));
  assert.match(src,/INSERT INTO mindcrm\.legal_diary_entries/);
  assert.match(src,/INSERT INTO mindcrm\.legal_orders/);
  assert.match(src,/status='disposed'/);
  assert.match(src,/status:'draft'/); // never auto-sent
  assert.match(src,/legal\.hearing\.outcome/);
  assert.match(src,/adjourned requires next_date/);
});

test('health DB functions fee-blind and worst-first',()=>{
  assert.ok(src.includes('export async function caseHealth'));
  assert.ok(src.includes('export async function chamberCaseHealth'));
  assert.match(src,/fees_visible:fees/);
  assert.match(src,/a\.health\.score-b\.health\.score/);
  assert.match(src,/legal_deadlines d/);
});
