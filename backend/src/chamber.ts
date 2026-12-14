import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';

// Chamber operations: one-view case board, document checklist, client
// notifications (WhatsApp/email/SMS outbox + deep links), reminders due,
// case activity timeline and handler handover. Permissions mirror legal.ts:
// legal:read / legal:write, legal:fees gates fee figures. Routes are NOT
// registered here (main.ts is owned elsewhere); see CHAMBER_OPS.md for the
// exact route table to add.
const text=z.string().trim().min(1).max(250), longText=z.string().trim().min(1).max(500);
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(x=>!Number.isNaN(Date.parse(x+'T00:00:00Z')),'Valid date required');
async function canFees(c:Context){try{await allow(c,'legal:fees');return true;}catch{return false;}}
function stripFees<T extends Record<string,unknown>>(row:T,fees:boolean):T{
  if(fees)return row;const copy={...row};
  delete copy.fee_agreed;delete copy.fee_received;delete copy.fee_due;return copy;
}
function paging(query:Record<string,unknown>){
  return {limit:parse(z.coerce.number().int().min(1).max(200),query.limit??100),
          offset:parse(z.coerce.number().int().min(0).max(100000),query.offset??0)};
}
async function tenantDates(c:Context){
  const r=await c.db.query(`SELECT (now() AT TIME ZONE timezone)::date::text today,
    ((now() AT TIME ZONE timezone)::date+1)::text tomorrow,legal_name chamber
    FROM mindcrm.tenants WHERE id=$1`,[c.tenant]);
  return r.rows[0] as {today:string;tomorrow:string;chamber:string};
}
export function caseRef(k:{case_type:string;case_no:string;case_year:number}){
  return `${k.case_type} ${k.case_no}/${k.case_year}`;
}

// ------------------------------------------------------------- templates
export type NotifyKind='hearing'|'payment'|'document'|'general'|'handover';
export interface TemplateVars{client?:string;caseRef?:string;court?:string;date?:string;
  purpose?:string;amount?:string;currency?:string;docs?:string;handler?:string;chamber?:string;message?:string}
const TEMPLATES:Record<NotifyKind,Record<'en'|'bn',(v:TemplateVars)=>string>>={
  hearing:{
    en:v=>`Dear ${v.client||'client'}, your case ${v.caseRef||''} is listed on ${v.date||''}${v.court?' at '+v.court:''}${v.purpose?' ('+v.purpose+')':''}. Please contact ${v.chamber||'our chamber'} if you need anything.`,
    bn:v=>`প্রিয় ${v.client||'মক্কেল'}, আপনার মামলা ${v.caseRef||''} আগামী ${v.date||''} তারিখে${v.court?' '+v.court+'-এ':''} শুনানির জন্য তালিকাভুক্ত হয়েছে${v.purpose?' ('+v.purpose+')':''}। প্রয়োজনে ${v.chamber||'আমাদের চেম্বারে'} যোগাযোগ করুন।`},
  payment:{
    en:v=>`Dear ${v.client||'client'}, a fee of ${v.currency||'BDT'} ${v.amount||''} is due for your case ${v.caseRef||''}. Please arrange payment or contact ${v.chamber||'our chamber'}. Thank you.`,
    bn:v=>`প্রিয় ${v.client||'মক্কেল'}, আপনার মামলা ${v.caseRef||''}-এর জন্য ${v.currency||'BDT'} ${v.amount||''} ফি বকেয়া আছে। অনুগ্রহ করে পরিশোধের ব্যবস্থা করুন অথবা ${v.chamber||'আমাদের চেম্বারে'} যোগাযোগ করুন। ধন্যবাদ।`},
  document:{
    en:v=>`Dear ${v.client||'client'}, we still need the following documents for your case ${v.caseRef||''}: ${v.docs||''}. Please send them to ${v.chamber||'our chamber'} at your earliest convenience.`,
    bn:v=>`প্রিয় ${v.client||'মক্কেল'}, আপনার মামলা ${v.caseRef||''}-এর জন্য নিম্নোক্ত কাগজপত্র এখনো প্রয়োজন: ${v.docs||''}। অনুগ্রহ করে দ্রুত ${v.chamber||'আমাদের চেম্বারে'} পাঠান।`},
  handover:{
    en:v=>`Dear ${v.client||'client'}, your case ${v.caseRef||''} will now be handled by ${v.handler||'our team'} at ${v.chamber||'our chamber'}. Your next date remains ${v.date||'unchanged'}. Please contact us for anything.`,
    bn:v=>`প্রিয় ${v.client||'মক্কেল'}, আপনার মামলা ${v.caseRef||''} এখন থেকে ${v.chamber||'আমাদের চেম্বারের'} ${v.handler||'আমাদের টিম'} দেখবেন। আপনার পরবর্তী তারিখ ${v.date||'অপরিবর্তিত'} থাকবে। যেকোনো প্রয়োজনে যোগাযোগ করুন।`},
  general:{
    en:v=>v.message||`Dear ${v.client||'client'}, update on your case ${v.caseRef||''} from ${v.chamber||'our chamber'}.`,
    bn:v=>v.message||`প্রিয় ${v.client||'মক্কেল'}, আপনার মামলা ${v.caseRef||''} সম্পর্কে ${v.chamber||'আমাদের চেম্বার'} থেকে আপডেট।`}
};
export function renderTemplate(kind:NotifyKind,lang:'en'|'bn',vars:TemplateVars){
  return TEMPLATES[kind][lang](vars).replace(/\s+/g,' ').trim();
}
// Deep links so staff can send from their own WhatsApp/mail/SMS app today,
// before any provider (WhatsApp Business API / SMS gateway / SMTP) is wired.
export function normalizePhone(raw:string){
  let d=raw.replace(/[^\d+]/g,'');
  if(d.startsWith('+'))d=d.slice(1);
  else if(d.startsWith('00'))d=d.slice(2);
  else if(d.startsWith('0'))d='880'+d.slice(1); // Bangladesh local -> international
  return d;
}
export function waLink(phone:string,body:string){
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(body)}`;
}
export function mailtoLink(email:string,subject:string,body:string){
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
export function smsLink(phone:string,body:string){
  return `sms:+${normalizePhone(phone)}?&body=${encodeURIComponent(body)}`;
}
export function sendLink(channel:'whatsapp'|'email'|'sms',recipient:string,subject:string|null,body:string){
  if(channel==='whatsapp')return waLink(recipient,body);
  if(channel==='sms')return smsLink(recipient,body);
  return mailtoLink(recipient,subject||'Case update',body);
}

// ------------------------------------------------------------- one view
export async function caseBoard(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');const {limit,offset}=paging(query);const fees=await canFees(c);
  const params:unknown[]=[c.tenant];const where:string[]=[];
  if(query.status){params.push(parse(z.enum(['running','disposed']),query.status));where.push('status=$'+params.length);}
  if(query.court_system){params.push(parse(z.enum(['appellate','high_court','judge_court','tribunal']),query.court_system));where.push('court_system=$'+params.length);}
  if(query.handler_id){params.push(parse(uuid,query.handler_id));where.push('handler_id=$'+params.length);}
  if(query.client_id){params.push(parse(uuid,query.client_id));where.push('client_id=$'+params.length);}
  if(query.q){params.push('%'+String(query.q).toLowerCase()+'%');
    where.push(`(lower(coalesce(client_name,'')) LIKE $${params.length} OR lower(party_a) LIKE $${params.length}
      OR lower(coalesce(party_b,'')) LIKE $${params.length} OR lower(case_no) LIKE $${params.length}
      OR lower(coalesce(file_no,'')) LIKE $${params.length} OR lower(coalesce(file_place,'')) LIKE $${params.length}
      OR lower(coalesce(handler_name,'')) LIKE $${params.length})`);}
  params.push(limit,offset);
  const r=await c.db.query(`SELECT * FROM mindcrm.legal_case_board WHERE tenant_id=$1`+
    (where.length?' AND '+where.join(' AND '):'')+
    ` ORDER BY (status='disposed'),next_date NULLS LAST,created_at
      LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  return r.rows.map((x:any)=>stripFees(x,fees));
}
export async function clientBoard(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');const {limit,offset}=paging(query);const fees=await canFees(c);
  const r=await c.db.query(`SELECT p.id client_id,p.legal_name client_name,p.phone,p.email,
    pr.client_type,pr.contact_pref,pr.referred_by,
    count(b.case_id)::int cases,
    count(b.case_id) FILTER (WHERE b.status='running')::int running_cases,
    min(b.next_date) FILTER (WHERE b.status='running') next_hearing,
    COALESCE(sum(b.fee_due),0) fee_due,
    COALESCE(sum(b.docs_missing),0)::int docs_missing,
    COALESCE(jsonb_agg(jsonb_build_object('case_id',b.case_id,'case_ref',
      b.case_type||' '||b.case_no||'/'||b.case_year,'court_system',b.court_system,
      'handler',b.handler_name,'next_date',b.next_date,'next_purpose',b.next_purpose,
      'file_no',b.file_no,'file_place',b.file_place,'next_action',b.next_action,
      'fee_due',b.fee_due,'docs_missing',b.docs_missing) ORDER BY b.next_date NULLS LAST)
      FILTER (WHERE b.case_id IS NOT NULL),'[]'::jsonb) case_list
    FROM mindcrm.parties p
    JOIN mindcrm.legal_client_profiles pr ON pr.tenant_id=p.tenant_id AND pr.party_id=p.id
    LEFT JOIN mindcrm.legal_case_board b ON b.tenant_id=p.tenant_id AND b.client_id=p.id
    WHERE p.tenant_id=$1
    GROUP BY p.id,p.legal_name,p.phone,p.email,pr.client_type,pr.contact_pref,pr.referred_by
    ORDER BY p.legal_name LIMIT $2 OFFSET $3`,[c.tenant,limit,offset]);
  return r.rows.map((x:any)=>{const row=stripFees(x,fees);
    if(!fees&&Array.isArray(row.case_list))row.case_list=row.case_list.map((k:any)=>stripFees(k,false));
    return row;});
}

// ---------------------------------------------------------- next action
const nextActionBody=z.object({next_action:longText.nullable(),next_action_due:dateStr.nullable().optional()}).strict();
export async function setNextAction(c:Context,caseId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(nextActionBody,body);
  const r=await c.db.query(`UPDATE mindcrm.legal_cases SET next_action=$3,next_action_due=$4,
    version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2
    RETURNING id,next_action,next_action_due,version`,[c.tenant,caseId,v.next_action,v.next_action_due??null]);
  if(!r.rows[0])throw new NotFoundException('Case not found');
  await audit(c,'legal.case.next_action','legal_cases',caseId,{next_action:v.next_action,next_action_due:v.next_action_due??null});
  return r.rows[0];
}

// ------------------------------------------------------------- checklist
export const DEFAULT_CHECKLIST=['Vakalatnama','Plaint / petition copy','NID copy of client',
  'Supporting documents / annexures','Court fee receipt','Previous order copy'];
export async function listChecklist(c:Context,caseId:string){
  await allow(c,'legal:read');
  const r=await c.db.query(`SELECT * FROM mindcrm.legal_document_checklist
    WHERE tenant_id=$1 AND case_id=$2 ORDER BY sort_order,created_at`,[c.tenant,caseId]);
  return r.rows;
}
export async function seedChecklist(c:Context,caseId:string,labels?:string[]){
  await allow(c,'legal:write');
  const items=(labels&&labels.length?labels:DEFAULT_CHECKLIST).slice(0,50);
  let inserted=0;
  for(let i=0;i<items.length;i++){
    const r=await c.db.query(`INSERT INTO mindcrm.legal_document_checklist
      (tenant_id,case_id,label,sort_order,updated_by) VALUES($1,$2,$3,$4,$5)
      ON CONFLICT(tenant_id,case_id,label) DO NOTHING`,
      [c.tenant,caseId,parse(text,items[i]),i,c.actor]);
    inserted+=r.rowCount||0;
  }
  if(inserted)await audit(c,'legal.checklist.seed','legal_cases',caseId,{inserted});
  return {inserted,items:await listChecklist(c,caseId)};
}
const checklistBody=z.object({label:text,required:z.boolean().optional(),
  status:z.enum(['missing','received','na']).optional(),notes:z.string().max(2000).nullable().optional()}).strict();
export async function addChecklistItem(c:Context,caseId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(checklistBody,body);
  const r=await c.db.query(`INSERT INTO mindcrm.legal_document_checklist
    (tenant_id,case_id,label,required,status,received_at,notes,updated_by)
    VALUES($1,$2,$3,coalesce($4,true),coalesce($5,'missing'),
      CASE WHEN $5='received' THEN now() END,$6,$7) RETURNING *`,
    [c.tenant,caseId,v.label,v.required??null,v.status??null,v.notes??null,c.actor]);
  await audit(c,'legal.checklist.add','legal_cases',caseId,{label:v.label});
  return r.rows[0];
}
const checklistPatch=z.object({status:z.enum(['missing','received','na']).optional(),
  required:z.boolean().optional(),document_id:uuid.nullable().optional(),
  notes:z.string().max(2000).nullable().optional()}).strict();
export async function updateChecklistItem(c:Context,itemId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(checklistPatch,body);
  const r=await c.db.query(`UPDATE mindcrm.legal_document_checklist SET
    status=coalesce($3,status),required=coalesce($4,required),
    document_id=CASE WHEN $5::boolean THEN $6::uuid ELSE document_id END,
    notes=CASE WHEN $7::boolean THEN $8 ELSE notes END,
    received_at=CASE WHEN $3='received' THEN now() WHEN $3 IN ('missing','na') THEN NULL ELSE received_at END,
    updated_by=$9,version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 RETURNING *`,
    [c.tenant,itemId,v.status??null,v.required??null,'document_id' in v,v.document_id??null,
     'notes' in v,v.notes??null,c.actor]);
  if(!r.rows[0])throw new NotFoundException('Checklist item not found');
  await audit(c,'legal.checklist.update','legal_cases',r.rows[0].case_id,
    {item:itemId,label:r.rows[0].label,status:r.rows[0].status});
  return r.rows[0];
}

// ---------------------------------------------------------- notifications
const notifyBody=z.object({
  party_id:uuid.optional(),case_id:uuid.optional(),
  channel:z.enum(['whatsapp','email','sms']).optional(),
  kind:z.enum(['hearing','payment','document','general','handover']).optional(),
  lang:z.enum(['en','bn']).optional(),
  recipient:text.optional(),subject:text.nullable().optional(),
  body:z.string().trim().min(1).max(4000).optional(),message:z.string().trim().min(1).max(4000).optional(),
  status:z.enum(['draft','queued']).optional(),
  scheduled_for:z.string().datetime().nullable().optional()}).strict();
async function caseContext(c:Context,caseId:string){
  const r=await c.db.query(`SELECT * FROM mindcrm.legal_case_board WHERE tenant_id=$1 AND case_id=$2`,[c.tenant,caseId]);
  return r.rows[0]||null;
}
export async function createNotification(c:Context,body:unknown){
  await allow(c,'legal:write');const v=parse(notifyBody,body);
  if(!v.party_id&&!v.case_id)throw new BadRequestException('party_id or case_id required');
  const {chamber}=await tenantDates(c);
  const board=v.case_id?await caseContext(c,v.case_id):null;
  if(v.case_id&&!board)throw new NotFoundException('Case not found');
  const partyId=v.party_id||board?.client_id||null;
  let clientName=board?.client_name||null,phone=board?.client_phone||null,
      email=board?.client_email||null,pref=board?.contact_pref||null;
  if(partyId&&!board){
    const p=(await c.db.query(`SELECT p.legal_name,p.phone,p.email,pr.contact_pref
      FROM mindcrm.parties p LEFT JOIN mindcrm.legal_client_profiles pr
        ON pr.tenant_id=p.tenant_id AND pr.party_id=p.id
      WHERE p.tenant_id=$1 AND p.id=$2`,[c.tenant,partyId])).rows[0];
    if(!p)throw new NotFoundException('Client not found');
    clientName=p.legal_name;phone=p.phone;email=p.email;pref=p.contact_pref;
  }
  const kind=v.kind||'general',lang=v.lang||'en';
  if(kind==='payment')await allow(c,'legal:fees');
  const channel=v.channel||(pref==='email'?'email':pref==='whatsapp'?'whatsapp':'sms');
  const recipient=v.recipient||(channel==='email'?email:phone);
  if(!recipient)throw new BadRequestException(`No ${channel==='email'?'email':'phone'} on file for this client; pass recipient`);
  let docs:string|undefined;
  if(kind==='document'&&v.case_id){
    const d=await c.db.query(`SELECT label FROM mindcrm.legal_document_checklist
      WHERE tenant_id=$1 AND case_id=$2 AND required AND status='missing' ORDER BY sort_order`,[c.tenant,v.case_id]);
    docs=d.rows.map((x:any)=>x.label).join(', ')||undefined;
  }
  const bodyText=v.body||renderTemplate(kind,lang,{client:clientName||undefined,
    caseRef:board?caseRef(board):undefined,court:board?.court_name||undefined,
    date:board?.next_date?String(board.next_date).slice(0,10):undefined,
    purpose:board?.next_purpose||undefined,
    amount:kind==='payment'&&board?String(board.fee_due):undefined,currency:board?.currency,
    docs,handler:board?.handler_name||undefined,chamber,message:v.message});
  const subject=v.subject??(channel==='email'?`Case update${board?' — '+caseRef(board):''}`:null);
  const r=await c.db.query(`INSERT INTO mindcrm.legal_notifications
    (tenant_id,party_id,case_id,channel,kind,lang,recipient,subject,body,status,scheduled_for,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,coalesce($10,'queued'),$11,$12) RETURNING *`,
    [c.tenant,partyId,v.case_id??null,channel,kind,lang,recipient,subject,bodyText,
     v.status??null,v.scheduled_for??null,c.actor]);
  const row=r.rows[0];
  await audit(c,'legal.notification.create','legal_cases',v.case_id||partyId!,
    {notification:row.id,channel,kind,status:row.status});
  return {...row,send_link:sendLink(channel,recipient,subject,bodyText)};
}
export async function listNotifications(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const params:unknown[]=[c.tenant];const where:string[]=[];
  for(const [key,col] of [['status','status'],['channel','channel'],['kind','kind']] as const)
    if(query[key]){params.push(String(query[key]));where.push(col+'=$'+params.length);}
  if(query.case_id){params.push(parse(uuid,query.case_id));where.push('case_id=$'+params.length);}
  if(query.party_id){params.push(parse(uuid,query.party_id));where.push('party_id=$'+params.length);}
  params.push(limit,offset);
  const r=await c.db.query(`SELECT n.*,m.display_name created_by_name,p.legal_name client_name
    FROM mindcrm.legal_notifications n
    LEFT JOIN mindcrm.members m ON m.tenant_id=n.tenant_id AND m.id=n.created_by
    LEFT JOIN mindcrm.parties p ON p.tenant_id=n.tenant_id AND p.id=n.party_id
    WHERE n.tenant_id=$1`+(where.length?' AND '+where.map(w=>'n.'+w).join(' AND '):'')+
    ` ORDER BY n.created_at DESC LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  return r.rows.map((x:any)=>({...x,send_link:sendLink(x.channel,x.recipient,x.subject,x.body)}));
}
const markBody=z.object({status:z.enum(['queued','sent','failed']),
  provider_ref:text.nullable().optional(),error:z.string().max(1000).nullable().optional()}).strict();
export async function markNotification(c:Context,id:string,body:unknown){
  await allow(c,'legal:write');const v=parse(markBody,body);
  const r=await c.db.query(`UPDATE mindcrm.legal_notifications SET status=$3,
    provider_ref=coalesce($4,provider_ref),error=$5,
    attempt_count=attempt_count+(CASE WHEN $3 IN ('sent','failed') THEN 1 ELSE 0 END),
    sent_at=CASE WHEN $3='sent' THEN now() ELSE sent_at END,
    version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING *`,
    [c.tenant,id,v.status,v.provider_ref??null,v.error??null]);
  if(!r.rows[0])throw new NotFoundException('Notification not found');
  await audit(c,'legal.notification.'+v.status,'legal_cases',r.rows[0].case_id||r.rows[0].party_id,
    {notification:id,channel:r.rows[0].channel});
  return r.rows[0];
}

// ------------------------------------------------------------- reminders
export async function remindersDue(c:Context){
  await allow(c,'legal:read');const fees=await canFees(c);
  const {today,tomorrow}=await tenantDates(c);
  const hearings=await c.db.query(`SELECT * FROM mindcrm.legal_case_board
    WHERE tenant_id=$1 AND status='running' AND tell_client AND next_date IN ($2::date,$3::date)
    ORDER BY next_date,court_name NULLS LAST`,[c.tenant,today,tomorrow]);
  const payments=fees?await c.db.query(`SELECT * FROM mindcrm.legal_case_board
    WHERE tenant_id=$1 AND status='running' AND fee_due>0
    ORDER BY fee_due DESC LIMIT 100`,[c.tenant]):{rows:[]};
  const orders=await c.db.query(`SELECT o.*,lc.case_type,lc.case_no,lc.case_year,
    p.legal_name client_name,m.display_name handler_name
    FROM mindcrm.legal_orders o
    JOIN mindcrm.legal_cases lc ON lc.tenant_id=o.tenant_id AND lc.id=o.case_id
    LEFT JOIN mindcrm.parties p ON p.tenant_id=lc.tenant_id AND p.id=lc.party_id
    LEFT JOIN mindcrm.members m ON m.tenant_id=lc.tenant_id AND m.id=lc.responsible_id
    WHERE o.tenant_id=$1 AND o.status='active' AND o.expires_on<=$2::date+3
    ORDER BY o.expires_on`,[c.tenant,today]);
  const docs=await c.db.query(`SELECT * FROM mindcrm.legal_case_board
    WHERE tenant_id=$1 AND status='running' AND docs_missing>0 ORDER BY next_date NULLS LAST LIMIT 100`,[c.tenant]);
  const actions=await c.db.query(`SELECT * FROM mindcrm.legal_case_board
    WHERE tenant_id=$1 AND status='running' AND next_action IS NOT NULL
      AND (next_action_due IS NULL OR next_action_due<=$2::date+1)
    ORDER BY next_action_due NULLS LAST`,[c.tenant,today]);
  const strip=(rows:any[])=>rows.map(x=>stripFees(x,fees));
  return {today,tomorrow,hearings:strip(hearings.rows),payments_due:strip(payments.rows),
    orders_expiring:orders.rows,documents_missing:strip(docs.rows),next_actions:strip(actions.rows)};
}
// Queue tomorrow's hearing reminders in one call (idempotent per day: skips a
// case that already has a hearing notification created today).
export async function queueHearingReminders(c:Context,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({lang:z.enum(['en','bn']).optional(),
    channel:z.enum(['whatsapp','email','sms']).optional()}).strict(),body??{});
  const {tomorrow}=await tenantDates(c);
  const due=await c.db.query(`SELECT b.* FROM mindcrm.legal_case_board b
    WHERE b.tenant_id=$1 AND b.status='running' AND b.tell_client AND b.next_date=$2::date
      AND NOT EXISTS(SELECT 1 FROM mindcrm.legal_notifications n
        WHERE n.tenant_id=b.tenant_id AND n.case_id=b.case_id AND n.kind='hearing'
          AND n.created_at>=date_trunc('day',now()))`,[c.tenant,tomorrow]);
  const created:any[]=[],skipped:any[]=[];
  for(const row of due.rows){
    try{created.push(await createNotification(c,{case_id:row.case_id,kind:'hearing',
      lang:v.lang,channel:v.channel}));}
    catch(e:any){skipped.push({case_id:row.case_id,reason:e?.message||'failed'});}
  }
  return {date:tomorrow,created:created.length,skipped,notifications:created};
}

// -------------------------------------------------------------- handover
const handoverBody=z.object({to_member_id:uuid,reason:longText.optional(),
  notify_client:z.boolean().optional(),lang:z.enum(['en','bn']).optional(),
  next_action:longText.nullable().optional(),next_action_due:dateStr.nullable().optional()}).strict();
export async function handoverCase(c:Context,caseId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(handoverBody,body);
  const board=await caseContext(c,caseId);
  if(!board)throw new NotFoundException('Case not found');
  const member=(await c.db.query(`SELECT id,display_name FROM mindcrm.members
    WHERE tenant_id=$1 AND id=$2 AND active`,[c.tenant,v.to_member_id])).rows[0];
  if(!member)throw new NotFoundException('Team member not found or inactive');
  if(board.handler_id===v.to_member_id)throw new ConflictException('Case is already handled by this member');
  await c.db.query(`UPDATE mindcrm.legal_cases SET responsible_id=$3,
    next_action=CASE WHEN $4::boolean THEN $5 ELSE next_action END,
    next_action_due=CASE WHEN $6::boolean THEN $7::date ELSE next_action_due END,
    version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2`,
    [c.tenant,caseId,v.to_member_id,'next_action' in v,v.next_action??null,
     'next_action_due' in v,v.next_action_due??null]);
  await audit(c,'legal.case.handover','legal_cases',caseId,
    {from:board.handler_id,from_name:board.handler_name,to:v.to_member_id,
     to_name:member.display_name,reason:v.reason||null});
  let notification=null;
  if(v.notify_client!==false&&board.client_id&&board.tell_client){
    try{notification=await createNotification(c,{case_id:caseId,kind:'handover',
      lang:v.lang,status:'draft'});}
    catch{notification=null;} // no contact on file: handover still stands
  }
  return {case:await caseContext(c,caseId),from:board.handler_name,to:member.display_name,
    client_notification_draft:notification};
}

// -------------------------------------------------------------- timeline
export async function caseTimeline(c:Context,caseId:string,query:Record<string,unknown>){
  await allow(c,'legal:read');const {limit}=paging(query);
  const board=await caseContext(c,caseId);
  if(!board)throw new NotFoundException('Case not found');
  const r=await c.db.query(`
    SELECT created_at,actor,action,detail FROM (
      SELECT a.created_at,m.display_name actor,a.action,
        a.after_data::text detail
      FROM mindcrm.audit_events a
      LEFT JOIN mindcrm.members m ON m.tenant_id=a.tenant_id AND m.id=a.actor_id
      WHERE a.tenant_id=$1 AND a.entity_id=$2
      UNION ALL
      SELECT n.created_at,m.display_name,'notification.'||n.kind||'.'||n.status,
        n.channel||' to '||n.recipient||': '||left(n.body,200)
      FROM mindcrm.legal_notifications n
      LEFT JOIN mindcrm.members m ON m.tenant_id=n.tenant_id AND m.id=n.created_by
      WHERE n.tenant_id=$1 AND n.case_id=$2
      UNION ALL
      SELECT (d.entry_date::timestamp),NULL,'diary.'||d.source,
        coalesce(d.purpose,'Hearing')||coalesce(' at '||d.court_name,'')
      FROM mindcrm.legal_diary_entries d
      WHERE d.tenant_id=$1 AND d.case_id=$2
      UNION ALL
      SELECT dc.updated_at,m.display_name,'checklist.'||dc.status,dc.label
      FROM mindcrm.legal_document_checklist dc
      LEFT JOIN mindcrm.members m ON m.tenant_id=dc.tenant_id AND m.id=dc.updated_by
      WHERE dc.tenant_id=$1 AND dc.case_id=$2
    ) t ORDER BY created_at DESC LIMIT $3`,[c.tenant,caseId,limit]);
  return {case:stripFees(board,await canFees(c)),timeline:r.rows};
}
export async function handlerLoad(c:Context){
  await allow(c,'legal:read');
  const r=await c.db.query(`SELECT m.id member_id,m.display_name,m.active,
    count(b.case_id) FILTER (WHERE b.status='running')::int running_cases,
    count(b.case_id) FILTER (WHERE b.status='running' AND b.next_date<=current_date+1)::int hearings_soon,
    COALESCE(sum(b.docs_missing) FILTER (WHERE b.status='running'),0)::int docs_missing
    FROM mindcrm.members m
    LEFT JOIN mindcrm.legal_case_board b ON b.tenant_id=m.tenant_id AND b.handler_id=m.id
    WHERE m.tenant_id=$1 GROUP BY m.id,m.display_name,m.active
    ORDER BY running_cases DESC,m.display_name`,[c.tenant]);
  const unassigned=await c.db.query(`SELECT count(*)::int n FROM mindcrm.legal_case_board
    WHERE tenant_id=$1 AND status='running' AND handler_id IS NULL`,[c.tenant]);
  return {members:r.rows,unassigned_running:unassigned.rows[0].n};
}
