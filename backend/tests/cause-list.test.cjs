const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('src/cause-list.ts','utf8');
const main=fs.readFileSync('src/main.ts','utf8');
const job=fs.readFileSync('scripts/cause-list-job.cjs','utf8');

function extract(name){
  const m=src.match(new RegExp('export function '+name+'\\([\\s\\S]*?\\n\\}'));
  assert.ok(m,name+' exists in src/cause-list.ts');
  return m[0].replace('export function','function')
    .replace(/spec:string\|undefined,fallback:number\[\]/,'spec,fallback')
    .replace(/:number\[\]/g,'').replace(/:string\[\]/g,'')
    .replace('const out=new Set<number>()','const out=new Set()');
}

test('parseCourtIds handles lists, ranges and fallback',()=>{
  const fn=vm.runInNewContext(extract('parseCourtIds')+';parseCourtIds');
  assert.deepEqual([...fn(undefined,[1,4,89,126])],[1,4,89,126]);
  assert.deepEqual([...fn('1-3,16,20-21',[])],[1,2,3,16,20,21]);
  assert.deepEqual([...fn(' 16 , 1 ,16 ',[])],[1,16]);
  assert.throws(()=>fn('abc',[]),/Invalid court_id/);
  assert.throws(()=>fn('9-2',[]),/Invalid court_id range/);
});

test('bench enumeration is env-configurable with AD ids + HCD discovery range',()=>{
  assert.match(src,/AD_COURT_IDS=\[1,4,89,126\]/);
  assert.match(src,/HCD_DISCOVERY_RANGE='1-70'/);
  assert.match(src,/MINDCRM_AD_COURT_IDS/);
  assert.match(src,/MINDCRM_HCD_COURT_IDS/);
  assert.match(src,/label TBC/);
});

test('ingest upserts entries on entry_hash and records fetch runs',()=>{
  assert.match(src,/INSERT INTO mindcrm\.cause_list_fetch_runs/);
  assert.match(src,/ON CONFLICT\(entry_hash\) DO UPDATE/);
  assert.match(src,/status='unchanged'/);
  assert.match(src,/raw_sha256/);
});

test('matching: exact auto-matches with listed diary, fuzzy stays pending',()=>{
  assert.match(src,/cand\.tier==='fuzzy'\?'pending':'auto_matched'/);
  assert.match(src,/ON CONFLICT\(tenant_id,entry_id,case_id\) DO NOTHING/);
  assert.match(src,/'listed'/);
  assert.match(src,/next_date IS NULL OR next_date<=\$3/); // forward-only
  assert.match(src,/match\.status==='rejected'/); // never resurrect decisions
});

test('confirm queue, today and admin run routes are registered',()=>{
  for(const route of ['legal/cause-list/confirm','legal/cause-list/confirm/:id',
    'legal/cause-list/today','legal/cause-list/run'])
    assert.ok(main.includes("'"+route+"'"),'missing route '+route);
  // Cause-list routes must precede the generic legal/:resource route.
  assert.ok(main.indexOf('legal/cause-list/confirm')<main.indexOf("'legal/:resource'"));
});

test('permissions: read for queue/today, write for decide, Admin for run',()=>{
  assert.match(src,/confirmQueue[\s\S]{0,200}allow\(c,'legal:read'\)/);
  assert.match(src,/decideConfirm[\s\S]{0,200}allow\(c,'legal:write'\)/);
  assert.match(src,/listedToday[\s\S]{0,200}allow\(c,'legal:read'\)/);
  assert.match(src,/member\.role!=='Admin'/);
  assert.match(src,/z\.enum\(\['confirm','reject'\]\)/);
  assert.match(src,/audit\(c,'legal\.cause_list\.'/);
});

test('run route fetches outside the DB transaction',()=>{
  const run=src.slice(src.indexOf('export async function runRoute'));
  assert.ok(run.indexOf('fetchBenches')<run.indexOf("db.query('BEGIN')"),
    'fetchBenches must precede BEGIN');
});

test('evening job script is cron-friendly and defaults to tomorrow',()=>{
  assert.match(job,/runIngestJob/);
  assert.match(job,/DATABASE_URL is required/);
  assert.match(src,/tomorrowDhaka/);
  assert.match(src,/Asia\/Dhaka/);
});
