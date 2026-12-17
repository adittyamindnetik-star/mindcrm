import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {createHash,createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';

// Client requirements round (migration 041). "Counsel" is the UI label for
// responsible_id on legal_cases/legal_matters — no rename, same column.
// Routes are NOT registered here; see CLIENT_REQUIREMENTS.md.
const text=z.string().trim().min(1).max(250);
const note=z.string().trim().min(1).max(1000).nullable().optional();
const money=z.string().regex(/^\d{1,12}(\.\d{1,2})?$/);
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(x=>!Number.isNaN(Date.parse(x+'T00:00:00Z')),'Valid date required');
const currency=z.string().regex(/^[A-Z]{3}$/).default('BDT');
async function canFees(c:Context){try{await allow(c,'legal:fees');return true;}catch{return false;}}
async function feeGate(c:Context,write=false){
  if(write)await allow(c,'legal:write');await allow(c,'legal:fees');
}
function paging(q:Record<string,unknown>){
  return {limit:parse(z.coerce.number().int().min(1).max(200),q.limit??100),
    offset:parse(z.coerce.number().int().min(0).max(100000),q.offset??0)};
}

// ---------------------------------------------------------------- pure bits
export function expenseTotals(rows:{amount:string;billable:boolean;reimbursed:boolean;status:string}[]){
  let total=0,billable=0,due=0;
  for(const r of rows){
    if(r.status!=='recorded')continue;
    const cents=Math.round(Number(r.amount)*100);
    total+=cents;if(r.billable){billable+=cents;if(!r.reimbursed)due+=cents;}
  }
  const fmt=(n:number)=>Math.floor(n/100)+'.'+String(n%100).padStart(2,'0');
  return {total:fmt(total),billable:fmt(billable),due:fmt(due),count:rows.filter(r=>r.status==='recorded').length};
}
export function verifyGatewaySignature(payload:string,signature:string,secret:string){
  if(!payload||!signature||!secret)return false;
  const expected=createHmac('sha256',secret).update(payload).digest('hex');
  const a=Buffer.from(expected),b=Buffer.from(signature.trim().toLowerCase());
  return a.length===b.length&&timingSafeEqual(a,b);
}
export function buildGatewayInitiation(provider:string,tranId:string,amount:string,currencyCode:string){
  // No credentials here: the host injects store id/password from env when it
  // actually calls the provider. Manual = cash/bank/cheque fallback.
  if(provider==='manual')return {provider,tran_id:tranId,amount,currency:currencyCode,
    action:'manual',methods:['cash','bank','cheque']};
  if(provider==='sslcommerz')return {provider,tran_id:tranId,amount,currency:currencyCode,
    action:'redirect',endpoint:'https://securepay.sslcommerz.com/gwprocess/v4/api.php',
    env:['SSLCOMMERZ_STORE_ID','SSLCOMMERZ_STORE_PASSWORD','SSLCOMMERZ_WEBHOOK_SECRET']};
  if(provider==='bkash')return {provider,tran_id:tranId,amount,currency:currencyCode,
    action:'redirect',endpoint:'https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout/create',
    env:['BKASH_APP_KEY','BKASH_APP_SECRET','BKASH_USERNAME','BKASH_PASSWORD','BKASH_WEBHOOK_SECRET']};
  if(provider==='card')return {provider,tran_id:tranId,amount,currency:currencyCode,
    action:'redirect',endpoint:null,env:['CARD_GATEWAY_KEY','CARD_GATEWAY_WEBHOOK_SECRET']};
  throw new BadRequestException('Unknown payment provider: '+provider);
}
export interface FileSummaryInput{
  caseRef:string;client:string;counsel:string|null;category:string;status:string;
  nextDate:string|null;nextPurpose:string|null;nextAction:string|null;
  workDone:string[];docsReady:string[];docsMissing:string[];
  deadlines:{label:string;dueDate:string;status:string}[];
  feeDue:string|null;lastActivity:string|null;
}
export function buildFileSummary(input:FileSummaryInput){
  // Deterministic "AI summary": generated from chamber records only, never
  // invented. Label it as such wherever it is shown.
  const risks:string[]=[];
  if(input.docsMissing.length)risks.push(input.docsMissing.length+' document(s) missing: '+input.docsMissing.join(', '));
  if(!input.nextDate&&input.status==='running')risks.push('No next hearing date set');
  if(!input.counsel)risks.push('No counsel assigned');
  const overdue=input.deadlines.filter(d=>d.status==='open'&&d.dueDate<new Date().toISOString().slice(0,10));
  if(overdue.length)risks.push(overdue.length+' deadline(s) overdue: '+overdue.map(d=>d.label).join(', '));
  if(input.feeDue&&Number(input.feeDue)>0)risks.push('Fee due '+input.feeDue);
  const next:string[]=[];
  if(input.nextAction)next.push(input.nextAction);
  if(input.nextDate)next.push('Hearing '+input.nextDate+(input.nextPurpose?' — '+input.nextPurpose:''));
  for(const d of input.deadlines.filter(d=>d.status==='open').slice(0,3))
    next.push('Deadline: '+d.label+' by '+d.dueDate);
  if(input.docsMissing.length)next.push('Collect: '+input.docsMissing.join(', '));
  return {
    case_ref:input.caseRef,client:input.client,counsel:input.counsel,
    category:input.category,status:input.status,
    work_done:input.workDone,docs_ready:input.docsReady,docs_missing:input.docsMissing,
    next_steps:next,risks,last_activity:input.lastActivity,
    disclaimer:'Generated deterministically from chamber records — not AI legal analysis. Verify against the case file.',
  };
}

// ---------------------------------------------------------------- expenses
const expenseBody=z.object({
  case_id:uuid.nullable().optional(),
  category:z.enum(['court_fee','certified_copy','process','travel','filing','expert','other']),
  amount:money,currency:currency.optional(),
  expense_date:dateStr.optional(),
  method:z.enum(['cash','bank','cheque','online']).default('cash'),
  external_reference:text.nullable().optional(),
  billable:z.boolean().default(true),reimbursed:z.boolean().default(false),
  paid_by:uuid.nullable().optional(),note:note,
}).strict();
export async function createClientExpense(c:Context,clientId:string,body:unknown){
  await feeGate(c,true);const v=parse(expenseBody,body);
  const r=await c.db.query(`INSERT INTO mindcrm.legal_client_expenses
    (tenant_id,party_id,case_id,category,amount,currency,expense_date,method,
     external_reference,billable,reimbursed,paid_by,note,created_by)
    VALUES($1,$2,$3,$4,$5,$6,coalesce($7,current_date),$8,$9,$10,$11,$12,$13,$14)
    RETURNING *`,[c.tenant,clientId,v.case_id??null,v.category,v.amount,
    v.currency??'BDT',v.expense_date??null,v.method,v.external_reference??null,
    v.billable,v.reimbursed,v.paid_by??null,v.note??null,c.actor]);
  await audit(c,'legal.expense.create','legal_client_expenses',r.rows[0].id,
    {party_id:clientId,amount:v.amount,category:v.category});
  return r.rows[0];
}
export async function listClientExpenses(c:Context,clientId:string,query:Record<string,unknown>={}){
  await feeGate(c);const {limit,offset}=paging(query);
  const r=await c.db.query(`SELECT e.*,lc.case_type,lc.case_no,lc.case_year
    FROM mindcrm.legal_client_expenses e
    LEFT JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(e.tenant_id,e.case_id)
    WHERE e.tenant_id=$1 AND e.party_id=$2
    ORDER BY e.expense_date DESC,e.created_at DESC LIMIT $3 OFFSET $4`,
    [c.tenant,clientId,limit,offset]);
  return {expenses:r.rows,totals:expenseTotals(r.rows)};
}
const expensePatch=z.object({
  billable:z.boolean().optional(),reimbursed:z.boolean().optional(),
  status:z.enum(['recorded','void']).optional(),note:note,
  amount:money.optional(),category:expenseBody.shape.category.optional(),
}).strict();
export async function updateClientExpense(c:Context,expenseId:string,body:unknown){
  await feeGate(c,true);const v=parse(expensePatch,body);
  const sets:string[]=[],params:unknown[]=[c.tenant,expenseId];
  for(const [k,val] of Object.entries(v)){if(val===undefined)continue;
    params.push(val);sets.push(k+'=$'+params.length);}
  if(!sets.length)throw new BadRequestException('Nothing to update');
  const r=await c.db.query(`UPDATE mindcrm.legal_client_expenses
    SET ${sets.join(',')},version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 RETURNING *`,params);
  if(!r.rows[0])throw new NotFoundException('Expense not found');
  await audit(c,'legal.expense.update','legal_client_expenses',expenseId,v);
  return r.rows[0];
}
export async function clientExpenseTotals(c:Context,query:Record<string,unknown>={}){
  await feeGate(c);
  const r=await c.db.query(`SELECT e.party_id,p.legal_name client,
      count(*)::int n,sum(e.amount) total,
      sum(e.amount) FILTER(WHERE e.billable) billable,
      sum(e.amount) FILTER(WHERE e.billable AND NOT e.reimbursed) due
    FROM mindcrm.legal_client_expenses e
    JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(e.tenant_id,e.party_id)
    WHERE e.tenant_id=$1 AND e.status='recorded'
    GROUP BY e.party_id,p.legal_name ORDER BY due DESC NULLS LAST`,[c.tenant]);
  return r.rows;
}

// ---------------------------------------------------------------- HR
const staffBody=z.object({member_id:uuid,designation:text.nullable().optional(),
  department:text.nullable().optional(),
  monthly_salary:money.nullable().optional(),
  employment_type:z.enum(['full_time','part_time','contract','intern']).default('full_time'),
  joined_on:dateStr.nullable().optional(),
  status:z.enum(['active','on_leave','exited']).default('active'),
  phone:text.nullable().optional(),emergency_contact:text.nullable().optional()}).strict();
function staffProfileResponse(row:Record<string,unknown>,canViewFees:boolean){
  if(canViewFees)return row;
  const safe={...row};delete safe.monthly_salary;return safe;
}
export async function upsertStaffProfile(c:Context,body:unknown){
  await allow(c,'legal:write');const v=parse(staffBody,body);
  if('monthly_salary' in v)await allow(c,'legal:fees');
  const r=await c.db.query(`INSERT INTO mindcrm.hr_staff_profiles
    (tenant_id,member_id,designation,department,monthly_salary,employment_type,joined_on,status,phone,emergency_contact,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    ON CONFLICT(tenant_id,member_id) DO UPDATE SET
      designation=EXCLUDED.designation,department=EXCLUDED.department,
      monthly_salary=CASE WHEN $12::boolean THEN EXCLUDED.monthly_salary ELSE mindcrm.hr_staff_profiles.monthly_salary END,
      employment_type=EXCLUDED.employment_type,joined_on=EXCLUDED.joined_on,
      status=EXCLUDED.status,phone=EXCLUDED.phone,
      emergency_contact=EXCLUDED.emergency_contact,
      version=mindcrm.hr_staff_profiles.version+1,updated_at=now()
    RETURNING *`,[c.tenant,v.member_id,v.designation??null,v.department??null,
    v.monthly_salary??null,v.employment_type,v.joined_on??null,v.status,v.phone??null,
    v.emergency_contact??null,c.actor,'monthly_salary' in v]);
  await audit(c,'hr.staff.upsert','hr_staff_profiles',r.rows[0].id,{member_id:v.member_id});
  return staffProfileResponse(r.rows[0],await canFees(c));
}
export async function listStaff(c:Context){
  await allow(c,'legal:read');const fees=await canFees(c);
  const r=await c.db.query(`SELECT m.id member_id,m.display_name,m.active,
      s.designation,s.department,s.employment_type,s.joined_on,s.status,s.phone,
      ${fees?'s.monthly_salary':'NULL::numeric monthly_salary'}
    FROM mindcrm.members m
    LEFT JOIN mindcrm.hr_staff_profiles s
      ON (s.tenant_id,s.member_id)=(m.tenant_id,m.id)
    WHERE m.tenant_id=$1 ORDER BY m.display_name`,[c.tenant]);
  return r.rows;
}
const attendanceBody=z.object({member_id:uuid,work_date:dateStr,
  status:z.enum(['present','absent','late','half_day','leave','remote','holiday']),
  check_in:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  check_out:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),
  note:note}).strict();
export async function recordAttendance(c:Context,body:unknown){
  await allow(c,'legal:write');const v=parse(attendanceBody,body);
  const r=await c.db.query(`INSERT INTO mindcrm.hr_attendance
    (tenant_id,member_id,work_date,status,check_in,check_out,note,recorded_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8)
    ON CONFLICT(tenant_id,member_id,work_date) DO UPDATE SET
      status=EXCLUDED.status,check_in=EXCLUDED.check_in,check_out=EXCLUDED.check_out,
      note=EXCLUDED.note,recorded_by=EXCLUDED.recorded_by,
      version=mindcrm.hr_attendance.version+1,updated_at=now()
    RETURNING *`,[c.tenant,v.member_id,v.work_date,v.status,v.check_in??null,
    v.check_out??null,v.note??null,c.actor]);
  await audit(c,'hr.attendance.record','hr_attendance',r.rows[0].id,
    {member_id:v.member_id,work_date:v.work_date,status:v.status});
  return r.rows[0];
}
export async function listAttendance(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const params:unknown[]=[c.tenant];const where=['a.tenant_id=$1'];
  if(query.member_id){params.push(parse(uuid,query.member_id));where.push('a.member_id=$'+params.length);}
  if(query.from){params.push(parse(dateStr,query.from));where.push('a.work_date>=$'+params.length);}
  if(query.to){params.push(parse(dateStr,query.to));where.push('a.work_date<=$'+params.length);}
  params.push(limit,offset);
  const r=await c.db.query(`SELECT a.*,m.display_name FROM mindcrm.hr_attendance a
    JOIN mindcrm.members m ON (m.tenant_id,m.id)=(a.tenant_id,a.member_id)
    WHERE ${where.join(' AND ')} ORDER BY a.work_date DESC,m.display_name
    LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  return r.rows;
}
export async function listLeave(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const params:unknown[]=[c.tenant];const where=['l.tenant_id=$1'];
  if(query.member_id){params.push(parse(uuid,query.member_id));where.push('l.member_id=$'+params.length);}
  if(query.status){params.push(parse(z.enum(['pending','approved','rejected','cancelled']),query.status));where.push('l.status=$'+params.length);}
  if(query.from){params.push(parse(dateStr,query.from));where.push('l.to_date>=$'+params.length);}
  if(query.to){params.push(parse(dateStr,query.to));where.push('l.from_date<=$'+params.length);}
  params.push(limit,offset);
  return (await c.db.query(`SELECT l.*,m.display_name
    FROM mindcrm.hr_leave_requests l
    JOIN mindcrm.members m ON (m.tenant_id,m.id)=(l.tenant_id,l.member_id)
    WHERE ${where.join(' AND ')}
    ORDER BY l.from_date DESC,l.created_at DESC LIMIT $${params.length-1} OFFSET $${params.length}`,params)).rows;
}
const leaveBody=z.object({member_id:uuid,
  leave_type:z.enum(['casual','sick','earned','unpaid','other']),
  from_date:dateStr,to_date:dateStr,reason:note}).strict();
export async function requestLeave(c:Context,body:unknown){
  await allow(c,'legal:write');const v=parse(leaveBody,body);
  if(v.to_date<v.from_date)throw new BadRequestException('to_date before from_date');
  const r=await c.db.query(`INSERT INTO mindcrm.hr_leave_requests
    (tenant_id,member_id,leave_type,from_date,to_date,reason)
    VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
    [c.tenant,v.member_id,v.leave_type,v.from_date,v.to_date,v.reason??null]);
  await audit(c,'hr.leave.request','hr_leave_requests',r.rows[0].id,{member_id:v.member_id});
  return r.rows[0];
}
export async function decideLeave(c:Context,leaveId:string,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({status:z.enum(['approved','rejected','cancelled']),
    decision_note:note}).strict(),body);
  const r=await c.db.query(`UPDATE mindcrm.hr_leave_requests
    SET status=$3,decided_by=$4,decided_at=now(),decision_note=$5,
        version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 AND status='pending' RETURNING *`,
    [c.tenant,leaveId,v.status,c.actor,v.decision_note??null]);
  if(!r.rows[0])throw new ConflictException('Leave request not pending');
  await audit(c,'hr.leave.decide','hr_leave_requests',leaveId,{status:v.status});
  return r.rows[0];
}
export async function hrSummary(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');
  const today=parse(dateStr,query.date??new Date().toISOString().slice(0,10));
  const r=await c.db.query(`SELECT
    (SELECT count(*)::int FROM mindcrm.members WHERE tenant_id=$1 AND active) staff,
    (SELECT count(*)::int FROM mindcrm.hr_attendance WHERE tenant_id=$1
       AND work_date=$2 AND status IN ('present','late','remote','half_day')) present_today,
    (SELECT count(*)::int FROM mindcrm.hr_attendance WHERE tenant_id=$1
       AND work_date=$2 AND status='absent') absent_today,
    (SELECT count(*)::int FROM mindcrm.hr_leave_requests WHERE tenant_id=$1
       AND status='pending') leave_pending,
    (SELECT count(*)::int FROM mindcrm.hr_leave_requests WHERE tenant_id=$1
       AND status='approved' AND from_date<=$2 AND to_date>=$2) on_leave_today`,
    [c.tenant,today]);
  return r.rows[0];
}

// ---------------------------------------------------------------- work pending
export async function workPendingByPerson(c:Context){
  await allow(c,'legal:read');const fees=await canFees(c);
  const r=await c.db.query(`SELECT m.id member_id,m.display_name counsel,
    (SELECT count(*)::int FROM mindcrm.legal_cases lc WHERE lc.tenant_id=m.tenant_id
       AND lc.responsible_id=m.id AND lc.status='running' AND lc.category<>'archive') cases_running,
    (SELECT count(*)::int FROM mindcrm.legal_cases lc WHERE lc.tenant_id=m.tenant_id
       AND lc.responsible_id=m.id AND lc.status='running'
       AND lc.next_action IS NOT NULL) next_actions,
    (SELECT count(*)::int FROM mindcrm.legal_deadlines d
       JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(d.tenant_id,d.case_id)
       WHERE d.tenant_id=m.tenant_id AND lc.responsible_id=m.id
         AND d.status='open') deadlines_open,
    (SELECT count(*)::int FROM mindcrm.legal_deadlines d
       JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(d.tenant_id,d.case_id)
       WHERE d.tenant_id=m.tenant_id AND lc.responsible_id=m.id
         AND d.status='open' AND d.due_date<current_date) deadlines_overdue,
    (SELECT count(*)::int FROM mindcrm.legal_document_checklist dc
       JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(dc.tenant_id,dc.case_id)
       WHERE dc.tenant_id=m.tenant_id AND lc.responsible_id=m.id
         AND dc.status='missing' AND dc.required) docs_missing,
    (SELECT count(*)::int FROM mindcrm.tasks t WHERE t.tenant_id=m.tenant_id
       AND t.assignee_id=m.id AND t.completed_at IS NULL) tasks_open,
    (SELECT count(*)::int FROM mindcrm.legal_meetings mt WHERE mt.tenant_id=m.tenant_id
       AND mt.counsel_id=m.id AND mt.status='scheduled' AND mt.starts_at>=now()) meetings_upcoming
    ${fees?`,(SELECT coalesce(sum(greatest(lc.fee_agreed-lc.fee_received,0)),0)
       FROM mindcrm.legal_cases lc WHERE lc.tenant_id=m.tenant_id
         AND lc.responsible_id=m.id AND lc.status='running') fee_due`:''}
    FROM mindcrm.members m WHERE m.tenant_id=$1 AND m.active
    ORDER BY deadlines_overdue DESC,cases_running DESC,m.display_name`,[c.tenant]);
  return r.rows;
}
export async function deadlinesAll(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const params:unknown[]=[c.tenant];const where=['d.tenant_id=$1'];
  if(query.status){params.push(parse(z.enum(['open','done','waived']),query.status));
    where.push('d.status=$'+params.length);}
  if(query.counsel_id){params.push(parse(uuid,query.counsel_id));
    where.push('lc.responsible_id=$'+params.length);}
  if(query.due_before){params.push(parse(dateStr,query.due_before));
    where.push('d.due_date<=$'+params.length);}
  params.push(limit,offset);
  const r=await c.db.query(`SELECT d.*,lc.case_type,lc.case_no,lc.case_year,
      lc.category,p.legal_name client,m.display_name counsel,
      (d.due_date-current_date) days_left
    FROM mindcrm.legal_deadlines d
    JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(d.tenant_id,d.case_id)
    LEFT JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(lc.tenant_id,lc.party_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(lc.tenant_id,lc.responsible_id)
    WHERE ${where.join(' AND ')} ORDER BY d.due_date,d.created_at
    LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  return r.rows;
}

// ---------------------------------------------------------------- meetings
const meetingBody=z.object({case_id:uuid.nullable().optional(),
  counsel_id:uuid.nullable().optional(),title:text,
  starts_at:z.string().datetime(),ends_at:z.string().datetime().nullable().optional(),
  mode:z.enum(['in_person','phone','video']).default('in_person'),
  location:text.nullable().optional(),notes:note,
  remind:z.boolean().default(true)}).strict();
export async function createMeeting(c:Context,clientId:string,body:unknown){
  await allow(c,'legal:write');const v=parse(meetingBody,body);
  const r=await c.db.query(`INSERT INTO mindcrm.legal_meetings
    (tenant_id,party_id,case_id,counsel_id,title,starts_at,ends_at,mode,location,notes,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [c.tenant,clientId,v.case_id??null,v.counsel_id??c.actor,v.title,v.starts_at,
     v.ends_at??null,v.mode,v.location??null,v.notes??null,c.actor]);
  const meeting=r.rows[0];
  if(v.remind){
    const client=(await c.db.query(`SELECT legal_name,phone,email FROM mindcrm.parties
      WHERE tenant_id=$1 AND id=$2`,[c.tenant,clientId])).rows[0];
    const recipient=client?.phone||client?.email;
    if(recipient){
      const n=await c.db.query(`INSERT INTO mindcrm.legal_notifications
        (tenant_id,party_id,case_id,channel,kind,lang,recipient,subject,body,status,created_by)
        VALUES($1,$2,$3,$4,'general','en',$5,$6,$7,'draft',$8) RETURNING id`,
        [c.tenant,clientId,v.case_id??null,client.phone?'whatsapp':'email',recipient,
         'Meeting reminder',
         `Dear ${client.legal_name}, reminder: ${v.title} on ${v.starts_at}`+
         (v.location?` at ${v.location}`:'')+'. Please confirm.',c.actor]);
      await c.db.query(`UPDATE mindcrm.legal_meetings SET reminder_notification_id=$3
        WHERE tenant_id=$1 AND id=$2`,[c.tenant,meeting.id,n.rows[0].id]);
      meeting.reminder_notification_id=n.rows[0].id;
    }
  }
  await audit(c,'legal.meeting.create','legal_meetings',meeting.id,{party_id:clientId});
  return meeting;
}
export async function listMeetings(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const params:unknown[]=[c.tenant];const where=['mt.tenant_id=$1'];
  if(query.party_id){params.push(parse(uuid,query.party_id));where.push('mt.party_id=$'+params.length);}
  if(query.counsel_id){params.push(parse(uuid,query.counsel_id));where.push('mt.counsel_id=$'+params.length);}
  if(query.status){params.push(parse(z.enum(['scheduled','done','cancelled','no_show']),query.status));
    where.push('mt.status=$'+params.length);}
  params.push(limit,offset);
  const r=await c.db.query(`SELECT mt.*,p.legal_name client,m.display_name counsel,
      lc.case_type,lc.case_no,lc.case_year
    FROM mindcrm.legal_meetings mt
    JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(mt.tenant_id,mt.party_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(mt.tenant_id,mt.counsel_id)
    LEFT JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(mt.tenant_id,mt.case_id)
    WHERE ${where.join(' AND ')} ORDER BY mt.starts_at
    LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  return r.rows;
}
export async function updateMeeting(c:Context,meetingId:string,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({status:z.enum(['scheduled','done','cancelled','no_show']).optional(),
    starts_at:z.string().datetime().optional(),location:text.nullable().optional(),
    notes:note,title:text.optional()}).strict(),body);
  const sets:string[]=[],params:unknown[]=[c.tenant,meetingId];
  for(const [k,val] of Object.entries(v)){if(val===undefined)continue;
    params.push(val);sets.push(k+'=$'+params.length);}
  if(!sets.length)throw new BadRequestException('Nothing to update');
  const r=await c.db.query(`UPDATE mindcrm.legal_meetings
    SET ${sets.join(',')},version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 RETURNING *`,params);
  if(!r.rows[0])throw new NotFoundException('Meeting not found');
  await audit(c,'legal.meeting.update','legal_meetings',meetingId,v);
  return r.rows[0];
}

// ---------------------------------------------------------------- archive/category
export async function setCaseCategory(c:Context,caseId:string,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({category:z.enum(['active','archive','corporate','advisory']),
    archive_reason:text.nullable().optional()}).strict(),body);
  const r=await c.db.query(`UPDATE mindcrm.legal_cases SET category=$3,
      archived_at=CASE WHEN $3='archive' THEN now() ELSE NULL END,
      archived_by=CASE WHEN $3='archive' THEN $4::uuid ELSE NULL END,
      archive_reason=CASE WHEN $3='archive' THEN $5 ELSE NULL END,
      version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 RETURNING id,category,archived_at,archive_reason`,
    [c.tenant,caseId,v.category,c.actor,v.archive_reason??null]);
  if(!r.rows[0])throw new NotFoundException('Case not found');
  await audit(c,'legal.case.category','legal_cases',caseId,v);
  return r.rows[0];
}
export async function archiveItem(c:Context,kind:string,id:string,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({archived:z.boolean().default(true),
    archive_reason:text.nullable().optional()}).strict(),body??{});
  const table={case:'legal_cases',file:'legal_paper_files',document:'legal_documents'}[kind];
  if(!table)throw new BadRequestException('kind must be case, file or document');
  const sql=kind==='case'
    ?`UPDATE mindcrm.legal_cases SET category=CASE WHEN $3 THEN 'archive' ELSE 'active' END,
        archived_at=CASE WHEN $3 THEN now() ELSE NULL END,
        archived_by=CASE WHEN $3 THEN $4::uuid ELSE NULL END,
        archive_reason=CASE WHEN $3 THEN $5 ELSE NULL END,
        version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING *`
    :`UPDATE mindcrm.${table} SET
        archived_at=CASE WHEN $3 THEN now() ELSE NULL END,
        archived_by=CASE WHEN $3 THEN $4::uuid ELSE NULL END,
        archive_reason=CASE WHEN $3 THEN $5 ELSE NULL END,
        version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING *`;
  const r=await c.db.query(sql,[c.tenant,id,v.archived,c.actor,v.archive_reason??null]);
  if(!r.rows[0])throw new NotFoundException(kind+' not found');
  await audit(c,'legal.archive.'+kind,table,id,v);
  return r.rows[0];
}
export async function archiveList(c:Context,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const cases=await c.db.query(`SELECT lc.id,lc.case_type,lc.case_no,lc.case_year,
      lc.category,lc.archived_at,lc.archive_reason,p.legal_name client,
      m.display_name counsel FROM mindcrm.legal_cases lc
    LEFT JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(lc.tenant_id,lc.party_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(lc.tenant_id,lc.responsible_id)
    WHERE lc.tenant_id=$1 AND lc.category='archive'
    ORDER BY lc.archived_at DESC LIMIT $2 OFFSET $3`,[c.tenant,limit,offset]);
  const files=await c.db.query(`SELECT * FROM mindcrm.legal_paper_files
    WHERE tenant_id=$1 AND archived_at IS NOT NULL
    ORDER BY archived_at DESC LIMIT $2 OFFSET $3`,[c.tenant,limit,offset]);
  const documents=await c.db.query(`SELECT * FROM mindcrm.legal_documents
    WHERE tenant_id=$1 AND archived_at IS NOT NULL
    ORDER BY archived_at DESC LIMIT $2 OFFSET $3`,[c.tenant,limit,offset]);
  const counts=await c.db.query(`SELECT category,count(*)::int n
    FROM mindcrm.legal_cases WHERE tenant_id=$1 GROUP BY category`,[c.tenant]);
  return {cases:cases.rows,files:files.rows,documents:documents.rows,
    category_counts:Object.fromEntries(counts.rows.map((x:any)=>[x.category,x.n]))};
}
export async function casesByCategory(c:Context,category:string,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const cat=parse(z.enum(['active','archive','corporate','advisory']),category);
  const r=await c.db.query(`SELECT lc.*,p.legal_name client,m.display_name counsel
    FROM mindcrm.legal_cases lc
    LEFT JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(lc.tenant_id,lc.party_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(lc.tenant_id,lc.responsible_id)
    WHERE lc.tenant_id=$1 AND lc.category=$2
    ORDER BY lc.next_date NULLS LAST,lc.created_at DESC LIMIT $3 OFFSET $4`,
    [c.tenant,cat,limit,offset]);
  return r.rows;
}

// ---------------------------------------------------------------- portal + gateway
export async function clientPortalDashboard(
  db:{query:(sql:string,params?:unknown[])=>Promise<{rows:any[]}>},rawToken:string){
  if(!rawToken||rawToken.length<16)throw new BadRequestException('Portal token required');
  const hash=createHash('sha256').update(rawToken).digest('hex');
  const r=await db.query('SELECT mindcrm.legal_client_portal_dashboard($1) dashboard',[hash]);
  if(!r.rows[0]?.dashboard)throw new NotFoundException('Portal link invalid or expired');
  return r.rows[0].dashboard;
}
const intentBody=z.object({case_id:uuid.nullable().optional(),
  document_id:uuid.nullable().optional(),
  provider:z.enum(['sslcommerz','bkash','card','manual']),
  amount:money,currency:currency.optional()}).strict();
export async function createOnlinePaymentIntent(c:Context,clientId:string,body:unknown){
  await feeGate(c,true);const v=parse(intentBody,body);
  const tranId='MCL-'+Date.now().toString(36).toUpperCase()+'-'+randomUUID().slice(0,8).toUpperCase();
  const initiation=buildGatewayInitiation(v.provider,tranId,v.amount,v.currency??'BDT');
  const r=await c.db.query(`INSERT INTO mindcrm.legal_online_payment_intents
    (tenant_id,party_id,case_id,document_id,provider,amount,currency,tran_id,payload,expires_at,created_by)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now()+interval '2 hours',$10) RETURNING *`,
    [c.tenant,clientId,v.case_id??null,v.document_id??null,v.provider,v.amount,
     v.currency??'BDT',tranId,JSON.stringify(initiation),c.actor]);
  await audit(c,'legal.online_payment.initiate','legal_online_payment_intents',
    r.rows[0].id,{provider:v.provider,amount:v.amount,tran_id:tranId});
  return {...r.rows[0],initiation};
}
export async function recordGatewayResult(c:Context,body:unknown){
  await feeGate(c,true);
  const v=parse(z.object({provider:z.enum(['sslcommerz','bkash','card','manual']),
    tran_id:text,provider_ref:text.nullable().optional(),
    status:z.enum(['paid','failed','cancelled','pending']),
    payload:z.string().max(20000).optional(),
    signature:z.string().max(500).optional()}).strict(),body);
  // Webhook signature verified against env secret when configured; without a
  // secret only manual confirmation by a fees-permitted user is accepted.
  const secret=process.env[v.provider.toUpperCase()+'_WEBHOOK_SECRET'];
  if(secret){
    if(!v.payload||!v.signature||!verifyGatewaySignature(v.payload,v.signature,secret))
      throw new BadRequestException('Invalid gateway webhook signature');
  }
  const r=await c.db.query(`UPDATE mindcrm.legal_online_payment_intents
    SET status=$4,provider_ref=coalesce($5,provider_ref),
        verified_at=CASE WHEN $4='paid' THEN now() ELSE verified_at END,
        version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND provider=$2 AND tran_id=$3
      AND status IN ('initiated','pending') RETURNING *`,
    [c.tenant,v.provider,v.tran_id,v.status,v.provider_ref??null]);
  if(!r.rows[0])throw new ConflictException('Payment intent not open');
  await audit(c,'legal.online_payment.result','legal_online_payment_intents',
    r.rows[0].id,{provider:v.provider,status:v.status,signature_checked:!!secret});
  return r.rows[0];
}

// ---------------------------------------------------------------- summary/history
export async function caseFileSummary(c:Context,caseId:string){
  await allow(c,'legal:read');const fees=await canFees(c);
  const k=(await c.db.query(`SELECT lc.*,p.legal_name client,m.display_name counsel
    FROM mindcrm.legal_cases lc
    LEFT JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(lc.tenant_id,lc.party_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(lc.tenant_id,lc.responsible_id)
    WHERE lc.tenant_id=$1 AND lc.id=$2`,[c.tenant,caseId])).rows[0];
  if(!k)throw new NotFoundException('Case not found');
  const [outcomes,checklist,deadlines,activity]=await Promise.all([
    c.db.query(`SELECT outcome,hearing_date::text d,note FROM mindcrm.legal_hearing_outcomes
      WHERE tenant_id=$1 AND case_id=$2 ORDER BY hearing_date`,[c.tenant,caseId]),
    c.db.query(`SELECT label,status FROM mindcrm.legal_document_checklist
      WHERE tenant_id=$1 AND case_id=$2 ORDER BY sort_order`,[c.tenant,caseId]),
    c.db.query(`SELECT label,due_date::text due,status FROM mindcrm.legal_deadlines
      WHERE tenant_id=$1 AND case_id=$2 ORDER BY due_date`,[c.tenant,caseId]),
    c.db.query(`SELECT action,created_at::text at FROM mindcrm.audit_events
      WHERE tenant_id=$1 AND entity_id=$2 ORDER BY created_at DESC LIMIT 1`,
      [c.tenant,caseId]),
  ]);
  return buildFileSummary({
    caseRef:`${k.case_type} ${k.case_no}/${k.case_year}`,
    client:k.client||'—',counsel:k.counsel||null,category:k.category,status:k.status,
    nextDate:k.next_date?String(k.next_date).slice(0,10):null,
    nextPurpose:k.next_purpose,nextAction:k.next_action,
    workDone:outcomes.rows.map((o:any)=>`${o.d}: ${o.outcome}${o.note?' — '+o.note:''}`),
    docsReady:checklist.rows.filter((x:any)=>x.status==='received').map((x:any)=>x.label),
    docsMissing:checklist.rows.filter((x:any)=>x.status==='missing').map((x:any)=>x.label),
    deadlines:deadlines.rows.map((d:any)=>({label:d.label,dueDate:d.due,status:d.status})),
    feeDue:fees?String(Math.max(Number(k.fee_agreed)-Number(k.fee_received),0)):null,
    lastActivity:activity.rows[0]?.at||null,
  });
}
export async function clientHistoryDetailed(c:Context,clientId:string,query:Record<string,unknown>={}){
  await allow(c,'legal:read');const fees=await canFees(c);const {limit}=paging(query);
  const client=(await c.db.query(`SELECT p.id,p.legal_name,p.email,p.phone,p.created_at,
      pr.client_type,pr.contact_pref FROM mindcrm.parties p
    LEFT JOIN mindcrm.legal_client_profiles pr
      ON (pr.tenant_id,pr.party_id)=(p.tenant_id,p.id)
    WHERE p.tenant_id=$1 AND p.id=$2`,[c.tenant,clientId])).rows[0];
  if(!client)throw new NotFoundException('Client not found');
  const cases=await c.db.query(`SELECT lc.id,lc.case_type,lc.case_no,lc.case_year,
      lc.category,lc.status,lc.next_date,lc.next_purpose,m.display_name counsel
      ${fees?',lc.fee_agreed,lc.fee_received':''}
    FROM mindcrm.legal_cases lc
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(lc.tenant_id,lc.responsible_id)
    WHERE lc.tenant_id=$1 AND lc.party_id=$2 ORDER BY lc.created_at DESC`,
    [c.tenant,clientId]);
  const timeline=await c.db.query(`
    SELECT * FROM (
      SELECT 'case_opened' kind,lc.created_at at,
        lc.case_type||' '||lc.case_no||'/'||lc.case_year text,lc.id case_id
        FROM mindcrm.legal_cases lc WHERE lc.tenant_id=$1 AND lc.party_id=$2
      UNION ALL SELECT 'hearing',d.entry_date::timestamptz,
        coalesce(d.purpose,'Hearing'),d.case_id
        FROM mindcrm.legal_diary_entries d
        JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(d.tenant_id,d.case_id)
        WHERE d.tenant_id=$1 AND lc.party_id=$2
      UNION ALL SELECT 'outcome',o.hearing_date::timestamptz,
        o.outcome||coalesce(' — '||o.note,''),o.case_id
        FROM mindcrm.legal_hearing_outcomes o
        JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(o.tenant_id,o.case_id)
        WHERE o.tenant_id=$1 AND lc.party_id=$2
      UNION ALL SELECT 'meeting',mt.starts_at,mt.title,mt.case_id
        FROM mindcrm.legal_meetings mt WHERE mt.tenant_id=$1 AND mt.party_id=$2
      UNION ALL SELECT 'notification',n.created_at,
        n.kind||' via '||n.channel||' ('||n.status||')',n.case_id
        FROM mindcrm.legal_notifications n WHERE n.tenant_id=$1 AND n.party_id=$2
      ${fees?`UNION ALL SELECT 'payment',p.received_at,
        'Payment '||p.number||' '||p.amount||' '||p.currency,NULL
        FROM mindcrm.payments p WHERE p.tenant_id=$1 AND p.party_id=$2 AND p.state='posted'
      UNION ALL SELECT 'expense',e.expense_date::timestamptz,
        'Expense '||e.category||' '||e.amount||' '||e.currency,e.case_id
        FROM mindcrm.legal_client_expenses e
        WHERE e.tenant_id=$1 AND e.party_id=$2 AND e.status='recorded'`:''}
    ) t ORDER BY at DESC LIMIT $3`,[c.tenant,clientId,limit]);
  return {client,cases:cases.rows,timeline:timeline.rows,fees_visible:fees};
}
