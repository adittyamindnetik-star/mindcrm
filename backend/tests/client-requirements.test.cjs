const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const src=fs.readFileSync('src/client-requirements.ts','utf8');
const migration=fs.readFileSync('db/041_client_requirements.sql','utf8');

function extract(name){
  const match=src.match(new RegExp('export function '+name+'\\([\\s\\S]*?\\n\\}'));
  assert.ok(match,name+' exists');
  return match[0].replace('export function','function').replace(/\(rows:\{[^}]*\}\[\]\)/,'(rows)')
    .replace(/\((\w+):(?:string|number)(?=[,)])/g,'($1')
    .replace(/,(\w+):(?:string|number)(?=[,)])/g,',$1')
    .replace(/\)\s*:\s*[\w\[\]|']+\s*\{/,'){');
}
// buildFileSummary has an interface param; strip it manually.
const summarySrc=src.match(/export function buildFileSummary\([\s\S]*?\n\}/)[0]
  .replace('export function','function').replace('(input:FileSummaryInput)','(input)').replace(/:string\[\]/g,'');
const pure=vm.runInNewContext([
  "const {createHmac,timingSafeEqual}=require('node:crypto');",
  "class BadRequestException extends Error{}",
  extract('expenseTotals'),extract('verifyGatewaySignature'),
  extract('buildGatewayInitiation'),summarySrc,
].join('\n')+';({expenseTotals,verifyGatewaySignature,buildGatewayInitiation,buildFileSummary})',
  {require,Buffer});

test('expense totals: billable due excludes void/reimbursed',()=>{
  const t=pure.expenseTotals([
    {amount:'1000.50',billable:true,reimbursed:false,status:'recorded'},
    {amount:'500',billable:true,reimbursed:true,status:'recorded'},
    {amount:'200',billable:false,reimbursed:false,status:'recorded'},
    {amount:'999',billable:true,reimbursed:false,status:'void'},
  ]);
  assert.deepEqual({...t},{total:'1700.50',billable:'1500.50',due:'1000.50',count:3});
});

test('staff profile response omits monthly salary without legal:fees',()=>{
  const helper=src.match(/function staffProfileResponse\([\s\S]*?\n\}/)[0]
    .replace('(row:Record<string,unknown>,canViewFees:boolean)','(row,canViewFees)');
  const response=vm.runInNewContext(helper+';staffProfileResponse');
  const row={member_id:'m-1',designation:'Junior',monthly_salary:'45000'};
  const privateView=response(row,false);
  assert.equal(privateView.monthly_salary,undefined);
  assert.deepEqual({...privateView},{member_id:'m-1',designation:'Junior'});
  assert.equal(row.monthly_salary,'45000');
  assert.equal(response(row,true).monthly_salary,'45000');
});

test('gateway signature HMAC verify, tamper rejected',()=>{
  const payload='{"tran_id":"MCL-1","status":"VALID"}';
  const sig=crypto.createHmac('sha256','test-secret').update(payload).digest('hex');
  assert.equal(pure.verifyGatewaySignature(payload,sig,'test-secret'),true);
  assert.equal(pure.verifyGatewaySignature(payload+'x',sig,'test-secret'),false);
  assert.equal(pure.verifyGatewaySignature(payload,sig,'wrong'),false);
  assert.equal(pure.verifyGatewaySignature(payload,'','test-secret'),false);
});

test('gateway initiation: providers + manual cash/bank/cheque fallback, no credentials',()=>{
  const ssl=pure.buildGatewayInitiation('sslcommerz','T1','100.00','BDT');
  assert.equal(ssl.action,'redirect');assert.ok(ssl.env.includes('SSLCOMMERZ_STORE_ID'));
  assert.ok(ssl.env.every(e=>/^[A-Z_]+$/.test(e))); // env names only, no values
  const bk=pure.buildGatewayInitiation('bkash','T2','100.00','BDT');
  assert.equal(bk.provider,'bkash');
  const man=pure.buildGatewayInitiation('manual','T3','100.00','BDT');
  assert.deepEqual([...man.methods],['cash','bank','cheque']);
  assert.throws(()=>pure.buildGatewayInitiation('wire','T4','1','BDT'));
});

test('file summary deterministic: work done, next, risks, disclaimer',()=>{
  const s=pure.buildFileSummary({
    caseRef:'Writ Petition 4521/2026',client:'Arif Rahman',counsel:null,
    category:'active',status:'running',nextDate:null,nextPurpose:null,
    nextAction:'Collect certified copy',
    workDone:['2026-12-01: adjourned'],docsReady:['Petition'],
    docsMissing:['Affidavit'],
    deadlines:[{label:'Appeal prep',dueDate:'2020-01-01',status:'open'}],
    feeDue:'50000',lastActivity:'2026-12-10',
  });
  assert.ok(s.risks.some(r=>r.includes('missing')));
  assert.ok(s.risks.some(r=>r.includes('No counsel')));
  assert.ok(s.risks.some(r=>r.includes('overdue')));
  assert.ok(s.next_steps[0].includes('certified copy'));
  assert.match(s.disclaimer,/not AI legal analysis/);
});

test('migration 041: tables, category/archive, RLS forced, portal function',()=>{
  for(const t of ['legal_client_expenses','hr_staff_profiles','hr_attendance',
    'hr_leave_requests','legal_meetings','legal_online_payment_intents'])
    assert.match(migration,new RegExp('CREATE TABLE mindcrm\\.'+t));
  assert.match(migration,/category IN \('active','archive','corporate','advisory'\)/);
  assert.match(migration,/archived_at/);
  assert.match(migration,/FORCE ROW LEVEL SECURITY/);
  assert.match(migration,/legal_client_portal_dashboard/);
  assert.match(migration,/SECURITY DEFINER/);
  assert.match(migration,/responsible_id IS the/);
  assert.ok(!/wire|bKash.*method/i.test(migration.replace(/bkash/g,'')));
});

test('source: fee gating, counsel label, audit, token hash',()=>{
  assert.match(src,/feeGate\(c,true\)/);
  assert.match(src,/display_name counsel/);
  assert.match(src,/createHash\('sha256'\)/);
  assert.match(src,/audit\(c,'legal\.expense\.create'/);
  assert.match(src,/audit\(c,'legal\.meeting\.create'/);
  assert.match(src,/legal_deadlines/);
});
