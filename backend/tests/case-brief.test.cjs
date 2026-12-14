const test=require('node:test'),assert=require('node:assert/strict'),
  fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('src/case-brief.ts','utf8');

// House style (legal-logic.test.cjs): extract the pure functions and run
// them in a vm; the DB entrypoint is covered by source assertions.
function extract(name){
  const match=src.match(new RegExp('export function '+name+'\\([\\s\\S]*?\\n\\}'));
  assert.ok(match,name+' exists in src/case-brief.ts');
  return match[0].replace('export function','function')
    .replace(/(\w+)\?:(CaseBriefData|CaseBriefOptions|BriefLang|string\[\]|string|number|boolean|any)(?=[,)])/g,'$1')
    .replace(/(\w+):(CaseBriefData|CaseBriefOptions|BriefLang|string\[\]|string|number|boolean|any)(?=[,)])/g,'$1')
    .replace(/\s+as\s+BriefSection\[\]/g,'');
}
const pure=vm.runInNewContext([
  extract('escapeMarkdown'),extract('briefIsoDate'),extract('briefDateTime'),
  extract('briefDaysBetween'),extract('briefMoney'),extract('briefStrings'),
  extract('buildCaseBrief'),
].join('\n')+';({escapeMarkdown,briefIsoDate,briefDateTime,briefDaysBetween,'
  +'briefMoney,briefStrings,buildCaseBrief})');

const TODAY='2026-12-14';
function sampleData(overrides={}){
  return {
    board:{
      case_id:'11111111-1111-1111-1111-111111111111',
      court_system:'judge_court',case_type:'Money Suit',case_no:'12',
      case_year:2024,party_a:'Rahim Uddin',party_b:'Karim Traders',
      appear_for:'party_a',district:'Dhaka',
      court_name:'Joint District Judge Court 3',status:'running',
      next_date:'2026-12-20',next_purpose:'Hearing on injunction',
      next_action:'Collect bank statement',next_action_due:'2026-12-13',
      client_name:'Rahim Uddin',handler_name:'Adv. Sultana',
      file_no:'F-101',file_place:'Locker 2',file_status:'in_place',
      currency:'BDT',fee_agreed:'150000.00',fee_received:'90000.00',
      fee_due:'60000.00',docs_missing:1,docs_total:3,
      next_order_expiry:'2026-12-16',
    },
    detail:{
      section_law:'Artha Rin Adalat Ain, section 5',
      filing_date:new Date(2024,0,15), // pg Date: local midnight
      opposite_advocate:'Adv. Chowdhury',instructing_advocate:null,
      notes:'Client says loan was repaid in part.',
      disposed_on:null,dispose_reason:null,
    },
    diary:[
      {entry_date:'2026-12-20',entry_time:'10:30:00',source:'manual',
        purpose:'Hearing on injunction',court_name:null,notes:null,
        completed:false},
      {entry_date:'2026-11-02',entry_time:null,source:'manual',
        purpose:'Written statement filed',court_name:'JDJ 3',
        notes:'Copy served',completed:true},
    ],
    orders:[
      {order_type:'Status quo',granted_on:'2026-11-02',
        expires_on:'2026-12-16',runs_till_next_date:false,
        status:'active',notes:null},
      {order_type:'Old stay',granted_on:'2026-01-01',
        expires_on:'2026-02-01',runs_till_next_date:false,
        status:'closed',notes:null},
    ],
    checklist:[
      {label:'Vakalatnama',required:true,status:'received',notes:null,
        sort_order:1},
      {label:'Bank statement',required:true,status:'missing',
        notes:'Ask client',sort_order:2},
      {label:'Trade licence',required:false,status:'na',notes:null,
        sort_order:3},
    ],
    documents:[
      {title:'Plaint',doc_type:'petition',doc_date:'2024-01-15',
        paper_location:'File F-101',is_private:false},
    ],
    activity:[
      {action:'legal.hearing.outcome',entity_type:'legal_cases',
        created_at:'2026-11-02 15:40',actor_name:'Adv. Sultana'},
      {action:'legal.retainer.deposit',entity_type:'legal_retainer_entries',
        created_at:'2026-11-01 11:00',actor_name:'Owner'},
    ],
    billing:{quoted_total:'150000.00',invoiced_total:'100000.00',
      paid_total:'90000.00',outstanding_total:'10000.00',
      quotation_count:1,invoice_count:2},
    fees_visible:true,chamber_name:'Sultana & Associates',
    today:TODAY,generated_on:TODAY,
    ...overrides,
  };
}

test('pure helpers: escape, dates, money, day math',()=>{
  assert.equal(pure.escapeMarkdown('A *B* [x](y) #1 | <script>'),
    'A \\*B\\* \\[x\\](y) \\#1 \\| \\<script\\>');
  assert.equal(pure.escapeMarkdown('line one\nline\ttwo'),'line one line two');
  assert.equal(pure.escapeMarkdown(null),'');
  assert.equal(pure.briefIsoDate(new Date(2026,11,20)),'2026-12-20');
  assert.equal(pure.briefIsoDate('2026-12-20T00:00:00.000Z'),'2026-12-20');
  assert.equal(pure.briefIsoDate(null),null);
  assert.equal(pure.briefIsoDate('not a date'),null);
  assert.equal(pure.briefDateTime('2026-12-14 09:05:00'),'2026-12-14 09:05');
  assert.equal(pure.briefDaysBetween('2026-12-14','2026-12-20'),6);
  assert.equal(pure.briefDaysBetween('2026-12-20','2026-12-14'),-6);
  assert.equal(pure.briefMoney('60000','BDT'),'BDT 60000.00');
  assert.equal(pure.briefMoney('0.5','BDT'),'BDT 0.50');
  assert.equal(pure.briefMoney(null,'BDT'),null);
});

test('brief: all sections, honest label, records-only facts',()=>{
  const brief=pure.buildCaseBrief(sampleData(),{lang:'en',today:TODAY});
  assert.equal(brief.case_ref,'Money Suit 12/2024');
  assert.equal(brief.lang,'en');
  assert.deepEqual([...brief.sections.map(s=>s.key)],
    ['header','client_handler','facts','history','orders','issues',
     'documents','fees','next_steps','activity']);
  assert.match(brief.markdown,/^# Hearing brief — Money Suit 12\/2024/);
  assert.match(brief.markdown,/not AI-generated legal analysis/);
  assert.match(brief.markdown,/Verify every fact against the case file/);
  assert.match(brief.markdown,/Rahim Uddin vs Karim Traders/);
  assert.match(brief.markdown,/2024-01-15/); // pg Date normalized
  assert.match(brief.markdown,/No facts beyond chamber records/);
  // Issues is a placeholder, never generated analysis.
  assert.match(brief.markdown,/placeholder for the advocate/);
  assert.match(brief.markdown,/- \[ \] State the issue/);
  assert.match(brief.markdown,/Confirm the recorded purpose: Hearing on injunction/);
  // Diary sorted oldest first; closed order excluded.
  const history=brief.sections.find(s=>s.key==='history').markdown;
  assert.ok(history.indexOf('2026-11-02')
    <history.indexOf('2026-12-20'));
  assert.doesNotMatch(brief.markdown,/Old stay/);
  assert.match(brief.markdown,/Status quo.*expires 2026-12-16 \(2 day\(s\) left\)/);
  // Deterministic: same input, byte-identical output.
  assert.equal(pure.buildCaseBrief(sampleData(),{lang:'en',today:TODAY})
    .markdown,brief.markdown);
});

test('brief: next steps derive from records (overdue, expiry, missing doc)',()=>{
  const brief=pure.buildCaseBrief(sampleData(),{lang:'en',today:TODAY});
  const steps=brief.sections.find(s=>s.key==='next_steps').markdown;
  assert.match(steps,/Collect bank statement \(due 2026-12-13, overdue\)/);
  assert.match(steps,/Hearing:\*\* 2026-12-20/);
  assert.match(steps,/Order expiring:\*\* Status quo/);
  assert.match(steps,/Collect: Bank statement/);
  assert.match(steps,/Follow up fee due: BDT 60000\.00/);
  assert.equal(brief.counts.docs_missing_required,1);
  assert.equal(brief.counts.orders_active,1);
});

test('brief: fee-blind omits every fee figure and fee activity',()=>{
  const brief=pure.buildCaseBrief(sampleData({fees_visible:false}),
    {lang:'en',today:TODAY});
  assert.equal(brief.fees_visible,false);
  assert.equal(brief.fee_summary,null);
  assert.match(brief.markdown,/legal:fees permission/);
  for(const figure of ['150000','90000','60000','100000','10000'])
    assert.doesNotMatch(brief.markdown,new RegExp(figure),figure);
  assert.doesNotMatch(brief.markdown,/retainer/);
  assert.match(brief.markdown,/legal\.hearing\.outcome/);
  const steps=brief.sections.find(s=>s.key==='next_steps').markdown;
  assert.doesNotMatch(steps,/Follow up fee/);
});

test('brief: fee-visible shows fee + billing summary',()=>{
  const brief=pure.buildCaseBrief(sampleData(),{lang:'en',today:TODAY});
  assert.match(brief.markdown,/Fee agreed:\*\* BDT 150000\.00/);
  assert.match(brief.markdown,/Outstanding:\*\* BDT 10000\.00/);
  assert.equal(brief.fee_summary.fee_due,'60000.00');
  assert.equal(brief.fee_summary.billing.invoice_count,2);
  assert.match(brief.markdown,/legal\.retainer\.deposit/);
});

test('brief: Bangla headings and disclaimer, values as recorded',()=>{
  const brief=pure.buildCaseBrief(sampleData(),{lang:'bn',today:TODAY});
  assert.equal(brief.lang,'bn');
  assert.match(brief.markdown,/# শুনানির ব্রিফ — Money Suit 12\/2024/);
  assert.match(brief.markdown,/এআই-তৈরি আইনি বিশ্লেষণ নয়/);
  assert.match(brief.markdown,/## মামলার পরিচয়/);
  assert.match(brief.markdown,/## শুনানির বিষয়সমূহ — আইনজীবী পূরণ করবেন/);
  assert.match(brief.markdown,/## ফি-এর অবস্থা/);
  assert.match(brief.markdown,/Rahim Uddin/); // recorded value untouched
});

test('brief: markdown injection in user data is escaped',()=>{
  const data=sampleData();
  data.board.party_a='Evil *Name* [click](https://example.com)';
  data.detail.notes='# Fake heading\n- fake item <img src=x>';
  const brief=pure.buildCaseBrief(data,{lang:'en',today:TODAY});
  assert.doesNotMatch(brief.markdown,/\[click\]\(/);
  assert.match(brief.markdown,/\\\[click\\\]/);
  assert.doesNotMatch(brief.markdown,/\n# Fake heading/);
  assert.match(brief.markdown,/\\<img/);
  assert.doesNotMatch(brief.markdown,/(^|[^\\])<img/);
});

test('brief: disposed and empty records stay honest',()=>{
  const data=sampleData({diary:[],orders:[],checklist:[],documents:[],
    activity:[],billing:null});
  data.board.status='disposed';data.board.next_date=null;
  data.board.next_purpose=null;data.board.next_action=null;
  data.detail.disposed_on='2026-12-01';
  data.detail.dispose_reason='Decreed';
  const brief=pure.buildCaseBrief(data,{lang:'en',today:TODAY});
  assert.match(brief.markdown,/Disposed:\*\* 2026-12-01 — Decreed/);
  assert.match(brief.markdown,/recorded as disposed/);
  assert.match(brief.markdown,/## Orders in force\n\n- None recorded/);
  assert.throws(()=>pure.buildCaseBrief({},{lang:'en'}),
    /Case board record required/);
});

test('caseBrief: legal:read gate, fee columns/billing only with legal:fees',()=>{
  assert.ok(src.includes('export async function caseBrief'));
  assert.match(src,/await allow\(c,'legal:read'\)/);
  assert.match(src,/allow\(c,'legal:fees'\)/);
  assert.match(src,/const feeCols=fees\?',fee_agreed,fee_received,fee_due':''/);
  assert.match(src,/const billing=fees\?/);
  assert.match(src,/mindcrm\.legal_case_board/);
  assert.match(src,/mindcrm\.legal_case_billing/); // 035 rollup view
  assert.match(src,/mindcrm\.legal_diary_entries/);
  assert.match(src,/entry_date<\$3::date[\s\S]*LIMIT 20/);
  assert.match(src,/entry_date>=\$3::date[\s\S]*LIMIT 10/);
  assert.match(src,/mindcrm\.legal_orders[\s\S]*status='active'/);
  assert.match(src,/mindcrm\.legal_document_checklist/);
  assert.match(src,/mindcrm\.legal_documents/);
  assert.match(src,/mindcrm\.audit_events/);
  // after_data is matched on, never selected/dumped into the brief.
  assert.match(src,/after_data->>'case_id'/);
  assert.doesNotMatch(src,/SELECT[^`]*after_data(?!->)/);
  assert.match(src,/legal\.retainer\.%/); // fee activity hidden when blind
  assert.match(src,/lang:z\.enum\(\['en','bn'\]\)/);
  assert.match(src,/NotFoundException\('Case not found'\)/);
  // Honesty: no AI claims anywhere in the module.
  assert.doesNotMatch(src,/AI-generated (brief|summary|analysis) (?!—)/);
  assert.match(src,/NO model, NO invented/);
});
