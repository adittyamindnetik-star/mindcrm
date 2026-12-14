import {BadRequestException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,parse,uuid} from './db';
import {CAUSE_LIST_DISCLAIMER} from './cause-list';

// Court diary, client history/file register and report generation for the
// legal/chamber layer (032-034). Read-only: every function needs legal:read,
// and legal:fees gates every fee figure exactly as in legal.ts/chamber.ts
// (fees_aging report requires it outright; other outputs strip fee fields).
// Routes are NOT registered here (main.ts is owned elsewhere); see
// LEGAL_REPORTS.md for the exact route table to add.
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(x=>!Number.isNaN(Date.parse(x+'T00:00:00Z')),'Valid date required');
const courtSystem=z.enum(['appellate','high_court','judge_court','tribunal']);
type Row=Record<string,any>;
async function canFees(c:Context){try{await allow(c,'legal:fees');return true;}catch{return false;}}
function stripFees<T extends Record<string,unknown>>(row:T,fees:boolean):T{
  if(fees)return row;const copy={...row};
  delete copy.fee_agreed;delete copy.fee_received;delete copy.fee_due;return copy;
}
function paging(query:Record<string,unknown>){
  return {limit:parse(z.coerce.number().int().min(1).max(500),query.limit??200),
          offset:parse(z.coerce.number().int().min(0).max(100000),query.offset??0)};
}
async function tenantDates(c:Context){
  const r=await c.db.query(`SELECT (now() AT TIME ZONE timezone)::date::text today,
    ((now() AT TIME ZONE timezone)::date+1)::text tomorrow
    FROM mindcrm.tenants WHERE id=$1`,[c.tenant]);
  return r.rows[0] as {today:string;tomorrow:string};
}
const iso=(d:Date)=>d.toISOString().slice(0,10);
function addDays(date:string,days:number){
  const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return iso(d);
}
// Diary window: day = the date; week = Sunday-Saturday containing it
// (Bangladesh court week sits Sun-Thu); month = calendar month.
export function diaryRange(date:string,view:string){
  const d=new Date(date+'T00:00:00Z');
  if(view==='day')return {from:date,to:date};
  if(view==='week'){const from=addDays(date,-d.getUTCDay());return {from,to:addDays(from,6)};}
  const from=date.slice(0,8)+'01';
  const next=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1));
  return {from,to:addDays(iso(next),-1)};
}
export function agingBucket(days:number){
  if(days<=30)return '0-30';if(days<=60)return '31-60';
  if(days<=90)return '61-90';return '90+';
}

// ------------------------------------------------------------ CSV export
export interface ReportColumn{key:string;label:string}
function csvCell(value:unknown){
  if(value===null||value===undefined)return '';
  let s;
  if(value instanceof Date)s=iso(value);
  else if(Array.isArray(value)){const joined:string=value.map(v=>csvCell(v)).join('; ');s=joined;}
  else if(typeof value==='object')s=JSON.stringify(value);
  else s=String(value);
  if(/^[=+\-@\t\r]/.test(s))s="'"+s; // neutralize spreadsheet formula injection
  return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
}
// Pure: header row from column labels, one line per row, RFC-4180 quoting.
// Columns may be plain keys or {key,label}. Dates already YYYY-MM-DD strings
// in report rows pass through untouched.
export function reportCsv(rows:Row[],columns:unknown[]){
  const cols=(columns as (string|ReportColumn)[]).map(col=>typeof col==='string'?{key:col,label:col}:col);
  const lines=[cols.map(col=>csvCell(col.label)).join(',')];
  for(const row of rows)lines.push(cols.map(col=>csvCell(row[col.key])).join(','));
  return lines.join('\n')+'\n';
}
function moneySum(rows:Row[],key:string){
  return rows.reduce((sum,row)=>sum+(Number(row[key])||0),0).toFixed(2);
}

// ------------------------------------------------------------- court diary
// Diary entries in range, plus running cases whose next_date falls in range
// with no diary row that day (source='next_date'), so the printed diary is
// complete even before cause-list/manual entries exist for every date.
async function diaryEntries(c:Context,from:string,to:string,
    filters:{court_system?:string;handler_id?:string;client_id?:string}){
  const params:unknown[]=[c.tenant,from,to];const extra:string[]=[];
  if(filters.court_system){params.push(filters.court_system);extra.push('b.court_system=$'+params.length);}
  if(filters.handler_id){params.push(filters.handler_id);
    extra.push('COALESCE(b.handler_id,mt.responsible_id)=$'+params.length);}
  if(filters.client_id){params.push(filters.client_id);
    extra.push('COALESCE(b.client_id,mt.party_id)=$'+params.length);}
  const where=extra.length?' AND '+extra.join(' AND '):'';
  const r=await c.db.query(`
    SELECT * FROM (
      SELECT d.id diary_id,d.entry_date::text entry_date,d.entry_time::text entry_time,
        d.source,COALESCE(d.purpose,b.next_purpose) purpose,d.completed,
        COALESCE(d.court_name,b.court_name) court_name,b.court_system,b.district,
        b.case_id,b.case_type,b.case_no,b.case_year,b.party_a,b.party_b,
        CASE WHEN b.case_id IS NOT NULL THEN b.case_type||' '||b.case_no||'/'||b.case_year END case_ref,
        d.matter_id,mt.title matter_title,mt.status matter_status,
        COALESCE(b.client_id,mt.party_id) client_id,
        COALESCE(b.client_name,cp.legal_name) client_name,
        COALESCE(b.handler_id,mt.responsible_id) handler_id,
        COALESCE(b.handler_name,hm.display_name) handler_name,
        b.file_no,b.file_place,b.file_status,b.next_action,b.next_action_due,
        b.docs_missing,b.next_order_expiry,b.status case_status
      FROM mindcrm.legal_diary_entries d
      LEFT JOIN mindcrm.legal_case_board b ON b.tenant_id=d.tenant_id AND b.case_id=d.case_id
      LEFT JOIN mindcrm.legal_matters mt ON mt.tenant_id=d.tenant_id AND mt.id=d.matter_id
      LEFT JOIN mindcrm.parties cp ON cp.tenant_id=mt.tenant_id AND cp.id=mt.party_id
      LEFT JOIN mindcrm.members hm ON hm.tenant_id=mt.tenant_id AND hm.id=mt.responsible_id
      WHERE d.tenant_id=$1 AND d.entry_date BETWEEN $2::date AND $3::date${where}
      UNION ALL
      SELECT NULL,b.next_date::text,NULL,'next_date',b.next_purpose,false,
        b.court_name,b.court_system,b.district,
        b.case_id,b.case_type,b.case_no,b.case_year,b.party_a,b.party_b,
        b.case_type||' '||b.case_no||'/'||b.case_year,
        NULL,NULL,NULL,b.client_id,b.client_name,b.handler_id,b.handler_name,
        b.file_no,b.file_place,b.file_status,b.next_action,b.next_action_due,
        b.docs_missing,b.next_order_expiry,b.status
      FROM mindcrm.legal_case_board b
      LEFT JOIN mindcrm.legal_matters mt ON false
      WHERE b.tenant_id=$1 AND b.status='running'
        AND b.next_date BETWEEN $2::date AND $3::date
        AND NOT EXISTS(SELECT 1 FROM mindcrm.legal_diary_entries d
          WHERE d.tenant_id=b.tenant_id AND d.case_id=b.case_id AND d.entry_date=b.next_date)${where}
    ) x
    ORDER BY entry_date,
      CASE court_system WHEN 'appellate' THEN 0 WHEN 'high_court' THEN 1
        WHEN 'judge_court' THEN 2 WHEN 'tribunal' THEN 3 ELSE 4 END,
      court_name NULLS LAST,entry_time NULLS LAST,case_ref NULLS LAST`,params);
  return r.rows as Row[];
}
const diaryQuery=z.object({date:dateStr.optional(),
  view:z.enum(['day','week','month']).optional(),
  court_system:courtSystem.optional(),handler_id:uuid.optional(),
  client_id:uuid.optional()}).strict();
export async function courtDiary(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');
  const v=parse(diaryQuery,query??{});
  const {today}=await tenantDates(c);
  const date=v.date||today,view=v.view||'day';
  const {from,to}=diaryRange(date,view);
  const entries=await diaryEntries(c,from,to,v);
  // Group court_system -> bench/court -> entries, preserving diary order.
  const groups:Row[]=[];
  for(const entry of entries){
    const system=entry.court_system||'matter';
    let group=groups.find(g=>g.court_system===system);
    if(!group){group={court_system:system,total:0,courts:[]};groups.push(group);}
    const bench=entry.court_name||'Court / bench not set';
    let court=group.courts.find((x:Row)=>x.court_name===bench);
    if(!court){court={court_name:bench,district:entry.district||null,total:0,entries:[]};group.courts.push(court);}
    court.entries.push(entry);court.total++;group.total++;
  }
  const bySource:Record<string,number>={};
  for(const entry of entries)bySource[entry.source]=(bySource[entry.source]||0)+1;
  return {date,view,from,to,total:entries.length,by_source:bySource,groups,entries};
}

// ----------------------------------------------------------- client history
export interface ClientHistoryFacts{
  client_name:string;since:string|null;tenure_days:number|null;
  cases_total:number;running:number;disposed:number;matters_open:number;
  hearings_past:number;hearings_upcoming:number;
  next_hearing:string|null;next_hearing_ref:string|null;
  docs_missing:number;fee_due:string|null;currency:string|null;
  last_activity_at:string|Date|null;last_notification_at:string|Date|null;
}
// Deterministic one-paragraph summary from facts only — no invented detail.
export function summarizeClientHistory(f:ClientHistoryFacts){
  const parts=[`${f.client_name} has been a client since ${f.since||'an unrecorded date'}`+
    (f.tenure_days!==null?` (${f.tenure_days} days)`:'')+'.'];
  parts.push(`${f.cases_total} case(s) on record: ${f.running} running, ${f.disposed} disposed`+
    (f.matters_open?`, plus ${f.matters_open} open matter(s) not yet filed.`:' .').replace(' .','.'));
  parts.push(`${f.hearings_past} hearing date(s) recorded to date; ${f.hearings_upcoming} upcoming`+
    (f.next_hearing?`, next on ${f.next_hearing}${f.next_hearing_ref?' ('+f.next_hearing_ref+')':''}.`:' .').replace(' .','.'));
  if(f.docs_missing)parts.push(`${f.docs_missing} required document(s) still missing.`);
  if(f.fee_due!==null&&Number(f.fee_due)>0)
    parts.push(`Fees due: ${f.currency||'BDT'} ${f.fee_due}.`);
  const day=(v:string|Date|null)=>v?String(v instanceof Date?v.toISOString():v).slice(0,10):null;
  if(f.last_notification_at)parts.push(`Last client notification: ${day(f.last_notification_at)}.`);
  if(f.last_activity_at)parts.push(`Last recorded activity: ${day(f.last_activity_at)}.`);
  return parts.join(' ');
}
export async function clientHistory(c:Context,clientId:string){
  await allow(c,'legal:read');const fees=await canFees(c);
  const {today}=await tenantDates(c);
  const client=(await c.db.query(`SELECT p.id client_id,p.legal_name client_name,p.phone,p.email,
      p.is_customer,p.active,p.created_at::date::text client_since,
      pr.client_type,pr.contact_pref,pr.referred_by,pr.address,pr.notes
    FROM mindcrm.parties p
    LEFT JOIN mindcrm.legal_client_profiles pr ON pr.tenant_id=p.tenant_id AND pr.party_id=p.id
    WHERE p.tenant_id=$1 AND p.id=$2`,[c.tenant,clientId])).rows[0];
  if(!client)throw new NotFoundException('Client not found');
  const cases=(await c.db.query(`SELECT *,next_date::text next_date_text,
      next_action_due::text next_action_due_text,created_at::date::text created_date
    FROM mindcrm.legal_case_board WHERE tenant_id=$1 AND client_id=$2
    ORDER BY (status='disposed'),next_date NULLS LAST,created_at`,[c.tenant,clientId])).rows as Row[];
  const matters=(await c.db.query(`SELECT mt.*,mt.opened_on::text opened_on_text,
      m.display_name handler_name
    FROM mindcrm.legal_matters mt
    LEFT JOIN mindcrm.members m ON m.tenant_id=mt.tenant_id AND m.id=mt.responsible_id
    WHERE mt.tenant_id=$1 AND mt.party_id=$2 ORDER BY mt.created_at DESC`,
    [c.tenant,clientId])).rows as Row[];
  const hearings=(await c.db.query(`SELECT d.id diary_id,d.entry_date::text entry_date,
      d.entry_time::text entry_time,d.source,d.purpose,d.court_name,d.completed,
      d.case_id,d.matter_id,
      CASE WHEN lc.id IS NOT NULL THEN lc.case_type||' '||lc.case_no||'/'||lc.case_year END case_ref,
      lc.court_system,mt.title matter_title
    FROM mindcrm.legal_diary_entries d
    LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=d.tenant_id AND lc.id=d.case_id
    LEFT JOIN mindcrm.legal_matters mt ON mt.tenant_id=d.tenant_id AND mt.id=d.matter_id
    WHERE d.tenant_id=$1 AND (lc.party_id=$2 OR mt.party_id=$2)
    ORDER BY d.entry_date DESC,d.entry_time DESC NULLS LAST LIMIT 200`,
    [c.tenant,clientId])).rows as Row[];
  const docsMissing=(await c.db.query(`SELECT dc.id,dc.case_id,dc.label,dc.required,dc.notes,
      lc.case_type||' '||lc.case_no||'/'||lc.case_year case_ref,lc.next_date::text next_date
    FROM mindcrm.legal_document_checklist dc
    JOIN mindcrm.legal_cases lc ON lc.tenant_id=dc.tenant_id AND lc.id=dc.case_id
    WHERE dc.tenant_id=$1 AND lc.party_id=$2 AND dc.required AND dc.status='missing'
    ORDER BY lc.next_date NULLS LAST,dc.sort_order`,[c.tenant,clientId])).rows;
  const documents=(await c.db.query(`SELECT id,title,doc_type,case_id,matter_id,
      link_url,paper_location,is_private,doc_date::text doc_date,created_at
    FROM mindcrm.legal_documents
    WHERE tenant_id=$1 AND (party_id=$2 OR case_id IN
      (SELECT id FROM mindcrm.legal_cases WHERE tenant_id=$1 AND party_id=$2))
      AND (NOT is_private OR owner_id=$3 OR $4='Admin')
    ORDER BY created_at DESC LIMIT 100`,[c.tenant,clientId,c.actor,c.role])).rows;
  const paperFiles=(await c.db.query(`SELECT f.id,f.file_no,f.title,f.case_id,f.place,f.status,
      lc.case_type||' '||lc.case_no||'/'||lc.case_year case_ref,lc.next_date::text next_date
    FROM mindcrm.legal_paper_files f
    LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=f.tenant_id AND lc.id=f.case_id
    WHERE f.tenant_id=$1 AND (f.party_id=$2 OR lc.party_id=$2)
    ORDER BY f.file_no`,[c.tenant,clientId])).rows;
  const notifications=(await c.db.query(`SELECT n.id,n.case_id,n.channel,n.kind,n.lang,
      n.recipient,n.subject,n.status,n.created_at,n.sent_at,
      m.display_name created_by_name
    FROM mindcrm.legal_notifications n
    LEFT JOIN mindcrm.members m ON m.tenant_id=n.tenant_id AND m.id=n.created_by
    WHERE n.tenant_id=$1 AND (n.party_id=$2 OR n.case_id IN
      (SELECT id FROM mindcrm.legal_cases WHERE tenant_id=$1 AND party_id=$2))
    ORDER BY n.created_at DESC LIMIT 50`,[c.tenant,clientId])).rows;
  const timeline=(await c.db.query(`
    SELECT created_at,actor,action,detail,case_id FROM (
      SELECT a.created_at,m.display_name actor,a.action,a.after_data::text detail,
        CASE WHEN a.entity_type='legal_cases' THEN a.entity_id END case_id
      FROM mindcrm.audit_events a
      LEFT JOIN mindcrm.members m ON m.tenant_id=a.tenant_id AND m.id=a.actor_id
      WHERE a.tenant_id=$1 AND (a.entity_id=$2
        OR a.entity_id IN (SELECT id FROM mindcrm.legal_cases WHERE tenant_id=$1 AND party_id=$2)
        OR a.entity_id IN (SELECT id FROM mindcrm.legal_matters WHERE tenant_id=$1 AND party_id=$2))
      UNION ALL
      SELECT n.created_at,m.display_name,'notification.'||n.kind||'.'||n.status,
        n.channel||' to '||n.recipient,n.case_id
      FROM mindcrm.legal_notifications n
      LEFT JOIN mindcrm.members m ON m.tenant_id=n.tenant_id AND m.id=n.created_by
      WHERE n.tenant_id=$1 AND (n.party_id=$2 OR n.case_id IN
        (SELECT id FROM mindcrm.legal_cases WHERE tenant_id=$1 AND party_id=$2))
      UNION ALL
      SELECT (d.entry_date::timestamp),NULL,'diary.'||d.source,
        COALESCE(d.purpose,'Hearing')||COALESCE(' at '||d.court_name,''),d.case_id
      FROM mindcrm.legal_diary_entries d
      LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=d.tenant_id AND lc.id=d.case_id
      LEFT JOIN mindcrm.legal_matters mt ON mt.tenant_id=d.tenant_id AND mt.id=d.matter_id
      WHERE d.tenant_id=$1 AND (lc.party_id=$2 OR mt.party_id=$2)
    ) t ORDER BY created_at DESC LIMIT 50`,[c.tenant,clientId])).rows;
  const byStatus:Record<string,number>={},byCourt:Record<string,number>={};
  for(const k of cases){byStatus[k.status]=(byStatus[k.status]||0)+1;
    byCourt[k.court_system]=(byCourt[k.court_system]||0)+1;}
  const past=hearings.filter(h=>h.entry_date<today);
  const upcoming=hearings.filter(h=>h.entry_date>=today)
    .sort((a,b)=>String(a.entry_date).localeCompare(String(b.entry_date)));
  const nextCase=cases.find(k=>k.status==='running'&&k.next_date_text&&k.next_date_text>=today);
  const sinceCandidates=[client.client_since,
    ...matters.map(m=>m.opened_on_text),...cases.map(k=>k.created_date)]
    .filter(Boolean).sort();
  const since=sinceCandidates[0]||null;
  const tenureDays=since?Math.max(0,Math.round(
    (Date.parse(today+'T00:00:00Z')-Date.parse(since+'T00:00:00Z'))/86400000)):null;
  const feeDue=fees?moneySum(cases,'fee_due'):null;
  const facts:ClientHistoryFacts={
    client_name:client.client_name,since,tenure_days:tenureDays,
    cases_total:cases.length,running:byStatus.running||0,disposed:byStatus.disposed||0,
    matters_open:matters.filter(m=>!['filed','closed'].includes(m.status)).length,
    hearings_past:past.length,hearings_upcoming:upcoming.length,
    next_hearing:upcoming[0]?.entry_date||nextCase?.next_date_text||null,
    next_hearing_ref:upcoming[0]?.case_ref||
      (nextCase?`${nextCase.case_type} ${nextCase.case_no}/${nextCase.case_year}`:null),
    docs_missing:docsMissing.length,fee_due:feeDue,
    currency:cases[0]?.currency||null,
    last_activity_at:timeline[0]?.created_at||null,
    last_notification_at:notifications[0]?.created_at||null};
  return {client,summary:facts,summary_text:summarizeClientHistory(facts),
    cases_by_status:byStatus,cases_by_court:byCourt,
    cases:cases.map(k=>stripFees(k,fees)),matters,
    hearings:{past_count:past.length,upcoming_count:upcoming.length,
      past:past.slice(0,50),upcoming:upcoming.slice(0,50)},
    documents_missing:docsMissing,documents,paper_files:paperFiles,
    notifications,last_notification:notifications[0]||null,
    next_hearing:facts.next_hearing?{date:facts.next_hearing,case_ref:facts.next_hearing_ref}:null,
    next_actions:cases.filter(k=>k.status==='running'&&k.next_action)
      .map(k=>({case_id:k.case_id,case_ref:`${k.case_type} ${k.case_no}/${k.case_year}`,
        next_action:k.next_action,next_action_due:k.next_action_due_text,handler:k.handler_name})),
    timeline};
}

// -------------------------------------------------------- report generation
export const REPORT_KINDS=['register','hearings','fees_aging','handler_workload',
  'orders_expiring','docs_missing','monthly_practice'] as const;
export type ReportKind=typeof REPORT_KINDS[number];
const reportQuery=z.object({kind:z.enum(REPORT_KINDS),from:dateStr.optional(),
  to:dateStr.optional(),court_system:courtSystem.optional(),
  handler_id:uuid.optional(),client_id:uuid.optional()}).strict();
const col=(key:string,label:string):ReportColumn=>({key,label});
function reportResult(kind:ReportKind,title:string,range:Row,
    columns:ReportColumn[],rows:Row[],totals:Row){
  return {kind,title,...range,columns,row_count:rows.length,rows,totals,
    csv:reportCsv(rows,columns)};
}
export async function generateReport(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');
  const v=parse(reportQuery,query??{});
  const fees=await canFees(c);
  const {today}=await tenantDates(c);
  if(v.from&&v.to&&v.from>v.to)throw new BadRequestException('from must be on or before to');
  const params:unknown[]=[c.tenant];
  const boardWhere:string[]=[];
  if(v.court_system){params.push(v.court_system);boardWhere.push('b.court_system=$'+params.length);}
  if(v.handler_id){params.push(v.handler_id);boardWhere.push('b.handler_id=$'+params.length);}
  if(v.client_id){params.push(v.client_id);boardWhere.push('b.client_id=$'+params.length);}
  const boardFilter=boardWhere.length?' AND '+boardWhere.join(' AND '):'';

  if(v.kind==='register'){
    const from=v.from||null,to=v.to||null;
    const rows=(await c.db.query(`SELECT b.case_type||' '||b.case_no||'/'||b.case_year case_ref,
        b.client_name,b.party_a,b.party_b,b.court_system,b.court_name bench,b.district,
        b.handler_name,b.status,lc.filing_date::text filing_date,
        b.next_date::text next_date,b.next_purpose,b.file_no,b.file_place,b.file_status,
        b.docs_missing,b.next_action,b.currency,b.fee_agreed,b.fee_received,b.fee_due
      FROM mindcrm.legal_case_board b
      JOIN mindcrm.legal_cases lc ON lc.tenant_id=b.tenant_id AND lc.id=b.case_id
      WHERE b.tenant_id=$1${boardFilter}
        AND ($${params.length+1}::date IS NULL OR COALESCE(lc.filing_date,lc.created_at::date)>=$${params.length+1}::date)
        AND ($${params.length+2}::date IS NULL OR COALESCE(lc.filing_date,lc.created_at::date)<=$${params.length+2}::date)
      ORDER BY b.court_system,b.next_date NULLS LAST,b.case_year,b.case_no`,
      [...params,from,to])).rows as Row[];
    const columns=[col('case_ref','Case'),col('client_name','Client'),col('party_a','Party A'),
      col('party_b','Party B'),col('court_system','Court system'),col('bench','Court / bench'),
      col('district','District'),col('handler_name','Handler'),col('status','Status'),
      col('filing_date','Filing date'),col('next_date','Next date'),col('next_purpose','Purpose'),
      col('file_no','File no'),col('file_place','Folder / locker'),col('docs_missing','Docs missing'),
      col('next_action','Next action')];
    if(fees)columns.push(col('currency','Currency'),col('fee_agreed','Fee agreed'),
      col('fee_received','Fee received'),col('fee_due','Fee due'));
    const out=rows.map(r=>stripFees(r,fees));
    return reportResult(v.kind,'Case register',{from,to},columns,out,{
      cases:out.length,running:out.filter(r=>r.status==='running').length,
      disposed:out.filter(r=>r.status==='disposed').length,
      ...(fees?{fee_agreed:moneySum(out,'fee_agreed'),fee_received:moneySum(out,'fee_received'),
        fee_due:moneySum(out,'fee_due')}:{})});
  }

  if(v.kind==='hearings'){
    const from=v.from||today,to=v.to||addDays(from,7);
    const entries=await diaryEntries(c,from,to,v);
    const rows=entries.map(e=>({entry_date:e.entry_date,entry_time:e.entry_time,source:e.source,
      case_ref:e.case_ref,matter:e.matter_title,client_name:e.client_name,
      court_system:e.court_system,bench:e.court_name,purpose:e.purpose,
      handler_name:e.handler_name,file_no:e.file_no,file_place:e.file_place,
      next_action:e.next_action,docs_missing:e.docs_missing}));
    const columns=[col('entry_date','Date'),col('entry_time','Time'),col('source','Source'),
      col('case_ref','Case'),col('matter','Matter'),col('client_name','Client'),
      col('court_system','Court system'),col('bench','Court / bench'),col('purpose','Purpose'),
      col('handler_name','Handler'),col('file_no','File no'),col('file_place','Folder / locker'),
      col('next_action','Next action'),col('docs_missing','Docs missing')];
    return reportResult(v.kind,'Hearings',{from,to},columns,rows,{
      hearings:rows.length,
      listed:rows.filter(r=>r.source==='listed').length,
      manual:rows.filter(r=>r.source==='manual').length});
  }

  if(v.kind==='fees_aging'){
    await allow(c,'legal:fees'); // whole report is money: hard gate, no stripping
    const asOf=v.to||today,from=v.from||null;
    const raw=(await c.db.query(`SELECT b.case_type||' '||b.case_no||'/'||b.case_year case_ref,
        b.client_name,b.court_system,b.handler_name,b.status,b.currency,
        b.fee_agreed,b.fee_received,b.fee_due,b.created_at::date::text case_since,
        ($${params.length+1}::date-b.created_at::date) age_days,b.next_date::text next_date
      FROM mindcrm.legal_case_board b
      WHERE b.tenant_id=$1 AND b.fee_due>0${boardFilter}
        AND ($${params.length+2}::date IS NULL OR b.created_at::date>=$${params.length+2}::date)
        AND b.created_at::date<=$${params.length+1}::date
      ORDER BY age_days DESC,b.fee_due DESC`,[...params,asOf,from])).rows as Row[];
    const rows=raw.map(r=>({...r,age_days:Number(r.age_days),
      aging_bucket:agingBucket(Number(r.age_days))}));
    const columns=[col('case_ref','Case'),col('client_name','Client'),
      col('court_system','Court system'),col('handler_name','Handler'),col('status','Status'),
      col('currency','Currency'),col('fee_agreed','Fee agreed'),col('fee_received','Fee received'),
      col('fee_due','Fee due'),col('case_since','Case since'),col('age_days','Age (days)'),
      col('aging_bucket','Aging bucket'),col('next_date','Next date')];
    const buckets:Record<string,{cases:number;fee_due:string}>={};
    for(const bucket of ['0-30','31-60','61-90','90+']){
      const inBucket=rows.filter(r=>r.aging_bucket===bucket);
      buckets[bucket]={cases:inBucket.length,fee_due:moneySum(inBucket,'fee_due')};
    }
    return reportResult(v.kind,'Fees aging',{from,to:asOf},columns,rows,{
      cases:rows.length,fee_agreed:moneySum(rows,'fee_agreed'),
      fee_received:moneySum(rows,'fee_received'),fee_due:moneySum(rows,'fee_due'),buckets});
  }

  if(v.kind==='handler_workload'){
    const from=v.from||addDays(today,-30),to=v.to||today;
    const rows=(await c.db.query(`
      SELECT m.id handler_id,m.display_name handler_name,m.active,
        count(b.case_id) FILTER (WHERE b.status='running')::int running_cases,
        count(b.case_id) FILTER (WHERE b.status='disposed'
          AND lc.disposed_on BETWEEN $${params.length+1}::date AND $${params.length+2}::date)::int disposed_in_range,
        count(b.case_id) FILTER (WHERE b.status='running'
          AND b.next_date BETWEEN $${params.length+1}::date AND $${params.length+2}::date)::int hearings_in_range,
        count(b.case_id) FILTER (WHERE b.status='running' AND b.next_date IS NULL)::int needs_date,
        COALESCE(sum(b.docs_missing) FILTER (WHERE b.status='running'),0)::int docs_missing,
        count(b.case_id) FILTER (WHERE b.status='running' AND b.next_action IS NOT NULL
          AND (b.next_action_due IS NULL OR b.next_action_due<=$${params.length+2}::date))::int next_actions_due,
        COALESCE(sum(b.fee_due) FILTER (WHERE b.status='running'),0) fee_due
      FROM mindcrm.members m
      LEFT JOIN mindcrm.legal_case_board b ON b.tenant_id=m.tenant_id AND b.handler_id=m.id
        ${v.court_system?'AND b.court_system=$2':''}
        ${v.client_id?'AND b.client_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}
      LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=b.tenant_id AND lc.id=b.case_id
      WHERE m.tenant_id=$1 ${v.handler_id?'AND m.id=$'+(v.court_system?3:2):''}
      GROUP BY m.id,m.display_name,m.active
      UNION ALL
      SELECT NULL,'Unassigned',true,
        count(*) FILTER (WHERE status='running')::int,0,
        count(*) FILTER (WHERE status='running'
          AND next_date BETWEEN $${params.length+1}::date AND $${params.length+2}::date)::int,
        count(*) FILTER (WHERE status='running' AND next_date IS NULL)::int,
        COALESCE(sum(docs_missing) FILTER (WHERE status='running'),0)::int,
        count(*) FILTER (WHERE status='running' AND next_action IS NOT NULL)::int,
        COALESCE(sum(fee_due) FILTER (WHERE status='running'),0)
      FROM mindcrm.legal_case_board b
      WHERE b.tenant_id=$1 AND b.handler_id IS NULL${boardFilter.replace('b.handler_id','b.handler_id')}
      ORDER BY running_cases DESC,handler_name`,[...params,from,to])).rows as Row[];
    const columns=[col('handler_name','Handler'),col('active','Active'),
      col('running_cases','Running cases'),col('disposed_in_range','Disposed in range'),
      col('hearings_in_range','Hearings in range'),col('needs_date','Needs a date'),
      col('docs_missing','Docs missing'),col('next_actions_due','Next actions due')];
    if(fees)columns.push(col('fee_due','Fee due (running)'));
    const out=rows.map(r=>stripFees(r,fees));
    const sum=(key:string)=>out.reduce((s,r)=>s+(Number(r[key])||0),0);
    return reportResult(v.kind,'Handler workload',{from,to},columns,out,{
      running_cases:sum('running_cases'),hearings_in_range:sum('hearings_in_range'),
      docs_missing:sum('docs_missing'),...(fees?{fee_due:moneySum(out,'fee_due')}:{})});
  }

  if(v.kind==='orders_expiring'){
    const from=v.from||today,to=v.to||addDays(today,30);
    const rows=(await c.db.query(`SELECT o.order_type,o.granted_on::text granted_on,
        o.expires_on::text expires_on,(o.expires_on-$${params.length+1}::date) days_left,
        o.runs_till_next_date,o.status,o.notes,
        b.case_type||' '||b.case_no||'/'||b.case_year case_ref,b.client_name,
        b.court_system,b.court_name bench,b.handler_name,b.file_place,
        b.next_date::text next_date,b.next_purpose
      FROM mindcrm.legal_orders o
      JOIN mindcrm.legal_case_board b ON b.tenant_id=o.tenant_id AND b.case_id=o.case_id
      WHERE o.tenant_id=$1 AND o.status='active'
        AND o.expires_on BETWEEN $${params.length+1}::date AND $${params.length+2}::date${boardFilter}
      ORDER BY o.expires_on,b.case_no`,[...params,from,to])).rows as Row[];
    const columns=[col('order_type','Order'),col('case_ref','Case'),col('client_name','Client'),
      col('court_system','Court system'),col('bench','Court / bench'),col('handler_name','Handler'),
      col('granted_on','Granted'),col('expires_on','Expires'),col('days_left','Days left'),
      col('runs_till_next_date','Runs till next date'),col('file_place','Folder / locker'),
      col('next_date','Next date'),col('next_purpose','Purpose'),col('notes','Notes')];
    return reportResult(v.kind,'Orders expiring',{from,to},columns,rows,{
      orders:rows.length,expiring_within_3_days:rows.filter(r=>Number(r.days_left)<=3).length});
  }

  if(v.kind==='docs_missing'){
    const rows=(await c.db.query(`SELECT dc.label document,dc.required,dc.notes,
        b.case_type||' '||b.case_no||'/'||b.case_year case_ref,b.client_name,
        b.court_system,b.court_name bench,b.handler_name,b.file_no,b.file_place,
        b.next_date::text next_date,b.next_purpose,dc.created_at::date::text waiting_since,
        ($${params.length+1}::date-dc.created_at::date) waiting_days
      FROM mindcrm.legal_document_checklist dc
      JOIN mindcrm.legal_case_board b ON b.tenant_id=dc.tenant_id AND b.case_id=dc.case_id
      WHERE dc.tenant_id=$1 AND dc.required AND dc.status='missing' AND b.status='running'${boardFilter}
      ORDER BY b.next_date NULLS LAST,b.client_name,dc.sort_order`,
      [...params,today])).rows as Row[];
    const columns=[col('document','Missing document'),col('case_ref','Case'),
      col('client_name','Client'),col('court_system','Court system'),col('bench','Court / bench'),
      col('handler_name','Handler'),col('file_no','File no'),col('file_place','Folder / locker'),
      col('next_date','Next hearing'),col('next_purpose','Purpose'),
      col('waiting_since','Waiting since'),col('waiting_days','Waiting (days)'),col('notes','Notes')];
    return reportResult(v.kind,'Documents missing',{from:null,to:today},columns,rows,{
      missing_items:rows.length,
      cases_affected:new Set(rows.map(r=>r.case_ref)).size,
      clients_affected:new Set(rows.map(r=>r.client_name)).size});
  }

  // monthly_practice
  const to=v.to||today;
  const from=v.from||iso(new Date(Date.UTC(
    Number(to.slice(0,4)),Number(to.slice(5,7))-6,1)));
  const rows=(await c.db.query(`
    SELECT to_char(gs,'YYYY-MM') AS "month",
      (SELECT count(*)::int FROM mindcrm.legal_matters mt
        WHERE mt.tenant_id=$1 ${v.client_id?'AND mt.party_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}
          AND mt.opened_on>=gs::date
          AND mt.opened_on<(gs+interval '1 month')::date) matters_opened,
      (SELECT count(*)::int FROM mindcrm.legal_cases lc
        WHERE lc.tenant_id=$1 AND COALESCE(lc.filing_date,lc.created_at::date)>=gs::date
          AND COALESCE(lc.filing_date,lc.created_at::date)<(gs+interval '1 month')::date
          ${v.court_system?'AND lc.court_system=$2':''}
          ${v.handler_id?'AND lc.responsible_id=$'+(v.court_system?3:2):''}
          ${v.client_id?'AND lc.party_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}) cases_filed,
      (SELECT count(*)::int FROM mindcrm.legal_cases lc
        WHERE lc.tenant_id=$1 AND lc.disposed_on>=gs::date
          AND lc.disposed_on<(gs+interval '1 month')::date
          ${v.court_system?'AND lc.court_system=$2':''}
          ${v.handler_id?'AND lc.responsible_id=$'+(v.court_system?3:2):''}
          ${v.client_id?'AND lc.party_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}) cases_disposed,
      (SELECT count(*)::int FROM mindcrm.legal_diary_entries d
        LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=d.tenant_id AND lc.id=d.case_id
        WHERE d.tenant_id=$1 AND d.entry_date>=gs::date
          AND d.entry_date<(gs+interval '1 month')::date
          ${v.court_system?'AND lc.court_system=$2':''}
          ${v.handler_id?'AND lc.responsible_id=$'+(v.court_system?3:2):''}
          ${v.client_id?'AND lc.party_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}) hearings,
      (SELECT count(*)::int FROM mindcrm.legal_notifications n
        WHERE n.tenant_id=$1 ${v.client_id?'AND n.party_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}
          AND n.status='sent' AND n.sent_at>=gs
          AND n.sent_at<gs+interval '1 month') notifications_sent,
      (SELECT COALESCE(sum(lc.fee_agreed),0) FROM mindcrm.legal_cases lc
        WHERE lc.tenant_id=$1 AND COALESCE(lc.filing_date,lc.created_at::date)>=gs::date
          AND COALESCE(lc.filing_date,lc.created_at::date)<(gs+interval '1 month')::date
          ${v.court_system?'AND lc.court_system=$2':''}
          ${v.handler_id?'AND lc.responsible_id=$'+(v.court_system?3:2):''}
          ${v.client_id?'AND lc.party_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}) fee_agreed,
      (SELECT COALESCE(sum(greatest(lc.fee_agreed-lc.fee_received,0)),0)
        FROM mindcrm.legal_cases lc
        WHERE lc.tenant_id=$1 AND lc.status='running'
          ${v.court_system?'AND lc.court_system=$2':''}
          ${v.handler_id?'AND lc.responsible_id=$'+(v.court_system?3:2):''}
          ${v.client_id?'AND lc.party_id=$'+(2+(v.court_system?1:0)+(v.handler_id?1:0)):''}) fee_due_running
    FROM generate_series(date_trunc('month',$${params.length+1}::date),
      date_trunc('month',$${params.length+2}::date),interval '1 month') gs
    ORDER BY gs`,[...params,from,to])).rows as Row[];
  const columns=[col('month','Month'),col('matters_opened','Matters opened'),
    col('cases_filed','Cases filed'),col('cases_disposed','Cases disposed'),
    col('hearings','Hearings'),col('notifications_sent','Notifications sent')];
  if(fees)columns.push(col('fee_agreed','Fee agreed (new cases)'),
    col('fee_due_running','Fee due (running, current)'));
  const out=rows.map(r=>stripFees(r,fees));
  const sum=(key:string)=>out.reduce((s,r)=>s+(Number(r[key])||0),0);
  return reportResult(v.kind,'Monthly practice',{from,to},columns,out,{
    matters_opened:sum('matters_opened'),cases_filed:sum('cases_filed'),
    cases_disposed:sum('cases_disposed'),hearings:sum('hearings'),
    notifications_sent:sum('notifications_sent'),
    ...(fees?{fee_agreed:moneySum(out,'fee_agreed')}:{})});
}

// ------------------------------------------------------ client file register
const fileQuery=z.object({q:z.string().trim().max(250).optional(),
  status:z.enum(['in_place','out','missing']).optional(),
  place:z.string().trim().max(250).optional(),client_id:uuid.optional(),
  handler_id:uuid.optional(),date:dateStr.optional(),
  limit:z.coerce.number().int().min(1).max(500).optional(),
  offset:z.coerce.number().int().min(0).max(100000).optional()}).strict();
export async function clientFileRegister(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');
  const v=parse(fileQuery,query??{});
  const {limit,offset}=paging(v);
  const {tomorrow}=await tenantDates(c);
  const pullDate=v.date||tomorrow;
  const params:unknown[]=[c.tenant];const where:string[]=[];
  if(v.status){params.push(v.status);where.push('f.status=$'+params.length);}
  if(v.place){params.push(v.place);where.push('f.place=$'+params.length);}
  if(v.client_id){params.push(v.client_id);
    where.push('COALESCE(f.party_id,b.client_id)=$'+params.length);}
  if(v.handler_id){params.push(v.handler_id);where.push('b.handler_id=$'+params.length);}
  if(v.q){params.push('%'+v.q.toLowerCase()+'%');
    where.push(`(lower(f.file_no) LIKE $${params.length}
      OR lower(COALESCE(f.title,'')) LIKE $${params.length}
      OR lower(COALESCE(f.place,'')) LIKE $${params.length}
      OR lower(COALESCE(b.client_name,cp.legal_name,'')) LIKE $${params.length}
      OR lower(COALESCE(b.case_no,'')) LIKE $${params.length})`);}
  const fileSelect=`SELECT f.id,f.file_no,f.title,f.case_id,f.place,f.status,f.notes,
      f.created_at,f.updated_at,
      COALESCE(f.party_id,b.client_id) client_id,
      COALESCE(b.client_name,cp.legal_name) client_name,
      CASE WHEN b.case_id IS NOT NULL THEN b.case_type||' '||b.case_no||'/'||b.case_year END case_ref,
      b.court_system,b.court_name bench,b.handler_id,b.handler_name,
      b.next_date::text next_date,b.next_purpose,b.docs_missing
    FROM mindcrm.legal_paper_files f
    LEFT JOIN mindcrm.legal_case_board b ON b.tenant_id=f.tenant_id AND b.case_id=f.case_id
    LEFT JOIN mindcrm.parties cp ON cp.tenant_id=f.tenant_id AND cp.id=f.party_id
    WHERE f.tenant_id=$1`;
  const files=(await c.db.query(fileSelect+
    (where.length?' AND '+where.join(' AND '):'')+
    ` ORDER BY f.place NULLS LAST,f.file_no LIMIT $${params.length+1} OFFSET $${params.length+2}`,
    [...params,limit,offset])).rows;
  const places=(await c.db.query(`SELECT COALESCE(place,'No place recorded') place,
      count(*)::int files,
      count(*) FILTER (WHERE status='in_place')::int in_place,
      count(*) FILTER (WHERE status='out')::int out,
      count(*) FILTER (WHERE status='missing')::int missing
    FROM mindcrm.legal_paper_files WHERE tenant_id=$1
    GROUP BY place ORDER BY files DESC,place`,[c.tenant])).rows;
  // Pull list: files needed on pullDate (case next_date or a diary/listed
  // entry that day), missing files excluded but counted separately.
  const pull=(await c.db.query(fileSelect+`
      AND f.status<>'missing' AND f.case_id IS NOT NULL AND (
        b.next_date=$2::date OR EXISTS(SELECT 1 FROM mindcrm.legal_diary_entries d
          WHERE d.tenant_id=f.tenant_id AND d.case_id=f.case_id AND d.entry_date=$2::date))
    ORDER BY f.place NULLS LAST,b.court_name NULLS LAST,f.file_no`,
    [c.tenant,pullDate])).rows as Row[];
  const byPlace:Record<string,Row[]>={};
  for(const file of pull)(byPlace[file.place||'No place recorded']??=[]).push(file);
  const totals=(await c.db.query(`SELECT count(*)::int files,
      count(*) FILTER (WHERE status='in_place')::int in_place,
      count(*) FILTER (WHERE status='out')::int out,
      count(*) FILTER (WHERE status='missing')::int missing,
      count(DISTINCT place)::int places
    FROM mindcrm.legal_paper_files WHERE tenant_id=$1`,[c.tenant])).rows[0];
  return {files,places,totals,
    pull_list:{date:pullDate,total:pull.length,by_place:byPlace,files:pull}};
}

// ------------------------------------------------------- cause-list parity
// LexFlow-parity snapshot: my listed cases today, Confirm queue pressure,
// fetch freshness. Reuses 033 tables; matching/confirm actions stay in
// cause-list.ts.
export async function causeListParity(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const fees=await canFees(c);
  const v=parse(z.object({date:dateStr.optional()}).strict(),query??{});
  const {today,tomorrow}=await tenantDates(c);
  const date=v.date||today;
  const listed=(await c.db.query(`SELECT m.id match_id,m.tier,m.status,m.reason,m.score,
      m.alerted_at,e.id entry_id,e.division,e.court_id,e.list_date::text list_date,
      e.court_label,e.bench_label,e.heading,e.serial_no,e.case_cell_raw,e.parties_raw,
      e.result_raw,e.source_url,
      b.case_id,b.case_type||' '||b.case_no||'/'||b.case_year case_ref,b.client_name,
      b.handler_name,b.file_no,b.file_place,b.next_purpose,b.fee_due
    FROM mindcrm.cause_list_matches m
    JOIN mindcrm.cause_list_entries e ON e.id=m.entry_id
    JOIN mindcrm.legal_case_board b ON b.tenant_id=m.tenant_id AND b.case_id=m.case_id
    WHERE m.tenant_id=$1 AND e.list_date=$2::date
      AND m.status IN ('auto_matched','confirmed')
    ORDER BY e.division,e.court_id,e.serial_no NULLS LAST`,[c.tenant,date])).rows as Row[];
  const counts=(await c.db.query(`SELECT m.status,m.tier,e.division,count(*)::int n
    FROM mindcrm.cause_list_matches m
    JOIN mindcrm.cause_list_entries e ON e.id=m.entry_id
    WHERE m.tenant_id=$1 AND e.list_date=$2::date
    GROUP BY m.status,m.tier,e.division ORDER BY m.status,m.tier,e.division`,
    [c.tenant,date])).rows;
  const pending=(await c.db.query(`SELECT
      count(*) FILTER (WHERE e.list_date=$2::date)::int pending_on_date,
      count(*)::int pending_total,
      count(*) FILTER (WHERE e.list_date=$3::date)::int pending_tomorrow
    FROM mindcrm.cause_list_matches m
    JOIN mindcrm.cause_list_entries e ON e.id=m.entry_id
    WHERE m.tenant_id=$1 AND m.status='pending'`,[c.tenant,date,tomorrow])).rows[0];
  const entries=(await c.db.query(`SELECT division,list_date::text list_date,
      count(*)::int entries,count(DISTINCT court_id)::int benches
    FROM mindcrm.cause_list_entries
    WHERE list_date IN ($1::date,$2::date)
    GROUP BY division,list_date ORDER BY list_date,division`,[date,tomorrow])).rows;
  const fetchRuns=(await c.db.query(`SELECT DISTINCT ON (division,court_id,list_date)
      division,court_id,list_date::text list_date,status,entry_count,http_status,
      error,started_at,finished_at
    FROM mindcrm.cause_list_fetch_runs
    WHERE list_date IN ($1::date,$2::date)
    ORDER BY division,court_id,list_date,started_at DESC`,[date,tomorrow])).rows as Row[];
  const fetchSummary:Record<string,Row>={};
  for(const run of fetchRuns){
    const key=`${run.list_date}:${run.division}`;
    const bucket=fetchSummary[key]??={list_date:run.list_date,division:run.division,
      benches:0,succeeded:0,unchanged:0,failed:0,running:0,entries:0,last_finished_at:null};
    bucket.benches++;bucket[run.status]=(bucket[run.status]||0)+1;
    bucket.entries+=Number(run.entry_count)||0;
    if(run.finished_at&&(!bucket.last_finished_at||run.finished_at>bucket.last_finished_at))
      bucket.last_finished_at=run.finished_at;
    fetchSummary[key]=bucket;
  }
  return {date,tomorrow,listed_today:listed.map(r=>stripFees(r,fees)),
    listed_total:listed.length,match_counts:counts,
    confirm_queue:pending,entries,fetch_summary:Object.values(fetchSummary),
    disclaimer:CAUSE_LIST_DISCLAIMER};
}
