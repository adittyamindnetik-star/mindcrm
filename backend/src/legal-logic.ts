import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
import {createNotification} from './chamber';

// Legal logic layer (migration 037, independent of the 036 edition draft):
// 1) client retainer/trust ledger — deposits held, applied to issued case
//    invoices through the existing payments/allocate_payment engine, or
//    refunded; balance never negative; every movement legal:fees gated.
// 2) deadline rules — templates (built-in starters + chamber templates)
//    compute per-case due dates with warn/critical escalation.
// 3) hearing outcome workflow — one record drives next diary entry, order
//    expiry, disposal, client notification draft and audit activity.
// 4) case health score — pure scoring over docs/date/fee/staleness signals.
// Routes are NOT registered here; see LEGAL_LOGIC.md.
const text=z.string().trim().min(1).max(250);
const longText=z.string().trim().min(1).max(500);
const money=z.string().regex(/^\d{1,12}(\.\d{1,2})?$/);
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(x=>!Number.isNaN(Date.parse(x+'T00:00:00Z')),'Valid date required');
const currency=z.string().regex(/^[A-Z]{3}$/).default('BDT');
const method=z.enum(['cash','bank','cheque']);
const idemKey=z.string().trim().min(1).max(180).optional();

async function feeGate(c:Context,write=false){
  if(write)await allow(c,'legal:write');
  await allow(c,'legal:fees');
}
async function canFees(c:Context){try{await allow(c,'legal:fees');return true;}catch{return false;}}
async function tenantToday(c:Context){
  const r=await c.db.query(`SELECT (now() AT TIME ZONE timezone)::date::text today,
    legal_name chamber FROM mindcrm.tenants WHERE id=$1`,[c.tenant]);
  return r.rows[0] as {today:string;chamber:string};
}
export function caseRef(k:{case_type:string;case_no:string;case_year:number}){
  return `${k.case_type} ${k.case_no}/${k.case_year}`;
}

// ------------------------------------------------------------- pure money
// Integer cents everywhere; decimal strings at the edges (DB numeric).
export function moneyToCents(value:string){
  const m=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if(!m)throw new BadRequestException('Invalid money amount: '+value);
  return Number(m[1])*100+Number((m[2]||'0').padEnd(2,'0'));
}
export function centsToMoney(cents:number){
  const sign=cents<0?'-':'',abs=Math.abs(Math.round(cents));
  return sign+Math.floor(abs/100)+'.'+String(abs%100).padStart(2,'0');
}

// ---------------------------------------------------------- pure deadlines
export type DeadlineEvent='filing'|'order'|'judgment'|'hearing'|'service'|'custom';
export interface DeadlineTemplate{
  id?:string;label:string;court_system?:string|null;case_type_pattern?:string|null;
  event_kind:DeadlineEvent;days:number;warn_days:number;critical_days:number;
  source:'builtin'|'chamber';
}
// Starter rules only — chambers MUST have counsel verify limitation periods
// for their matters; these exist so the engine works on day one and can be
// overridden by chamber templates (same label wins). Not legal advice.
export const BUILTIN_DEADLINE_TEMPLATES:DeadlineTemplate[]=[
  {label:'Appeal preparation after judgment',court_system:null,case_type_pattern:'appeal',
   event_kind:'judgment',days:30,warn_days:7,critical_days:2,source:'builtin'},
  {label:'Review/revision preparation after order',court_system:null,case_type_pattern:null,
   event_kind:'order',days:30,warn_days:7,critical_days:2,source:'builtin'},
  {label:'Written statement / reply preparation after service',court_system:'judge_court',
   case_type_pattern:null,event_kind:'service',days:30,warn_days:7,critical_days:2,source:'builtin'},
  {label:'Certified copy application after judgment',court_system:null,case_type_pattern:null,
   event_kind:'judgment',days:7,warn_days:3,critical_days:1,source:'builtin'},
  {label:'Case file review after filing',court_system:null,case_type_pattern:null,
   event_kind:'filing',days:14,warn_days:3,critical_days:1,source:'builtin'},
];
export function addDays(date:string,days:number){
  const d=new Date(date+'T00:00:00Z');
  if(Number.isNaN(d.getTime()))throw new BadRequestException('Invalid date: '+date);
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
export function daysBetween(from:string,to:string){
  const a=Date.parse(from+'T00:00:00Z'),b=Date.parse(to+'T00:00:00Z');
  if(Number.isNaN(a)||Number.isNaN(b))throw new BadRequestException('Invalid date');
  return Math.round((b-a)/86400000);
}
export function computeDueDate(eventDate:string,days:number){
  return addDays(eventDate,days);
}
export type Escalation='ok'|'warn'|'critical'|'overdue';
export function escalationLevel(dueDate:string,today:string,warnDays:number,criticalDays:number){
  const left=daysBetween(today,dueDate);
  if(left<0)return 'overdue' as Escalation;
  if(left<=criticalDays)return 'critical' as Escalation;
  if(left<=warnDays)return 'warn' as Escalation;
  return 'ok' as Escalation;
}
export function templateMatches(t:DeadlineTemplate,courtSystem:string,caseType:string){
  if(t.court_system&&t.court_system!==courtSystem)return false;
  if(t.case_type_pattern&&!caseType.toLowerCase().includes(t.case_type_pattern.toLowerCase()))
    return false;
  return true;
}

// ------------------------------------------------------- pure health score
export interface CaseHealthInput{
  status:string;docs_missing:number;docs_total:number;
  next_date:string|null;today:string;
  fee_due_cents:number;fee_agreed_cents:number;fees_visible:boolean;
  last_activity_date:string|null;open_deadlines_overdue:number;
  order_expiring_days:number|null;handler_assigned:boolean;
}
export interface CaseHealth{score:number;grade:'healthy'|'watch'|'at_risk'|'critical';
  reasons:{code:string;points:number;detail:string}[]}
// 100 = nothing needs attention. Every deduction names its reason so the
// UI can show "why", not just a number. Fee signals only count when the
// caller may see fees (legal:fees); otherwise the score is fee-blind.
export function caseHealthScore(input:CaseHealthInput){
  const reasons=[] as CaseHealth['reasons'];
  const deduct=(code:string,points:number,detail:string)=>{
    if(points>0)reasons.push({code,points,detail});};
  if(input.status!=='running')
    return {score:100,grade:'healthy' as const,reasons:[]};
  if(input.docs_missing>0)
    deduct('docs_missing',Math.min(25,input.docs_missing*8),
      input.docs_missing+' required document(s) missing');
  if(!input.next_date)
    deduct('no_next_date',25,'No next hearing date set');
  else{
    const left=daysBetween(input.today,input.next_date);
    if(left<0)deduct('next_date_passed',25,'Next date passed '+(-left)+' day(s) ago');
    else if(left<=1&&input.docs_missing>0)
      deduct('hearing_imminent_docs_missing',10,'Hearing within a day with documents missing');
  }
  if(input.fees_visible&&input.fee_due_cents>0){
    const ratio=input.fee_agreed_cents>0
      ?input.fee_due_cents/input.fee_agreed_cents:1;
    deduct('fee_overdue',ratio>=0.5?20:10,
      'Fee due '+centsToMoney(input.fee_due_cents));
  }
  if(!input.last_activity_date)
    deduct('no_activity',15,'No recorded activity');
  else{
    const stale=daysBetween(input.last_activity_date,input.today);
    if(stale>30)deduct('stale_activity',15,'No activity for '+stale+' days');
    else if(stale>14)deduct('stale_activity',8,'No activity for '+stale+' days');
  }
  if(input.open_deadlines_overdue>0)
    deduct('deadline_overdue',Math.min(30,input.open_deadlines_overdue*15),
      input.open_deadlines_overdue+' deadline(s) overdue');
  if(input.order_expiring_days!==null&&input.order_expiring_days<=3)
    deduct('order_expiring',input.order_expiring_days<0?20:12,
      input.order_expiring_days<0?'Order relief expired':'Order relief expires in '
        +input.order_expiring_days+' day(s)');
  if(!input.handler_assigned)
    deduct('no_handler',10,'No handler assigned');
  const score=Math.max(0,100-reasons.reduce((s,r)=>s+r.points,0));
  const grade=score>=85?'healthy':score>=65?'watch':score>=40?'at_risk':'critical';
  return {score,grade:grade as CaseHealth['grade'],
    reasons:reasons.sort((a,b)=>b.points-a.points)};
}

// ---------------------------------------------------------------- retainer
const depositBody=z.object({amount:money,method,external_reference:text.optional(),
  currency,case_id:uuid.optional(),note:longText.optional(),
  idempotency_key:idemKey}).strict();
const applyBody=z.object({amount:money.optional(),invoice_id:uuid,
  currency,note:longText.optional(),idempotency_key:idemKey}).strict();
const refundBody=z.object({amount:money,method,external_reference:text.optional(),
  currency,note:longText.optional(),idempotency_key:idemKey}).strict();

async function getClient(c:Context,clientId:string){
  const r=await c.db.query(`SELECT p.id,p.legal_name,p.email,p.phone,pr.contact_pref
    FROM mindcrm.parties p LEFT JOIN mindcrm.legal_client_profiles pr
      ON (pr.tenant_id,pr.party_id)=(p.tenant_id,p.id)
    WHERE p.tenant_id=$1 AND p.id=$2`,[c.tenant,clientId]);
  if(!r.rows[0])throw new NotFoundException('Client not found');
  return r.rows[0];
}
// Lock (or create) the trust account row: every balance change serializes
// on it, so concurrent apply/refund can never overdraw.
async function lockRetainerAccount(c:Context,clientId:string,cur:string){
  await c.db.query(`INSERT INTO mindcrm.legal_retainer_accounts(tenant_id,party_id,currency)
    VALUES($1,$2,$3) ON CONFLICT(tenant_id,party_id,currency) DO NOTHING`,
    [c.tenant,clientId,cur]);
  const r=await c.db.query(`SELECT * FROM mindcrm.legal_retainer_accounts
    WHERE tenant_id=$1 AND party_id=$2 AND currency=$3 FOR UPDATE`,
    [c.tenant,clientId,cur]);
  return r.rows[0];
}
async function priorEntry(c:Context,key:string|undefined){
  if(!key)return null;
  const r=await c.db.query(`SELECT * FROM mindcrm.legal_retainer_entries
    WHERE tenant_id=$1 AND idempotency_key=$2`,[c.tenant,key]);
  return r.rows[0]||null;
}
async function moveRetainer(c:Context,clientId:string,cur:string,kind:'deposit'|'apply'|'refund',
  amountCents:number,extra:{method?:string;external_reference?:string;case_id?:string;
  document_id?:string;payment_id?:string;note?:string;idempotency_key?:string}){
  if(amountCents<=0)throw new BadRequestException('Positive amount required');
  const prior=await priorEntry(c,extra.idempotency_key);
  if(prior){
    if(prior.party_id!==clientId||prior.entry_kind!==kind
      ||moneyToCents(String(prior.amount))!==amountCents)
      throw new ConflictException('Idempotency key reused with different request');
    return {entry:prior,balance:String(prior.balance_after),idempotent_replay:true};
  }
  const account=await lockRetainerAccount(c,clientId,cur);
  const balanceCents=moneyToCents(String(account.balance));
  const next=kind==='deposit'?balanceCents+amountCents:balanceCents-amountCents;
  if(next<0)
    throw new ConflictException(`Retainer balance ${centsToMoney(balanceCents)} ${cur} `
      +`is less than ${kind} ${centsToMoney(amountCents)}`);
  const upd=await c.db.query(`UPDATE mindcrm.legal_retainer_accounts
    SET balance=$4,version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND party_id=$2 AND currency=$3 RETURNING *`,
    [c.tenant,clientId,cur,centsToMoney(next)]);
  const entry=(await c.db.query(`INSERT INTO mindcrm.legal_retainer_entries
    (tenant_id,party_id,currency,entry_kind,amount,balance_after,method,
     external_reference,case_id,document_id,payment_id,idempotency_key,note,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [c.tenant,clientId,cur,kind,centsToMoney(amountCents),centsToMoney(next),
     extra.method??null,extra.external_reference??null,extra.case_id??null,
     extra.document_id??null,extra.payment_id??null,extra.idempotency_key??null,
     extra.note??null,c.actor])).rows[0];
  await audit(c,'legal.retainer.'+kind,'legal_retainer_entries',entry.id,
    {client_id:clientId,currency:cur,amount:centsToMoney(amountCents),
     balance_after:centsToMoney(next),method:extra.method??null,
     case_id:extra.case_id??null,document_id:extra.document_id??null,
     payment_id:extra.payment_id??null});
  return {entry,account:upd.rows[0],balance:centsToMoney(next)};
}

export async function retainerDeposit(c:Context,clientId:string,body:unknown){
  await feeGate(c,true);const v=parse(depositBody,body);
  await getClient(c,clientId);
  if(v.case_id){
    const kase=(await c.db.query(`SELECT id FROM mindcrm.legal_cases
      WHERE tenant_id=$1 AND id=$2 AND party_id=$3`,[c.tenant,v.case_id,clientId])).rows[0];
    if(!kase)throw new NotFoundException('Case not found for this client');
  }
  return moveRetainer(c,clientId,v.currency,'deposit',moneyToCents(v.amount),
    {method:v.method,external_reference:v.external_reference,case_id:v.case_id,
     note:v.note,idempotency_key:v.idempotency_key});
}

export async function retainerRefund(c:Context,clientId:string,body:unknown){
  await feeGate(c,true);const v=parse(refundBody,body);
  await getClient(c,clientId);
  return moveRetainer(c,clientId,v.currency,'refund',moneyToCents(v.amount),
    {method:v.method,external_reference:v.external_reference,note:v.note,
     idempotency_key:v.idempotency_key});
}

// Apply held money to an issued case invoice: creates a real payment
// (method 'retainer', RC numbering) and allocates it via allocate_payment,
// so invoice_balances/fee_received stay the single source of truth.
export async function retainerApply(c:Context,clientId:string,body:unknown){
  await feeGate(c,true);const v=parse(applyBody,body);
  await getClient(c,clientId);
  const inv=(await c.db.query(`SELECT b.id,b.number,b.outstanding,b.currency,
      lcd.case_id,d.party_id
    FROM mindcrm.legal_case_documents lcd
    JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(lcd.tenant_id,lcd.document_id)
    JOIN mindcrm.invoice_balances b ON (b.tenant_id,b.id)=(lcd.tenant_id,lcd.document_id)
    WHERE lcd.tenant_id=$1 AND lcd.document_id=$2 AND lcd.link_kind='invoice'
    FOR UPDATE OF d`,[c.tenant,v.invoice_id])).rows[0];
  if(!inv)throw new NotFoundException('Open case invoice not found');
  if(inv.party_id!==clientId)
    throw new ConflictException('Invoice belongs to a different client');
  if(inv.currency!==v.currency)
    throw new ConflictException(`Invoice currency ${inv.currency} does not match retainer ${v.currency}`);
  const outstandingCents=moneyToCents(String(inv.outstanding));
  if(outstandingCents<=0)throw new ConflictException('Invoice has no outstanding balance');
  const amountCents=v.amount?moneyToCents(v.amount):outstandingCents;
  if(amountCents>outstandingCents)
    throw new ConflictException(`Apply amount ${centsToMoney(amountCents)} exceeds `
      +`invoice outstanding ${centsToMoney(outstandingCents)}`);
  // Balance check before creating any payment row (moveRetainer re-checks
  // under the account lock; lock order account -> invoice is avoided by
  // checking here after the invoice lock, then debiting last).
  const account=await lockRetainerAccount(c,clientId,v.currency);
  if(moneyToCents(String(account.balance))<amountCents)
    throw new ConflictException(`Retainer balance ${account.balance} ${v.currency} `
      +`is less than apply ${centsToMoney(amountCents)}`);
  const prior=await priorEntry(c,v.idempotency_key);
  if(prior)return {entry:prior,balance:String(prior.balance_after),idempotent_replay:true,
    invoice:{id:inv.id,number:inv.number,outstanding:String(inv.outstanding)}};
  const period=(await c.db.query(
    "SELECT to_char(timezone(t.timezone,now()),'YYYY-MM') period FROM mindcrm.tenants t WHERE id=$1",
    [c.tenant])).rows[0].period;
  const n=(await c.db.query('SELECT mindcrm.next_document_number($1,$2) n',
    ['payment',period])).rows[0].n;
  const payment=(await c.db.query(`INSERT INTO mindcrm.payments
    (tenant_id,number,party_id,recorded_by,currency,amount,method,external_reference)
    VALUES($1,$2,$3,$4,$5,$6,'retainer',$7) RETURNING *`,
    [c.tenant,`RC-${period}-${n}`,clientId,c.actor,v.currency,
     centsToMoney(amountCents),'Retainer applied to '+inv.number])).rows[0];
  await c.db.query('SELECT mindcrm.allocate_payment($1,$2,$3,$4,$5)',
    [payment.id,inv.id,centsToMoney(amountCents),
     (v.idempotency_key||randomUUID())+':retainer:'+inv.id,c.actor]);
  await c.db.query(`UPDATE mindcrm.legal_cases
    SET fee_received=fee_received+$3,version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2`,[c.tenant,inv.case_id,centsToMoney(amountCents)]);
  const moved=await moveRetainer(c,clientId,v.currency,'apply',amountCents,
    {case_id:inv.case_id,document_id:inv.id,payment_id:payment.id,
     note:v.note,idempotency_key:v.idempotency_key});
  const after=(await c.db.query(
    'SELECT outstanding FROM mindcrm.invoice_balances WHERE tenant_id=$1 AND id=$2',
    [c.tenant,inv.id])).rows[0];
  return {...moved,payment,invoice:{id:inv.id,number:inv.number,
    outstanding:after?String(after.outstanding):'0.00'}};
}

export async function retainerStatement(c:Context,clientId:string,query:Record<string,unknown>={}){
  await feeGate(c);
  const client=await getClient(c,clientId);
  const limit=parse(z.coerce.number().int().min(1).max(200),query.limit??100);
  const accounts=(await c.db.query(`SELECT * FROM mindcrm.legal_retainer_accounts
    WHERE tenant_id=$1 AND party_id=$2 ORDER BY currency`,[c.tenant,clientId])).rows;
  const entries=(await c.db.query(`SELECT e.*,d.number invoice_number,
      lc.case_type,lc.case_no,lc.case_year,m.display_name created_by_name
    FROM mindcrm.legal_retainer_entries e
    LEFT JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(e.tenant_id,e.document_id)
    LEFT JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(e.tenant_id,e.case_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(e.tenant_id,e.created_by)
    WHERE e.tenant_id=$1 AND e.party_id=$2
    ORDER BY e.created_at DESC,e.id DESC LIMIT $3`,[c.tenant,clientId,limit])).rows;
  const totals=(await c.db.query(`SELECT currency,
      coalesce(sum(amount) FILTER (WHERE entry_kind='deposit'),0)::numeric(18,2) deposited,
      coalesce(sum(amount) FILTER (WHERE entry_kind='apply'),0)::numeric(18,2) applied,
      coalesce(sum(amount) FILTER (WHERE entry_kind='refund'),0)::numeric(18,2) refunded
    FROM mindcrm.legal_retainer_entries WHERE tenant_id=$1 AND party_id=$2
    GROUP BY currency ORDER BY currency`,[c.tenant,clientId])).rows;
  return {client,accounts,totals,
    entries:entries.map((e:any)=>({...e,
      case_ref:e.case_id?caseRef(e):null}))};
}

// pg returns date columns as JS Date (local midnight); normalize to YYYY-MM-DD.
export function isoDate(value:unknown){
  if(value===null||value===undefined)return null;
  if(value instanceof Date){
    const pad=(n:number)=>String(n).padStart(2,'0');
    return value.getFullYear()+'-'+pad(value.getMonth()+1)+'-'+pad(value.getDate());
  }
  return String(value).slice(0,10);
}

// --------------------------------------------------------------- deadlines
const eventKind=z.enum(['filing','order','judgment','hearing','service','custom']);
const templateBody=z.object({label:text,
  court_system:z.enum(['appellate','high_court','judge_court','tribunal']).nullable().optional(),
  case_type_pattern:text.nullable().optional(),event_kind:eventKind,
  days:z.number().int().min(-3650).max(3650),
  warn_days:z.number().int().min(0).max(365).default(7),
  critical_days:z.number().int().min(0).max(365).default(2),
  active:z.boolean().default(true)}).strict()
  .refine(v=>v.critical_days<=v.warn_days,'critical_days must be <= warn_days');
const generateBody=z.object({event_kind:eventKind,event_date:dateStr,
  include_builtin:z.boolean().default(true)}).strict();
const deadlineBody=z.object({label:text,event_kind:eventKind.default('custom'),
  event_date:dateStr,due_date:dateStr.optional(),days:z.number().int().min(-3650).max(3650).optional(),
  warn_days:z.number().int().min(0).max(365).default(7),
  critical_days:z.number().int().min(0).max(365).default(2),
  note:longText.optional()}).strict()
  .refine(v=>v.critical_days<=v.warn_days,'critical_days must be <= warn_days')
  .refine(v=>v.due_date!==undefined||v.days!==undefined,'due_date or days required');
const deadlineStatusBody=z.object({status:z.enum(['open','done','waived']),
  note:longText.optional()}).strict();

async function getCaseRow(c:Context,caseId:string,lock=false){
  const r=await c.db.query(`SELECT lc.*,p.legal_name client_name,p.email client_email,
      p.phone client_phone,pr.contact_pref
    FROM mindcrm.legal_cases lc
    LEFT JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(lc.tenant_id,lc.party_id)
    LEFT JOIN mindcrm.legal_client_profiles pr
      ON (pr.tenant_id,pr.party_id)=(lc.tenant_id,lc.party_id)
    WHERE lc.tenant_id=$1 AND lc.id=$2${lock?' FOR UPDATE OF lc':''}`,
    [c.tenant,caseId]);
  if(!r.rows[0])throw new NotFoundException('Case not found');
  return r.rows[0];
}
function withEscalation(row:any,today:string){
  return {...row,due_date:isoDate(row.due_date),event_date:isoDate(row.event_date),days_left:daysBetween(today,isoDate(row.due_date)!),
    escalation:row.status==='open'
      ?escalationLevel(isoDate(row.due_date)!,today,row.warn_days,row.critical_days)
      :null};
}

export async function listDeadlineTemplates(c:Context){
  await allow(c,'legal:read');
  const rows=(await c.db.query(`SELECT * FROM mindcrm.legal_deadline_templates
    WHERE tenant_id=$1 ORDER BY active DESC,label`,[c.tenant])).rows;
  return {chamber:rows.map((r:any)=>({...r,source:'chamber'})),
    builtin:BUILTIN_DEADLINE_TEMPLATES,
    note:'Built-in templates are starters; counsel must verify limitation periods.'};
}
export async function createDeadlineTemplate(c:Context,body:unknown){
  await allow(c,'legal:write');const v=parse(templateBody,body);
  const row=(await c.db.query(`INSERT INTO mindcrm.legal_deadline_templates
    (tenant_id,label,court_system,case_type_pattern,event_kind,days,warn_days,
     critical_days,active,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [c.tenant,v.label,v.court_system??null,v.case_type_pattern??null,v.event_kind,
     v.days,v.warn_days,v.critical_days,v.active,c.actor])).rows[0];
  await audit(c,'legal.deadline_template.create','legal_deadline_templates',row.id,
    {label:v.label,event_kind:v.event_kind,days:v.days});
  return {...row,source:'chamber'};
}

// Generate deadline instances for one case event from matching templates.
// Chamber template with the same label overrides the built-in starter.
// Idempotent for chamber templates (unique index); built-ins dedupe on
// label+event_date among open rows.
export async function generateCaseDeadlines(c:Context,caseId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(generateBody,body);
  const kase=await getCaseRow(c,caseId);
  const {today}=await tenantToday(c);
  const chamberRows=(await c.db.query(`SELECT * FROM mindcrm.legal_deadline_templates
    WHERE tenant_id=$1 AND active AND event_kind=$2`,[c.tenant,v.event_kind])).rows;
  const chamber:DeadlineTemplate[]=chamberRows.map((r:any)=>({id:r.id,label:r.label,
    court_system:r.court_system,case_type_pattern:r.case_type_pattern,
    event_kind:r.event_kind,days:r.days,warn_days:r.warn_days,
    critical_days:r.critical_days,source:'chamber'}));
  const overridden=new Set(chamber.map(t=>t.label.toLowerCase()));
  const builtin=v.include_builtin?BUILTIN_DEADLINE_TEMPLATES
    .filter(t=>t.event_kind===v.event_kind&&!overridden.has(t.label.toLowerCase())):[];
  const matching=[...chamber,...builtin]
    .filter(t=>templateMatches(t,kase.court_system,kase.case_type));
  const created:any[]=[],skipped:any[]=[];
  for(const t of matching){
    const due=computeDueDate(v.event_date,t.days);
    let row:any=null;
    if(t.id){
      row=(await c.db.query(`INSERT INTO mindcrm.legal_deadlines
        (tenant_id,case_id,template_id,label,event_kind,event_date,due_date,
         warn_days,critical_days,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT(tenant_id,case_id,template_id,event_date)
          WHERE template_id IS NOT NULL DO NOTHING RETURNING *`,
        [c.tenant,caseId,t.id,t.label,t.event_kind,v.event_date,due,
         t.warn_days,t.critical_days,c.actor])).rows[0];
    }else{
      const existing=(await c.db.query(`SELECT id FROM mindcrm.legal_deadlines
        WHERE tenant_id=$1 AND case_id=$2 AND template_id IS NULL
          AND label=$3 AND event_date=$4 AND status='open'`,
        [c.tenant,caseId,t.label,v.event_date])).rows[0];
      if(!existing)
        row=(await c.db.query(`INSERT INTO mindcrm.legal_deadlines
          (tenant_id,case_id,label,event_kind,event_date,due_date,
           warn_days,critical_days,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
          [c.tenant,caseId,t.label,t.event_kind,v.event_date,due,
           t.warn_days,t.critical_days,c.actor])).rows[0];
    }
    if(row){created.push(withEscalation(row,today));
      await audit(c,'legal.deadline.create','legal_deadlines',row.id,
        {case_id:caseId,label:t.label,event_kind:v.event_kind,
         event_date:v.event_date,due_date:due,source:t.source});}
    else skipped.push({label:t.label,reason:'already generated for this event'});
  }
  return {case:{id:kase.id,ref:caseRef(kase)},event_kind:v.event_kind,
    event_date:v.event_date,created,skipped};
}

export async function createCaseDeadline(c:Context,caseId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(deadlineBody,body);
  const kase=await getCaseRow(c,caseId);
  const {today}=await tenantToday(c);
  const due=v.due_date??computeDueDate(v.event_date,v.days!);
  const row=(await c.db.query(`INSERT INTO mindcrm.legal_deadlines
    (tenant_id,case_id,label,event_kind,event_date,due_date,warn_days,
     critical_days,note,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [c.tenant,caseId,v.label,v.event_kind,v.event_date,due,v.warn_days,
     v.critical_days,v.note??null,c.actor])).rows[0];
  await audit(c,'legal.deadline.create','legal_deadlines',row.id,
    {case_id:caseId,label:v.label,due_date:due,source:'manual'});
  return {case_ref:caseRef(kase),deadline:withEscalation(row,today)};
}

export async function listCaseDeadlines(c:Context,caseId:string){
  await allow(c,'legal:read');
  const kase=await getCaseRow(c,caseId);
  const {today}=await tenantToday(c);
  const rows=(await c.db.query(`SELECT * FROM mindcrm.legal_deadlines
    WHERE tenant_id=$1 AND case_id=$2
    ORDER BY status='open' DESC,due_date,created_at`,[c.tenant,caseId])).rows;
  return {case:{id:kase.id,ref:caseRef(kase)},today,
    deadlines:rows.map((r:any)=>withEscalation(r,today))};
}

export async function updateDeadlineStatus(c:Context,deadlineId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(deadlineStatusBody,body);
  const row=(await c.db.query(`UPDATE mindcrm.legal_deadlines SET status=$3,
      completed_at=CASE WHEN $3='open' THEN NULL ELSE now() END,
      completed_by=CASE WHEN $3='open' THEN NULL ELSE $4::uuid END,
      note=coalesce($5,note),version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 RETURNING *`,
    [c.tenant,deadlineId,v.status,c.actor,v.note??null])).rows[0];
  if(!row)throw new NotFoundException('Deadline not found');
  await audit(c,'legal.deadline.'+v.status,'legal_deadlines',deadlineId,
    {case_id:row.case_id,label:row.label,due_date:isoDate(row.due_date)!});
  const {today}=await tenantToday(c);
  return withEscalation(row,today);
}

// Chamber-wide needs-attention: open deadlines at warn level or worse,
// worst first (overdue, then critical, then warn; earliest due first).
export async function deadlinesNeedingAttention(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');
  const {today}=await tenantToday(c);
  const horizon=parse(z.coerce.number().int().min(0).max(365),query.horizon_days??30);
  const rows=(await c.db.query(`SELECT d.*,lc.case_type,lc.case_no,lc.case_year,
      lc.court_system,lc.court_name,lc.status case_status,
      p.legal_name client_name,m.display_name handler_name
    FROM mindcrm.legal_deadlines d
    JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(d.tenant_id,d.case_id)
    LEFT JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(lc.tenant_id,lc.party_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(lc.tenant_id,lc.responsible_id)
    WHERE d.tenant_id=$1 AND d.status='open' AND lc.status='running'
      AND d.due_date<=$2::date+$3::int
    ORDER BY d.due_date,d.created_at LIMIT 200`,
    [c.tenant,today,horizon])).rows;
  const enriched=rows.map((r:any)=>({...withEscalation(r,today),case_ref:caseRef(r)}))
    .filter((r:any)=>r.escalation!=='ok');
  const rank:Record<string,number>={overdue:0,critical:1,warn:2,ok:3};
  enriched.sort((a:any,b:any)=>rank[a.escalation]-rank[b.escalation]
    ||String(a.due_date).localeCompare(String(b.due_date)));
  return {today,horizon_days:horizon,
    counts:{overdue:enriched.filter((r:any)=>r.escalation==='overdue').length,
      critical:enriched.filter((r:any)=>r.escalation==='critical').length,
      warn:enriched.filter((r:any)=>r.escalation==='warn').length},
    deadlines:enriched};
}

// --------------------------------------------------------- hearing outcome
const outcomeBody=z.object({
  outcome:z.enum(['heard','adjourned','disposed','order']),
  hearing_date:dateStr.optional(),diary_entry_id:uuid.optional(),
  next_date:dateStr.optional(),next_purpose:text.optional(),
  order_type:text.optional(),order_expires_on:dateStr.optional(),
  order_runs_till_next_date:z.boolean().default(false),
  dispose_reason:longText.optional(),note:z.string().trim().min(1).max(1000).optional(),
  notify_client:z.boolean().default(true),
  lang:z.enum(['en','bn']).optional(),
  channel:z.enum(['whatsapp','email','sms']).optional()}).strict()
  .refine(v=>v.outcome!=='adjourned'||v.next_date!==undefined,
    'adjourned requires next_date')
  .refine(v=>v.outcome!=='disposed'||v.next_date===undefined,
    'disposed cannot have next_date')
  .refine(v=>v.outcome!=='order'||v.order_expires_on!==undefined
    ||v.order_runs_till_next_date,'order requires order_expires_on or runs till next date');

export async function recordHearingOutcome(c:Context,caseId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(outcomeBody,body);
  const {today}=await tenantToday(c);
  const kase=await getCaseRow(c,caseId,true);
  if(kase.status!=='running')
    throw new ConflictException('Case is already disposed');
  const hearingDate=v.hearing_date??today;
  if(v.next_date&&v.next_date<hearingDate)
    throw new BadRequestException('next_date cannot be before hearing_date');
  if(v.diary_entry_id){
    const d=(await c.db.query(`SELECT id FROM mindcrm.legal_diary_entries
      WHERE tenant_id=$1 AND id=$2 AND case_id=$3`,
      [c.tenant,v.diary_entry_id,caseId])).rows[0];
    if(!d)throw new NotFoundException('Diary entry not found for this case');
  }
  // 1) Close today's diary entry (given, else the case entry on that date).
  let diaryId=v.diary_entry_id??null;
  if(diaryId)
    await c.db.query(`UPDATE mindcrm.legal_diary_entries
      SET completed=true,version=version+1,updated_at=now()
      WHERE tenant_id=$1 AND id=$2`,[c.tenant,diaryId]);
  else{
    const closed=await c.db.query(`UPDATE mindcrm.legal_diary_entries
      SET completed=true,version=version+1,updated_at=now()
      WHERE tenant_id=$1 AND case_id=$2 AND entry_date=$3 AND NOT completed
      RETURNING id`,[c.tenant,caseId,hearingDate]);
    diaryId=closed.rows[0]?.id??null;
  }
  // 2) Next diary entry + case next date (adjourned/heard/order with date).
  let nextDiary:any=null;
  if(v.next_date){
    nextDiary=(await c.db.query(`INSERT INTO mindcrm.legal_diary_entries
      (tenant_id,case_id,entry_date,source,purpose,court_name,notes)
      VALUES($1,$2,$3,'manual',$4,$5,$6) RETURNING *`,
      [c.tenant,caseId,v.next_date,v.next_purpose??'Hearing',kase.court_name,
       'Set from '+v.outcome+' outcome on '+hearingDate])).rows[0];
    await c.db.query(`UPDATE mindcrm.legal_cases SET next_date=$3,
        next_purpose=coalesce($4,next_purpose),version=version+1,updated_at=now()
      WHERE tenant_id=$1 AND id=$2`,
      [c.tenant,caseId,v.next_date,v.next_purpose??null]);
  }
  // 3) Order relief with expiry.
  let order:any=null;
  if(v.outcome==='order'||v.order_expires_on){
    const expires=v.order_expires_on??v.next_date;
    if(!expires)throw new BadRequestException('order expiry date required');
    order=(await c.db.query(`INSERT INTO mindcrm.legal_orders
      (tenant_id,case_id,order_type,granted_on,expires_on,runs_till_next_date,notes)
      VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [c.tenant,caseId,v.order_type??'Order',hearingDate,expires,
       v.order_runs_till_next_date,v.note??null])).rows[0];
  }
  // 4) Disposal closes the case and clears the next date.
  if(v.outcome==='disposed')
    await c.db.query(`UPDATE mindcrm.legal_cases SET status='disposed',
        disposed_on=$3,dispose_reason=coalesce($4,dispose_reason),
        next_date=NULL,version=version+1,updated_at=now()
      WHERE tenant_id=$1 AND id=$2`,
      [c.tenant,caseId,hearingDate,v.dispose_reason??v.note??null]);
  // 5) Client notification draft (never auto-sent; staff review + send).
  let notification:any=null;
  if(v.notify_client&&kase.party_id&&kase.tell_client){
    const ref=caseRef(kase);
    const message=v.outcome==='disposed'
      ?`Dear ${kase.client_name||'client'}, your case ${ref} was disposed on ${hearingDate}. Please contact our chamber for the next steps.`
      :v.next_date
        ?`Dear ${kase.client_name||'client'}, your case ${ref} was ${v.outcome} on ${hearingDate}. The next date is ${v.next_date}${v.next_purpose?' ('+v.next_purpose+')':''}. Please contact our chamber if you need anything.`
        :`Dear ${kase.client_name||'client'}, update on your case ${ref}: ${v.outcome} on ${hearingDate}. Please contact our chamber for details.`;
    try{
      notification=await createNotification(c,{case_id:caseId,kind:'general',
        lang:v.lang,channel:v.channel,status:'draft',message,
        subject:'Case update — '+ref});
    }catch{notification=null;} // no contact on file: outcome still stands
  }
  // 6) Outcome record + audit activity (case timeline reads audit_events).
  const outcome=(await c.db.query(`INSERT INTO mindcrm.legal_hearing_outcomes
    (tenant_id,case_id,diary_entry_id,hearing_date,outcome,next_date,next_purpose,
     next_diary_entry_id,order_id,notification_id,note,recorded_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [c.tenant,caseId,diaryId,hearingDate,v.outcome,v.next_date??null,
     v.next_purpose??null,nextDiary?.id??null,order?.id??null,
     notification?.id??null,v.note??null,c.actor])).rows[0];
  await audit(c,'legal.hearing.outcome','legal_cases',caseId,
    {outcome_id:outcome.id,outcome:v.outcome,hearing_date:hearingDate,
     next_date:v.next_date??null,next_purpose:v.next_purpose??null,
     order_id:order?.id??null,order_expires_on:order?isoDate(order.expires_on)!:null,
     notification_id:notification?.id??null});
  const updated=await getCaseRow(c,caseId);
  return {outcome,case:{id:updated.id,ref:caseRef(updated),status:updated.status,
      next_date:updated.next_date?isoDate(updated.next_date)!:null,
      next_purpose:updated.next_purpose,disposed_on:updated.disposed_on},
    next_diary_entry:nextDiary,order,
    client_notification_draft:notification};
}

export async function listHearingOutcomes(c:Context,caseId:string){
  await allow(c,'legal:read');
  const kase=await getCaseRow(c,caseId);
  const rows=(await c.db.query(`SELECT o.*,m.display_name recorded_by_name
    FROM mindcrm.legal_hearing_outcomes o
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(o.tenant_id,o.recorded_by)
    WHERE o.tenant_id=$1 AND o.case_id=$2
    ORDER BY o.hearing_date DESC,o.created_at DESC`,[c.tenant,caseId])).rows;
  return {case:{id:kase.id,ref:caseRef(kase)},outcomes:rows};
}

// ------------------------------------------------------------- case health
async function healthForCases(c:Context,caseIds:string[]|null){
  const {today}=await tenantToday(c);
  const fees=await canFees(c);
  const rows=(await c.db.query(`SELECT b.*,
      (SELECT max(x.d) FROM (
        SELECT max(a.created_at)::date d FROM mindcrm.audit_events a
          WHERE a.tenant_id=b.tenant_id AND a.entity_id=b.case_id
        UNION ALL
        SELECT max(n.created_at)::date FROM mindcrm.legal_notifications n
          WHERE n.tenant_id=b.tenant_id AND n.case_id=b.case_id
        UNION ALL
        SELECT max(o.created_at)::date FROM mindcrm.legal_hearing_outcomes o
          WHERE o.tenant_id=b.tenant_id AND o.case_id=b.case_id
      ) x) last_activity_date,
      (SELECT count(*)::int FROM mindcrm.legal_deadlines d
        WHERE d.tenant_id=b.tenant_id AND d.case_id=b.case_id
          AND d.status='open' AND d.due_date<$2::date) deadlines_overdue
    FROM mindcrm.legal_case_board b
    WHERE b.tenant_id=$1 ${caseIds?'AND b.case_id=ANY($3::uuid[])':"AND b.status='running'"}
    ORDER BY b.next_date NULLS FIRST,b.created_at`,
    caseIds?[c.tenant,today,caseIds]:[c.tenant,today])).rows;
  return rows.map((r:any)=>{
    const health=caseHealthScore({
      status:r.status,docs_missing:r.docs_missing,docs_total:r.docs_total,
      next_date:r.next_date?isoDate(r.next_date)!:null,today,
      fee_due_cents:moneyToCents(String(r.fee_due)),
      fee_agreed_cents:moneyToCents(String(r.fee_agreed)),
      fees_visible:fees,
      last_activity_date:r.last_activity_date
        ?isoDate(r.last_activity_date)!:null,
      open_deadlines_overdue:r.deadlines_overdue,
      order_expiring_days:r.next_order_expiry
        ?daysBetween(today,isoDate(r.next_order_expiry)!):null,
      handler_assigned:Boolean(r.handler_id)});
    const out:any={case_id:r.case_id,case_ref:caseRef(r),client_id:r.client_id,
      client_name:r.client_name,handler_name:r.handler_name,status:r.status,
      next_date:r.next_date?isoDate(r.next_date)!:null,
      docs_missing:r.docs_missing,health};
    if(fees)out.fee_due=String(r.fee_due);
    return out;
  });
}
export async function caseHealth(c:Context,caseId:string){
  await allow(c,'legal:read');
  await getCaseRow(c,caseId);
  const [row]=await healthForCases(c,[caseId]);
  return row;
}
// Worst-first chamber list so the owner sees what needs attention today.
export async function chamberCaseHealth(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');
  const limit=parse(z.coerce.number().int().min(1).max(200),query.limit??100);
  const rows=await healthForCases(c,null);
  rows.sort((a,b)=>a.health.score-b.health.score);
  return {cases:rows.slice(0,limit),
    counts:{critical:rows.filter(r=>r.health.grade==='critical').length,
      at_risk:rows.filter(r=>r.health.grade==='at_risk').length,
      watch:rows.filter(r=>r.health.grade==='watch').length,
      healthy:rows.filter(r=>r.health.grade==='healthy').length}};
}
