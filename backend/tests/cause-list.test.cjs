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

test('bench heading extraction: courtroom label + composition from page top',()=>{
  assert.match(src,/export function extractBenchHeading/);
  assert.match(src,/JUDGE-IN-CHAMBER/);
  assert.match(src,/Building\\s\+\)\?Court No/);
  assert.match(src,/benchComposition/);
  // Parser seeds entry labels from the page heading, not only table rows.
  assert.match(src,/const pageHeading=extractBenchHeading\(html\)/);
  assert.match(src,/courtLabel:string\|null=pageHeading\.courtLabel/);
});

test('bench label resolution: page heading wins over placeholder',()=>{
  assert.match(src,/export function resolveBenchLabel/);
  assert.match(src,/heading\?\.courtLabel/);
  assert.match(src,/observedLabel:resolveBenchLabel\(bench,r\.heading,r\.entries\)/);
  assert.match(src,/bench_labels:results\.filter/);
  assert.match(src,/bench_composition:r\.benchComposition/);
});

test('bench-map snapshot covers AD ids and HCD discovery range',()=>{
  const map=JSON.parse(fs.readFileSync('../backend/data/bench-map.json','utf8'));
  const ad=map.divisions.appellate.mappings;
  assert.deepEqual(ad.map(m=>m.court_id),[1,4,89,126]);
  assert.ok(ad.every(m=>m.label),'all AD ids labeled');
  const hcd=map.divisions.high_court.mappings;
  const ids=new Set(hcd.map(m=>m.court_id));
  for(let i=1;i<=70;i++)assert.ok(ids.has(i),'HCD court_id '+i+' present');
  const labeled=hcd.filter(m=>m.label).length;
  assert.ok(labeled>=55,'most HCD ids labeled (58/70 observed 2026-12-15), got '+labeled);
  for(const m of hcd)if(!m.label)assert.equal(m.status,'unverified');
});
