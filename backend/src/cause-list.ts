// Bangladesh Supreme Court cause-list ingest: fetcher + HTML parser + matcher.
// Sources (official, public HTML, no API exists):
//   Appellate Division: /web/cause_list_print_app.php?div_id=1&court_id=N&date1=DD/MM/YYYY&result=1
//   High Court Division: /cl/cause_list.php?court_id=N&date1=DD/MM/YYYY
// See backend/CAUSE_LIST.md for schedule, disclaimer and launch TODOs.
// No external dependencies: global fetch (Node >=22) + regex table parsing.
// This module is intentionally not wired into main.ts routes yet; the evening
// job and Confirm-queue UI consume the exported functions.
import {createHash} from 'node:crypto';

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

// Parse one bench list page. Both divisions render a table whose data rows
// are [serial, case, parties, (advocate), result]; bench/heading rows are
// single-cell rows interleaved in the same table. Verified against live
// AD court 1 and HCD court 16 pages for 2026-12-14 (see CAUSE_LIST.md).
export function parseCauseListHtml(html:string,opts:{
  division:Division;courtId:number;listDate:string;sourceUrl:string;
}):CauseListEntry[]{
  const entries:CauseListEntry[]=[];
  let courtLabel:string|null=null,benchLabel:string|null=null,heading:string|null=null;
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
  opts:{fetchImpl?:typeof fetch;userAgent?:string;timeoutMs?:number}={}):Promise<{url:string;sha256:string;entries:CauseListEntry[]}>{
  const {url,html,sha256}=await fetchCauseListPage(division,courtId,isoDate,opts);
  return {url,sha256,entries:parseCauseListHtml(html,{division,courtId,listDate:isoDate,sourceUrl:url})};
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
