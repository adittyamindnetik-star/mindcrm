// Bangladesh Supreme Court cause-list ingest: fetcher + HTML parser + matcher.
// Sources (official, public HTML, no API exists):
//   Appellate Division: /web/cause_list_print_app.php?div_id=1&court_id=N&date1=DD/MM/YYYY&result=1
//   High Court Division: /cl/cause_list.php?court_id=N&date1=DD/MM/YYYY
// See backend/CAUSE_LIST.md for schedule, disclaimer and launch TODOs.
// No external dependencies: global fetch (Node >=22) + regex table parsing.
// Wired into main.ts under /v1/legal/cause-list/* (Confirm queue, listed
// today, admin run) and scripts/cause-list-job.cjs (evening ingest).
import {createHash} from 'node:crypto';
import {ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,auth,parse,pool,uuid} from './db';

export type Division='appellate'|'high_court';

export interface CaseRef{
  caseType:string;            // canonical, e.g. 'civil petition'
  caseTypeRaw:string;         // as printed, e.g. 'C.P.'
  caseNo:number;
  caseYear:number;            // 4-digit
  qualifier:string|null;      // e.g. 'fm', 'con' from 27(FM)/2024
}

export interface CauseListEntry{
  division:Division;
  courtId:number;
  listDate:string;            // ISO YYYY-MM-DD (canonical, ours)
  courtLabel:string|null;     // e.g. 'Annex Building Court No. 5'
  benchLabel:string|null;     // e.g. 'A) Bench : Justice ...'
  heading:string|null;        // e.g. 'For Hearing', 'Motion ...'
  serialNo:number|null;
  caseRef:CaseRef|null;       // null for In re / Tender / no-number matters
  connectedRefs:CaseRef[];
  caseCellRaw:string;
  partiesRaw:string|null;
  advocateRaw:string|null;    // AD only
  resultRaw:string|null;
  sourceUrl:string;
  entryHash:string;           // sha256 dedupe key, see 033_cause_list.sql
}

export interface UserCaseIdentity{
  caseId:string;
  division:Division;
  caseType:string;            // canonical
  caseNo:number;
  caseYear:number;
  qualifier:string|null;
  partyA?:string|null;
  partyB?:string|null;
}

export type MatchTier='exact'|'connected'|'fuzzy';
export interface MatchCandidate{
  entry:CauseListEntry;
  caseId:string;
  tier:MatchTier;
  reason:string;
  score:number;               // 1 for exact/connected, <1 for fuzzy
}

export const USER_AGENT='MindCRM-Legal/0.1 (cause-list ingest; contact: mindnetik)';
export const AD_COURT_IDS=[1,4,89,126] as const;

export function formatDateParam(isoDate:string):string{
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if(!m) throw new Error(`Expected ISO date YYYY-MM-DD, got ${isoDate}`);
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function causeListUrl(division:Division,courtId:number,isoDate:string):string{
  const d=encodeURIComponent(formatDateParam(isoDate));
  return division==='appellate'
    ? `https://www.supremecourt.gov.bd/web/cause_list_print_app.php?div_id=1&court_id=${courtId}&date1=${d}&result=1`
    : `https://supremecourt.gov.bd/cl/cause_list.php?court_id=${courtId}&date1=${d}`;
}

// Canonical case-type alias map. Keys are canonical names stored in
// cause_list_entries.case_type_canonical and compared against the tenant's
// legal_cases.case_type (also run through normalizeCaseType at match time,
// so free-text types like "C.P." or "Writ Pet." still match).
export const CASE_TYPE_ALIASES:Record<string,string[]>={
  'civil petition':['c.p.','cp','civil pet.','civil petition for leave to appeal','cpla'],
  'criminal petition':['crl.p.','crlp','cr.p.','criminal pet.','criminal petition for leave to appeal'],
  'civil misc petition':['civil misc. petition','c.m.p.','civil miscellaneous petition'],
  'criminal misc petition':['criminal misc. petition','crl.m.p.','criminal miscellaneous petition'],
  'contempt petition':['cont.p.','contp','contempt pet.'],
  'civil appeal':['c.a.','ca','civil app.'],
  'criminal appeal':['crl.a.','crla','cr.a.','criminal app.'],
  'civil revision':['c.r.','cr','civil rev.'],
  'criminal revision':['crl.r.','crl rev.','criminal rev.'],
  'writ petition':['w.p.','wp','writ pet.'],
  'civil rule':['civil rule (fm)'],
  'criminal rule':['crl. rule','cr. rule'],
  'first appeal':['f.a.','fa','first app.'],
  'first miscellaneous appeal':['f.m.a.','fma','first misc. appeal','first appeal miscellaneous'],
  'second appeal':['s.a.','sa','second app.'],
  'criminal misc':['crl. misc','crl misc','cr. misc','criminal miscellaneous','criminal misc case'],
  'civil misc case':['civil misc. case','civil miscellaneous case'],
  'death reference':['d.r.','death ref.'],
  'jail appeal':['jail app.'],
  'government appeal':['govt. appeal','govt appeal'],
  'company matter':['company matters'],
  'admiralty suit':['admiralty'],
  'arbitration case':['arbitration'],
  'income tax reference':['tax reference','i.t.r.'],
  'vat reference':['vat ref.'],
  'customs reference':['customs ref.'],
  'civil review':['review petition (civil)','civil review petition'],
  'criminal review':['review petition (criminal)','criminal review petition'],
  'transfer case':['transfer petition'],
  'reference':['ref.'],
};
const ALIAS_TO_CANONICAL=new Map<string,string>();
for(const [canonical,aliases] of Object.entries(CASE_TYPE_ALIASES)){
  ALIAS_TO_CANONICAL.set(normalizeTypeKey(canonical),canonical);
  for(const a of aliases) ALIAS_TO_CANONICAL.set(normalizeTypeKey(a),canonical);
}
function normalizeTypeKey(raw:string):string{
  return raw.toLowerCase().replace(/[^a-z]+/g,' ').trim().replace(/\s+/g,' ');
}
export function normalizeCaseType(raw:string):string{
  const key=normalizeTypeKey(raw);
  return ALIAS_TO_CANONICAL.get(key)??key;
}

function expandYear(y:number):number{
  if(y>=1000) return y;
  return y<=49?2000+y:1900+y;
}

// Parse a leading case reference: "Civil Petition 3839/2018",
// "Civil Rule 27(FM)/2024", "C.P.3513/22", "Writ Petition No. 14427 of 2026".
export function parseCaseRef(text:string):CaseRef|null{
  const m=/^\s*([A-Za-z][A-Za-z. ]*?)\s+(?:No\.?\s*)?(\d+)\s*(?:\(([^)]+)\))?\s*(?:\/|of)\s*(\d{2,4})\b/.exec(text)
        ??/^\s*([A-Za-z][A-Za-z.]*\.)\s*(\d+)\s*(?:\(([^)]+)\))?\s*\/\s*(\d{2,4})\b/.exec(text);
  if(!m) return null;
  const caseTypeRaw=m[1].trim();
  // Reject sentence-like prefixes ("In re Tangail Tender No. : 107964").
  if(/^(in re|no number|tender)\b/i.test(caseTypeRaw)) return null;
  return {
    caseType:normalizeCaseType(caseTypeRaw),
    caseTypeRaw,
    caseNo:Number(m[2]),
    caseYear:expandYear(Number(m[4])),
    qualifier:m[3]?m[3].trim().toLowerCase():null,
  };
}

// Expand a connected-case number list: "15-21,23,30" -> [15..21,23,30];
// short range ends inherit the start's prefix: "2737-38" -> [2737,2738].
export function expandNumberList(list:string):number[]{
  const out:number[]=[];
  for(const part of list.split(',')){
    const p=part.trim(); if(!p) continue;
    const range=/^(\d+)\s*-\s*(\d+)$/.exec(p);
    if(range){
      const start=Number(range[1]);
      let end=Number(range[2]);
      if(range[2].length<range[1].length){
        end=Number(range[1].slice(0,range[1].length-range[2].length)+range[2]);
        if(end<start) end+=10**range[2].length;
      }
      if(end-start>50) continue; // implausible range: data error, skip
      for(let n=start;n<=end;n++) out.push(n);
    }else if(/^\d+$/.test(p)) out.push(Number(p));
  }
  return [...new Set(out)];
}

// Connected refs trail the primary ref, usually after "With":
// "Civil Petition 2736/2026 With C.P.2737-38/26 Appl. for dismissing".
export function parseConnectedRefs(caseCell:string,primary:CaseRef|null):CaseRef[]{
  const refs:CaseRef[]=[];
  const re=/([A-Za-z][A-Za-z. ]*?[A-Za-z.])\s*(\d[\d,\s-]*\d|\d)\s*(?:\(([^)]+)\))?\s*\/\s*(\d{2,4})\b/g;
  let first=true;
  for(const m of caseCell.matchAll(re)){
    if(first){first=false;continue;} // primary ref, already parsed
    const rawType=m[1].replace(/^(?:with|and)\s+/i,'').trim();
    const canonical=normalizeCaseType(rawType);
    if(!CASE_TYPE_ALIASES[canonical]&&!/petition|appeal|revision|rule|misc/i.test(rawType)) continue;
    for(const n of expandNumberList(m[2])){
      refs.push({caseType:canonical,caseTypeRaw:rawType,caseNo:n,
        caseYear:expandYear(Number(m[4])),
        qualifier:m[3]?m[3].trim().toLowerCase():null});
    }
  }
  // Drop a connected ref identical to the primary (self-reference noise).
  return refs.filter(r=>!primary||!(r.caseType===primary.caseType
    &&r.caseNo===primary.caseNo&&r.caseYear===primary.caseYear));
}

const ENTITIES:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
export function htmlToText(html:string):string{
  return html
    .replace(/<script[\s\S]*?<\/script>/gi,' ')
    .replace(/<style[\s\S]*?<\/style>/gi,' ')
    .replace(/<br\s*\/?>/gi,' ')
    .replace(/<[^>]+>/g,' ')
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
    .replace(/&([a-z]+);/gi,(whole,name)=>ENTITIES[name.toLowerCase()]??whole)
    .replace(/\s+/g,' ')
    .trim();
}

export function entryHash(e:Omit<CauseListEntry,'entryHash'>):string{
  return createHash('sha256').update([
    e.division,e.courtId,e.listDate,e.serialNo??'',e.caseCellRaw,e.partiesRaw??'',
  ].join('|')).digest('hex');
}

export interface BenchHeading{courtLabel:string|null;benchComposition:string|null}
// Capture the courtroom label + bench composition printed at the top of the
// official page (outside/above the entry table on HCD pages, heading rows on
// AD pages). This is the authoritative label for that date — benchConfig
// placeholders are only a pre-fetch fallback. Verified live 2026-12-15 lists:
// AD 1=COURT NO. 1, 4=COURT NO. 2, 89=JUDGE-IN-CHAMBER, 126=JUDGE-IN-CHAMBER 2;
// HCD e.g. 16=Annex Building Court No. 5, 30=Main Building Court No. 20.
export function extractBenchHeading(html:string):BenchHeading{
  const lines=html.replace(/<script[\s\S]*?<\/script>/gi,' ')
    .replace(/<style[\s\S]*?<\/style>/gi,' ')
    .replace(/<br\s*\/?>/gi,'\n').replace(/<\/(tr|p|div|h\d|li|td|th)>/gi,'\n')
    .replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&')
    .replace(/[ \t]+/g,' ').split('\n').map(x=>x.trim()).filter(Boolean);
  const head=lines.slice(0,60);
  const court=head.find(l=>/^(?:[A-Za-z ]*Building\s+)?Court No\.?\s*\d+(?:\s*\([^)]*\))?$/i.test(l))
    ??head.find(l=>/^JUDGE-IN-CHAMBER(?:\s+\d+)?$/i.test(l))
    ??head.find(l=>/court no\.?\s*\d+/i.test(l)&&l.length<100)
    ??null;
  const bench=lines.find(l=>/bench\s*:/i.test(l)&&l.length<300)??null;
  return {courtLabel:court?court.replace(/\s+/g,' ').trim():null,
    benchComposition:bench?bench.replace(/\s+/g,' ').trim():null};
}
// Resolve the display label for a fetched bench: page heading wins, then the
// first entry's stored labels, then the config placeholder.
export function resolveBenchLabel(bench:{label:string},
  heading:BenchHeading|null|undefined,entries:CauseListEntry[]):string{
  return heading?.courtLabel
    ??entries.find(e=>e.courtLabel)?.courtLabel
    ??bench.label;
}

// Parse one bench list page. Both divisions render a table whose data rows
// are [serial, case, parties, (advocate), result]; bench/heading rows are
// single-cell rows interleaved in the same table. Verified against live
// AD court 1 and HCD court 16 pages for 2026-12-14 (see CAUSE_LIST.md).
export function parseCauseListHtml(html:string,opts:{
  division:Division;courtId:number;listDate:string;sourceUrl:string;
}):CauseListEntry[]{
  const entries:CauseListEntry[]=[];
  const pageHeading=extractBenchHeading(html);
  let courtLabel:string|null=pageHeading.courtLabel,benchLabel:string|null=pageHeading.benchComposition,heading:string|null=null;
  for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cells=[...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map(c=>htmlToText(c[1]));
    const nonEmpty=cells.filter(Boolean);
    if(nonEmpty.length===0) continue;
    const isDataRow=cells.length>=3&&/^\d+$/.test(cells[0])&&cells[1].length>0;
    if(!isDataRow){
      const text=nonEmpty.join(' ');
      if(/bench\s*:/i.test(text)) benchLabel=text;
      else if(/court no\.?/i.test(text)&&text.length<80&&!courtLabel) courtLabel=text;
      else if(nonEmpty.length===1&&text.length>=3&&text.length<160
        &&!/cause list for|supreme court of bangladesh|sl\.?\s*nos?|case nos?|name of the parties/i.test(text)){
        heading=text;
      }
      continue;
    }
    const caseCellRaw=cells[1];
    const caseRef=parseCaseRef(caseCellRaw);
    const base:Omit<CauseListEntry,'entryHash'>={
      division:opts.division,courtId:opts.courtId,listDate:opts.listDate,
      courtLabel,benchLabel,heading,
      serialNo:Number(cells[0]),
      caseRef,
      connectedRefs:parseConnectedRefs(caseCellRaw,caseRef),
      caseCellRaw,
      partiesRaw:cells[2]||null,
      advocateRaw:opts.division==='appellate'?(cells[3]||null):null,
      resultRaw:(opts.division==='appellate'?cells[4]:cells[3])||null,
      sourceUrl:opts.sourceUrl,
    };
    entries.push({...base,entryHash:entryHash(base)});
  }
  return entries;
}

export async function fetchCauseListPage(division:Division,courtId:number,isoDate:string,
  opts:{fetchImpl?:typeof fetch;userAgent?:string;timeoutMs?:number}={}):Promise<{url:string;html:string;sha256:string}>{
  const url=causeListUrl(division,courtId,isoDate);
  const doFetch=opts.fetchImpl??fetch;
  const res=await doFetch(url,{
    headers:{'user-agent':opts.userAgent??USER_AGENT,accept:'text/html'},
    signal:AbortSignal.timeout(opts.timeoutMs??30000),
  });
  if(!res.ok) throw new Error(`Cause list fetch failed: HTTP ${res.status} for ${url}`);
  const html=await res.text();
  return {url,html,sha256:createHash('sha256').update(html).digest('hex')};
}

export async function fetchAndParse(division:Division,courtId:number,isoDate:string,
  opts:{fetchImpl?:typeof fetch;userAgent?:string;timeoutMs?:number}={}):Promise<{url:string;sha256:string;entries:CauseListEntry[];heading:BenchHeading}>{
  const {url,html,sha256}=await fetchCauseListPage(division,courtId,isoDate,opts);
  return {url,sha256,heading:extractBenchHeading(html),entries:parseCauseListHtml(html,{division,courtId,listDate:isoDate,sourceUrl:url})};
}

// Build a matcher identity from a legal_cases row (032_legal.sql).
// case_no is free text there, so a qualifier may be embedded: "27(FM)".
export function identityFromLegalCase(row:{
  id:string;court_system:string;case_type:string;case_no:string;case_year:number;
  party_a?:string|null;party_b?:string|null;
}):UserCaseIdentity|null{
  if(row.court_system!=='appellate'&&row.court_system!=='high_court') return null;
  const m=/^(\d+)\s*(?:\(([^)]+)\))?$/.exec(row.case_no.trim());
  if(!m) return null;
  return {
    caseId:row.id,division:row.court_system,
    caseType:normalizeCaseType(row.case_type),
    caseNo:Number(m[1]),caseYear:row.case_year,
    qualifier:m[2]?m[2].trim().toLowerCase():null,
    partyA:row.party_a??null,partyB:row.party_b??null,
  };
}

const PARTY_STOP=new Set(['vs','versus','and','ors','other','others','anr','the','mr','mrs','ms','md','mohammad','mohammed','govt','government']);
export function partyTokens(name:string):Set<string>{
  return new Set(name.toLowerCase().replace(/[^a-z ]+/g,' ').split(/\s+/)
    .filter(t=>t.length>2&&!PARTY_STOP.has(t)));
}
export function partySimilarity(a:string,b:string):number{
  const ta=partyTokens(a),tb=partyTokens(b);
  if(ta.size===0||tb.size===0) return 0;
  let hit=0; for(const t of ta) if(tb.has(t)) hit++;
  return hit/Math.max(ta.size,tb.size);
}

function sameRef(a:CaseRef,u:UserCaseIdentity):boolean{
  return a.caseType===u.caseType&&a.caseNo===u.caseNo
    &&a.caseYear===u.caseYear&&a.qualifier===u.qualifier;
}

// Match parsed entries against one tenant's running Supreme Court cases.
// Exact and connected-exact are alertable; everything else is a fuzzy
// Confirm-queue candidate and must never auto-alert.
export function matchEntries(entries:CauseListEntry[],cases:UserCaseIdentity[]):MatchCandidate[]{
  const out:MatchCandidate[]=[];
  for(const entry of entries){
    for(const u of cases){
      if(entry.division!==u.division) continue;
      if(entry.caseRef&&sameRef(entry.caseRef,u)){
        out.push({entry,caseId:u.caseId,tier:'exact',score:1,
          reason:`Exact ${u.caseType} ${u.caseNo}/${u.caseYear}`});
        continue;
      }
      if(entry.connectedRefs.some(r=>sameRef(r,u))){
        out.push({entry,caseId:u.caseId,tier:'connected',score:1,
          reason:`Listed with connected case ${u.caseType} ${u.caseNo}/${u.caseYear}`});
        continue;
      }
      const partyScore=Math.max(
        u.partyA&&entry.partiesRaw?partySimilarity(u.partyA,entry.partiesRaw):0,
        u.partyB&&entry.partiesRaw?partySimilarity(u.partyB,entry.partiesRaw):0);
      if(entry.caseRef&&entry.caseRef.caseNo===u.caseNo&&entry.caseRef.caseYear===u.caseYear){
        const why=entry.caseRef.caseType!==u.caseType
          ?`Number/year match, type differs (${entry.caseRef.caseType} vs ${u.caseType})`
          :`Number/year/type match, qualifier differs (${entry.caseRef.qualifier??'none'} vs ${u.qualifier??'none'})`;
        out.push({entry,caseId:u.caseId,tier:'fuzzy',score:0.7+0.3*partyScore,reason:why});
      }else if(!entry.caseRef&&partyScore>=0.6){
        out.push({entry,caseId:u.caseId,tier:'fuzzy',score:partyScore,
          reason:'No-number matter, party-name similarity only'});
      }else if(entry.caseRef&&entry.caseRef.caseNo===u.caseNo&&partyScore>=0.6){
        out.push({entry,caseId:u.caseId,tier:'fuzzy',score:0.5+0.5*partyScore,
          reason:'Number and party-name match, year differs'});
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Bench enumeration. AD ids are known (1,4,89,126). HCD court_id is per bench
// (~50-65 sitting benches); there is no official index page we can rely on, so
// discovery is a configurable id list scanned each run — benches that are not
// sitting return an empty/error page and are recorded as such in fetch runs.
// Config labels are pre-fetch placeholders only: extractBenchHeading reads
// the courtroom label + bench composition printed on each fetched page,
// resolveBenchLabel prefers it, entries store it (court_label/bench_label),
// and the ingest summary returns bench_labels per court_id. Dated observed
// mapping snapshot: backend/data/bench-map.json.
// Override via env: MINDCRM_AD_COURT_IDS="1,4,89,126"
//                   MINDCRM_HCD_COURT_IDS="1-70" or "1,2,5,16,20-40"
export interface BenchConfig{division:Division;courtId:number;label:string}
export const HCD_DISCOVERY_RANGE='1-70';
export function parseCourtIds(spec:string|undefined,fallback:number[]):number[]{
  if(!spec||!spec.trim())return [...fallback];
  const out=new Set<number>();
  for(const part of spec.split(',')){
    const p=part.trim();if(!p)continue;
    const range=/^(\d+)\s*-\s*(\d+)$/.exec(p);
    if(range){
      const a=Number(range[1]),b=Number(range[2]);
      if(a<1||b<a||b-a>500)throw new Error(`Invalid court_id range: ${p}`);
      for(let n=a;n<=b;n++)out.add(n);
    }else if(/^\d+$/.test(p)&&Number(p)>0)out.add(Number(p));
    else throw new Error(`Invalid court_id list entry: ${p}`);
  }
  if(out.size===0)throw new Error('court_id list is empty');
  return [...out].sort((a,b)=>a-b);
}
export function benchConfig(env:Record<string,string|undefined>=process.env):BenchConfig[]{
  const ad=parseCourtIds(env.MINDCRM_AD_COURT_IDS,[...AD_COURT_IDS]);
  const hcd=parseCourtIds(env.MINDCRM_HCD_COURT_IDS,parseCourtIds(HCD_DISCOVERY_RANGE,[]));
  return [
    ...ad.map(courtId=>({division:'appellate' as Division,courtId,
      label:`Appellate Division court_id ${courtId} (label TBC)`})),
    ...hcd.map(courtId=>({division:'high_court' as Division,courtId,
      label:`High Court Division court_id ${courtId} (label TBC)`})),
  ];
}

// ---------------------------------------------------------------------------
// Ingest: fetch benches (outside any DB transaction — polite delays would
// trip idle-in-transaction timeouts), then store + match in short
// transactions. Entries/fetch runs are global; matches/diary are per tenant.
export interface BenchFetchResult{
  bench:BenchConfig;url:string;sha256:string|null;
  entries:CauseListEntry[];error:string|null;
  observedLabel?:string|null;      // courtroom label printed on fetched page
  benchComposition?:string|null;   // 'A) Bench : Justice ...' from page
}
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
export async function fetchBenches(isoDate:string,benches:BenchConfig[],
  opts:{delayMs?:number;fetchImpl?:typeof fetch;userAgent?:string}={}):Promise<BenchFetchResult[]>{
  const delayMs=opts.delayMs??1000;const results:BenchFetchResult[]=[];
  for(const [i,bench] of benches.entries()){
    if(i>0&&delayMs>0)await sleep(delayMs);
    const url=causeListUrl(bench.division,bench.courtId,isoDate);
    try{
      const r=await fetchAndParse(bench.division,bench.courtId,isoDate,opts);
      results.push({bench,url,sha256:r.sha256,entries:r.entries,error:null,
        observedLabel:resolveBenchLabel(bench,r.heading,r.entries),
        benchComposition:r.heading.benchComposition});
    }catch(e){
      results.push({bench,url,sha256:null,entries:[],
        error:String((e as Error)?.message??e).slice(0,500)});
    }
  }
  return results;
}

type Db={query:(sql:string,params?:unknown[])=>Promise<any>};
export interface IngestStats{
  date:string;benches:number;succeeded:number;unchanged:number;failed:number;
  entries_seen:number;entries_upserted:number;
  matches_new:number;auto_matched:number;pending_confirm:number;diary_created:number;
  bench_labels:{division:Division;court_id:number;label:string;
    bench_composition:string|null;entries:number}[];
}
async function storeBenchResults(db:Db,isoDate:string,results:BenchFetchResult[]){
  let succeeded=0,unchanged=0,failed=0,seen=0,upserted=0;
  for(const r of results){
    const run=(await db.query(`INSERT INTO mindcrm.cause_list_fetch_runs
      (division,court_id,list_date,source_url,status,raw_sha256,entry_count,error,finished_at)
      VALUES($1,$2,$3,$4,'running',$5,$6,$7,NULL) RETURNING id`,
      [r.bench.division,r.bench.courtId,isoDate,r.url,r.sha256,r.entries.length,r.error])).rows[0];
    if(r.error){
      failed++;
      await db.query(`UPDATE mindcrm.cause_list_fetch_runs
        SET status='failed',finished_at=now() WHERE id=$1`,[run.id]);
      continue;
    }
    seen+=r.entries.length;
    const prev=(await db.query(`SELECT raw_sha256 FROM mindcrm.cause_list_fetch_runs
      WHERE division=$1 AND court_id=$2 AND list_date=$3 AND id<>$4
        AND status IN ('succeeded','unchanged') AND raw_sha256 IS NOT NULL
      ORDER BY started_at DESC LIMIT 1`,
      [r.bench.division,r.bench.courtId,isoDate,run.id])).rows[0];
    let status='succeeded';
    if(prev&&prev.raw_sha256===r.sha256&&r.entries.length>0){
      // Unchanged page: entries already stored; only bump last_seen_at.
      const hashes=r.entries.map(e=>e.entryHash);
      const found=(await db.query(`UPDATE mindcrm.cause_list_entries
        SET last_seen_at=now() WHERE entry_hash=ANY($1::text[]) RETURNING id`,[hashes])).rowCount;
      if(found===r.entries.length){status='unchanged';unchanged++;}
    }
    if(status==='succeeded'){
      succeeded++;
      for(const e of r.entries){
        await db.query(`INSERT INTO mindcrm.cause_list_entries
          (division,court_id,list_date,court_label,bench_label,heading,serial_no,
           case_type_raw,case_type_canonical,case_no,case_year,qualifier,connected_refs,
           case_cell_raw,parties_raw,advocate_raw,result_raw,source_url,entry_hash)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16,$17,$18,$19)
          ON CONFLICT(entry_hash) DO UPDATE SET
            court_label=EXCLUDED.court_label,bench_label=EXCLUDED.bench_label,
            heading=EXCLUDED.heading,connected_refs=EXCLUDED.connected_refs,
            advocate_raw=EXCLUDED.advocate_raw,result_raw=EXCLUDED.result_raw,
            last_seen_at=now(),updated_at=now()`,
          [e.division,e.courtId,e.listDate,e.courtLabel,e.benchLabel,e.heading,e.serialNo,
           e.caseRef?.caseTypeRaw??null,e.caseRef?.caseType??null,e.caseRef?.caseNo??null,
           e.caseRef?.caseYear??null,e.caseRef?.qualifier??null,JSON.stringify(e.connectedRefs),
           e.caseCellRaw,e.partiesRaw,e.advocateRaw,e.resultRaw,e.sourceUrl,e.entryHash]);
        upserted++;
      }
    }
    await db.query(`UPDATE mindcrm.cause_list_fetch_runs
      SET status=$2,finished_at=now() WHERE id=$1`,[run.id,status]);
  }
  return {succeeded,unchanged,failed,seen,upserted};
}

async function loadEntries(db:Db,isoDate:string):Promise<(CauseListEntry&{id:string})[]>{
  const rows=(await db.query(`SELECT * FROM mindcrm.cause_list_entries
    WHERE list_date=$1 ORDER BY division,court_id,serial_no NULLS LAST`,[isoDate])).rows;
  return rows.map((x:any)=>({
    id:x.id,division:x.division,courtId:x.court_id,
    listDate:typeof x.list_date==='string'?x.list_date:x.list_date.toISOString().slice(0,10),
    courtLabel:x.court_label,benchLabel:x.bench_label,heading:x.heading,serialNo:x.serial_no,
    caseRef:x.case_no==null?null:{caseType:x.case_type_canonical,caseTypeRaw:x.case_type_raw??'',
      caseNo:x.case_no,caseYear:x.case_year,qualifier:x.qualifier},
    connectedRefs:Array.isArray(x.connected_refs)?x.connected_refs:[],
    caseCellRaw:x.case_cell_raw,partiesRaw:x.parties_raw,advocateRaw:x.advocate_raw,
    resultRaw:x.result_raw,sourceUrl:x.source_url,entryHash:x.entry_hash}));
}

// Create (once) the 'listed' diary entry for an auto-matched/confirmed match
// and move the case next_date forward to the list date (never backward).
async function ensureDiary(db:Db,tenant:string,match:any,entry:any):Promise<boolean>{
  if(match.diary_entry_id)return false;
  const diary=(await db.query(`INSERT INTO mindcrm.legal_diary_entries
    (tenant_id,case_id,entry_date,source,purpose,court_name,notes)
    VALUES($1,$2,$3,'listed',$4,$5,$6) RETURNING id`,
    [tenant,match.case_id,entry.list_date??entry.listDate,entry.heading??null,
     entry.court_label??entry.courtLabel??entry.bench_label??entry.benchLabel??null,
     `Cause list serial ${entry.serial_no??entry.serialNo??'—'} (${match.tier} match)`])).rows[0];
  await db.query(`UPDATE mindcrm.cause_list_matches
    SET diary_entry_id=$3,version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2`,[tenant,match.id,diary.id]);
  await db.query(`UPDATE mindcrm.legal_cases
    SET next_date=$3,next_purpose=coalesce($4,next_purpose),
        court_name=coalesce(nullif(court_name,''),$5),
        version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 AND status='running'
      AND (next_date IS NULL OR next_date<=$3)`,
    [tenant,match.case_id,entry.list_date??entry.listDate,entry.heading??null,
     entry.court_label??entry.courtLabel??null]);
  return true;
}

async function matchTenant(db:Db,tenant:string,isoDate:string){
  const entries=await loadEntries(db,isoDate);
  const byHash=new Map(entries.map(e=>[e.entryHash,e]));
  const caseRows=(await db.query(`SELECT id,court_system,case_type,case_no,case_year,party_a,party_b
    FROM mindcrm.legal_cases
    WHERE tenant_id=$1 AND status='running' AND court_system IN ('appellate','high_court')`,
    [tenant])).rows;
  const identities=caseRows.map(identityFromLegalCase).filter(Boolean) as UserCaseIdentity[];
  const candidates=matchEntries(entries,identities);
  let matchesNew=0,auto=0,pending=0,diaryCreated=0;
  for(const cand of candidates){
    const entry=byHash.get(cand.entry.entryHash);if(!entry)continue;
    const status=cand.tier==='fuzzy'?'pending':'auto_matched';
    const inserted=(await db.query(`INSERT INTO mindcrm.cause_list_matches
      (tenant_id,entry_id,case_id,tier,status,reason,score)
      VALUES($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT(tenant_id,entry_id,case_id) DO NOTHING RETURNING *`,
      [tenant,entry.id,cand.caseId,cand.tier,status,cand.reason,cand.score])).rows[0];
    let match=inserted;
    if(inserted){matchesNew++;if(status==='pending')pending++;else auto++;}
    else{
      // Already known: never resurrect a rejected/confirmed decision, but do
      // backfill the diary for an auto-match that somehow lacks one.
      match=(await db.query(`SELECT * FROM mindcrm.cause_list_matches
        WHERE tenant_id=$1 AND entry_id=$2 AND case_id=$3`,
        [tenant,entry.id,cand.caseId])).rows[0];
      if(!match||match.status==='rejected'||match.status==='pending')continue;
    }
    if(match.status==='auto_matched'||match.status==='confirmed'){
      const entryRow={...entry,list_date:entry.listDate,serial_no:entry.serialNo,
        court_label:entry.courtLabel,bench_label:entry.benchLabel};
      if(await ensureDiary(db,tenant,match,entryRow))diaryCreated++;
    }
  }
  return {matchesNew,auto,pending,diaryCreated};
}

// Store fetched benches and match one tenant. Caller owns the transaction
// (and must have set mindcrm.tenant_id for RLS on matches/diary/cases).
export async function ingestFetched(c:Context,isoDate:string,results:BenchFetchResult[]):Promise<IngestStats>{
  const stored=await storeBenchResults(c.db as Db,isoDate,results);
  const matched=await matchTenant(c.db as Db,c.tenant,isoDate);
  const stats:IngestStats={date:isoDate,benches:results.length,
    succeeded:stored.succeeded,unchanged:stored.unchanged,failed:stored.failed,
    entries_seen:stored.seen,entries_upserted:stored.upserted,
    matches_new:matched.matchesNew,auto_matched:matched.auto,
    pending_confirm:matched.pending,diary_created:matched.diaryCreated,
    bench_labels:results.filter(r=>!r.error).map(r=>({division:r.bench.division,
      court_id:r.bench.courtId,
      label:r.observedLabel??resolveBenchLabel(r.bench,null,r.entries),
      bench_composition:r.benchComposition
        ??r.entries.find(e=>e.benchLabel)?.benchLabel??null,
      entries:r.entries.length}))};
  await audit(c,'legal.cause_list.ingest','cause_list_fetch_runs',c.tenant,stats);
  return stats;
}

// ---------------------------------------------------------------------------
// API handlers (legal:read / legal:write; run is Admin-only).
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(x=>!Number.isNaN(Date.parse(x+'T00:00:00Z')),'Valid date required');
export const CAUSE_LIST_DISCLAIMER='Cause-list information is taken from lists published on the official Supreme Court of Bangladesh website (supremecourt.gov.bd). MindCRM is not affiliated with the Supreme Court or the Judiciary. Lists can change and may contain errors — always confirm against the official publication and the order sheet before acting.';
const matchSelect=`SELECT m.id,m.tier,m.status,m.reason,m.score,m.diary_entry_id,m.alerted_at,
    m.decided_by,m.decided_at,m.created_at,
    e.id entry_id,e.division,e.court_id,e.list_date,e.court_label,e.bench_label,e.heading,
    e.serial_no,e.case_type_raw,e.case_type_canonical,e.case_no,e.case_year,e.qualifier,
    e.case_cell_raw,e.parties_raw,e.advocate_raw,e.result_raw,e.source_url,
    lc.id case_id,lc.court_system,lc.case_type,lc.case_no our_case_no,lc.case_year our_case_year,
    lc.party_a,lc.party_b,lc.next_date,lc.next_purpose,p.legal_name client_name
  FROM mindcrm.cause_list_matches m
  JOIN mindcrm.cause_list_entries e ON e.id=m.entry_id
  JOIN mindcrm.legal_cases lc ON lc.tenant_id=m.tenant_id AND lc.id=m.case_id
  LEFT JOIN mindcrm.parties p ON p.tenant_id=lc.tenant_id AND p.id=lc.party_id`;
function paging(query:Record<string,unknown>){
  return {limit:parse(z.coerce.number().int().min(1).max(100),query.limit??50),
          offset:parse(z.coerce.number().int().min(0).max(100000),query.offset??0)};
}
async function tenantDate(c:Context,query:Record<string,unknown>){
  if(query.date!==undefined)return parse(dateStr,query.date);
  const r=await c.db.query("SELECT (now() AT TIME ZONE timezone)::date::text today FROM mindcrm.tenants WHERE id=$1",[c.tenant]);
  return r.rows[0].today as string;
}
export async function confirmQueue(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const r=await c.db.query(matchSelect+`
    WHERE m.tenant_id=$1 AND m.status='pending'
    ORDER BY e.list_date,e.division,e.court_id,e.serial_no NULLS LAST,m.created_at
    LIMIT $2 OFFSET $3`,[c.tenant,limit,offset]);
  const total=(await c.db.query(`SELECT count(*)::int n FROM mindcrm.cause_list_matches
    WHERE tenant_id=$1 AND status='pending'`,[c.tenant])).rows[0].n;
  return {total,matches:r.rows,disclaimer:CAUSE_LIST_DISCLAIMER};
}
export async function decideConfirm(c:Context,id:string,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({decision:z.enum(['confirm','reject'])}).strict(),body??{});
  const match=(await c.db.query(`SELECT * FROM mindcrm.cause_list_matches
    WHERE tenant_id=$1 AND id=$2 FOR UPDATE`,[c.tenant,id])).rows[0];
  if(!match)throw new NotFoundException('Cause-list match not found');
  if(match.status!=='pending')throw new ConflictException('Match is already '+match.status);
  const status=v.decision==='confirm'?'confirmed':'rejected';
  const updated=(await c.db.query(`UPDATE mindcrm.cause_list_matches
    SET status=$3,decided_by=$4,decided_at=now(),version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 RETURNING *`,[c.tenant,id,status,c.actor])).rows[0];
  let diaryCreated=false;
  if(status==='confirmed'){
    const entry=(await c.db.query('SELECT * FROM mindcrm.cause_list_entries WHERE id=$1',
      [match.entry_id])).rows[0];
    diaryCreated=await ensureDiary(c.db as Db,c.tenant,updated,entry);
  }
  await audit(c,'legal.cause_list.'+v.decision,'cause_list_matches',id,
    {case_id:match.case_id,entry_id:match.entry_id,diary_created:diaryCreated});
  const row=(await c.db.query(matchSelect+' WHERE m.tenant_id=$1 AND m.id=$2',
    [c.tenant,id])).rows[0];
  return {...row,diary_created:diaryCreated,disclaimer:CAUSE_LIST_DISCLAIMER};
}
export async function listedToday(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');
  const date=await tenantDate(c,query);
  const r=await c.db.query(matchSelect+`
    WHERE m.tenant_id=$1 AND e.list_date=$2::date
      AND m.status IN ('auto_matched','confirmed')
    ORDER BY e.division,e.court_id,e.serial_no NULLS LAST`,[c.tenant,date]);
  const pending=(await c.db.query(`SELECT count(*)::int n FROM mindcrm.cause_list_matches m
    JOIN mindcrm.cause_list_entries e ON e.id=m.entry_id
    WHERE m.tenant_id=$1 AND m.status='pending' AND e.list_date=$2::date`,
    [c.tenant,date])).rows[0].n;
  return {date,total:r.rows.length,pending_confirm:pending,matches:r.rows,
    disclaimer:CAUSE_LIST_DISCLAIMER};
}

const runBody=z.object({
  date:dateStr.optional(),
  division:z.enum(['appellate','high_court']).optional(),
  court_ids:z.array(z.number().int().positive()).max(200).optional(),
  delay_ms:z.number().int().min(0).max(5000).optional(),
}).strict();
// Admin-only manual ingest. Deliberately NOT wrapped in db.transaction():
// fetching ~65 benches with polite delays must happen outside a DB
// transaction; only store+match runs inside one.
export async function runRoute(token:string|undefined,tenantInput:string|undefined,body:unknown){
  const user=await auth(token);const tenant=parse(uuid,tenantInput);
  const v=parse(runBody,body??{});
  const db=await pool.connect();
  try{
    await db.query("SELECT set_config('mindcrm.tenant_id',$1,false)",[tenant]);
    const member=(await db.query(`SELECT m.id,m.role_id,r.name role
      FROM mindcrm.members m JOIN mindcrm.identities i ON i.id=m.identity_id
      JOIN mindcrm.roles r ON (r.tenant_id,r.id)=(m.tenant_id,m.role_id)
      JOIN mindcrm.tenants t ON t.id=m.tenant_id
      WHERE m.tenant_id=$1 AND i.subject=$2 AND i.issuer=$3 AND m.active AND t.active`,
      [tenant,user.subject,user.issuer])).rows[0];
    if(!member)throw new ForbiddenException('No active workspace membership');
    if(member.role!=='Admin')throw new ForbiddenException('Cause-list ingest requires Admin');
    const date=v.date??(await db.query(
      "SELECT ((now() AT TIME ZONE timezone)::date+1)::text d FROM mindcrm.tenants WHERE id=$1",
      [tenant])).rows[0].d;
    let benches=benchConfig();
    if(v.division)benches=benches.filter(b=>b.division===v.division);
    if(v.court_ids)benches=benches.filter(b=>v.court_ids!.includes(b.courtId));
    if(benches.length===0)throw new ForbiddenException('No benches match the requested division/court_ids');
    const results=await fetchBenches(date,benches,{delayMs:v.delay_ms??1000});
    const c:Context={db,tenant,actor:member.id,role:member.role,roleId:member.role_id};
    await db.query('BEGIN');
    await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='60s'");
    await db.query("SELECT set_config('mindcrm.tenant_id',$1,true)",[tenant]);
    try{
      const stats=await ingestFetched(c,date,results);
      await db.query('COMMIT');
      return {...stats,disclaimer:CAUSE_LIST_DISCLAIMER};
    }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}
  }finally{db.release();}
}

// ---------------------------------------------------------------------------
// Evening job: fetch tomorrow's lists once (global entries), then match every
// active tenant in its own transaction. Cron-friendly; see
// scripts/cause-list-job.cjs. Actor for audit = first active member of the
// tenant (prefer Admin); tenants with no active member are skipped.
export function tomorrowDhaka(now=new Date()):string{
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',
    year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const d=new Date(parts+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);
  return d.toISOString().slice(0,10);
}
export async function runIngestJob(opts:{date?:string;delayMs?:number;
  benches?:BenchConfig[];fetchImpl?:typeof fetch}={}){
  const date=opts.date??tomorrowDhaka();
  const benches=opts.benches??benchConfig();
  const results=await fetchBenches(date,benches,
    {delayMs:opts.delayMs??1000,fetchImpl:opts.fetchImpl});
  const tenants=(await pool.query(
    'SELECT id FROM mindcrm.tenants WHERE active ORDER BY created_at')).rows;
  const perTenant:Record<string,unknown>[]=[];let storedOnce=false;
  for(const t of tenants){
    const db=await pool.connect();
    try{
      await db.query('BEGIN');
      await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='60s'");
      await db.query("SELECT set_config('mindcrm.tenant_id',$1,true)",[t.id]);
      const member=(await db.query(`SELECT m.id,m.role_id,r.name role
        FROM mindcrm.members m JOIN mindcrm.roles r ON (r.tenant_id,r.id)=(m.tenant_id,m.role_id)
        WHERE m.tenant_id=$1 AND m.active
        ORDER BY (r.name='Admin') DESC,m.created_at LIMIT 1`,[t.id])).rows[0];
      if(!member){await db.query('ROLLBACK');perTenant.push({tenant:t.id,skipped:'no active member'});continue;}
      const c:Context={db,tenant:t.id,actor:member.id,role:member.role,roleId:member.role_id};
      // Entries are global: store on the first tenant pass, match-only after.
      const stats=storedOnce
        ? {...await matchOnlyStats(c,date,results)}
        : await ingestFetched(c,date,results);
      storedOnce=true;
      await db.query('COMMIT');
      perTenant.push({tenant:t.id,...stats});
    }catch(e){
      await db.query('ROLLBACK').catch(()=>{});
      perTenant.push({tenant:t.id,error:String((e as Error)?.message??e).slice(0,300)});
    }finally{db.release();}
  }
  if(tenants.length===0){
    // Still record the fetch so tomorrow's lists are in the DB for matching
    // when a tenant exists; entries/fetch runs are global (no tenant RLS).
    const db=await pool.connect();
    try{
      await db.query('BEGIN');
      const stored=await storeBenchResults(db as Db,date,results);
      await db.query('COMMIT');
      perTenant.push({tenant:null,stored_only:true,...stored});
    }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}
    finally{db.release();}
  }
  return {date,benches:benches.length,
    fetch_failed:results.filter(r=>r.error).length,tenants:perTenant};
}
async function matchOnlyStats(c:Context,date:string,results:BenchFetchResult[]):Promise<IngestStats>{
  const matched=await matchTenant(c.db as Db,c.tenant,date);
  const stats:IngestStats={date,benches:results.length,succeeded:0,unchanged:0,
    failed:results.filter(r=>r.error).length,entries_seen:0,entries_upserted:0,
    matches_new:matched.matchesNew,auto_matched:matched.auto,
    pending_confirm:matched.pending,diary_created:matched.diaryCreated,
    bench_labels:results.filter(r=>!r.error).map(r=>({division:r.bench.division,
      court_id:r.bench.courtId,
      label:r.observedLabel??resolveBenchLabel(r.bench,null,r.entries),
      bench_composition:r.benchComposition
        ??r.entries.find(e=>e.benchLabel)?.benchLabel??null,
      entries:r.entries.length}))};
  await audit(c,'legal.cause_list.ingest','cause_list_fetch_runs',c.tenant,stats);
  return stats;
}
