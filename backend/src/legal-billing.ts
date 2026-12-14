import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
import {decimal} from './resources';

// Legal billing bridge: chamber quotation -> invoice -> partial payments on
// the EXISTING MindCRM commercial engine (documents/document_lines/payments/
// payment_allocations/invoice_balances, QT/IN/RC numbering via
// next_document_number, allocate_payment overpayment guard). Migration 035
// only links documents to cases (legal_case_documents). Money is gated by
// legal:fees on every function; creates also require legal:write. Routes are
// NOT registered here; see LEGAL_BILLING.md.
const text=z.string().trim().min(1).max(250);
const money=z.string().regex(/^\d{1,12}(\.\d{1,2})?$/);
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const line=z.object({description:text,quantity:decimal.default('1'),unit_price:decimal,
  discount_rate:money.default('0'),tax_rate:money.default('0'),unit:text.default('each')}).strict();
const quotationBody=z.object({title:text.optional(),lines:z.array(line).min(1).max(100).optional(),
  amount:money.optional(),due_date:dateStr.optional(),expires_on:dateStr.optional(),
  status:z.enum(['draft','sent','accepted']).default('sent')}).strict();
const invoiceBody=z.object({quotation_id:uuid.optional(),title:text.optional(),
  lines:z.array(line).min(1).max(100).optional(),amount:money.optional(),
  due_date:dateStr.optional()}).strict();
const paymentBody=z.object({amount:money,method:z.enum(['cash','bank','cheque']).default('cash'),
  invoice_id:uuid.optional(),external_reference:text.optional(),
  idempotency_key:z.string().trim().min(1).max(180).optional()}).strict();

async function gate(c:Context,write=false){
  if(write)await allow(c,'legal:write');
  await allow(c,'legal:fees');
}
async function nextNumber(c:Context,kind:'quotation'|'invoice'|'payment'){
  const prefix={quotation:'QT',invoice:'IN',payment:'RC'}[kind];
  const r=await c.db.query("SELECT to_char(timezone(t.timezone,now()),'YYYY-MM') period FROM mindcrm.tenants t WHERE id=$1",[c.tenant]);
  const period=r.rows[0].period;
  const n=await c.db.query('SELECT mindcrm.next_document_number($1,$2) n',[kind,period]);
  return `${prefix}-${period}-${n.rows[0].n}`;
}
async function getCase(c:Context,caseId:string,lock=false){
  const r=await c.db.query(`SELECT lc.*,p.legal_name client_name FROM mindcrm.legal_cases lc
    LEFT JOIN mindcrm.parties p ON (p.tenant_id,p.id)=(lc.tenant_id,lc.party_id)
    WHERE lc.tenant_id=$1 AND lc.id=$2${lock?' FOR UPDATE OF lc':''}`,[c.tenant,caseId]);
  if(!r.rows[0])throw new NotFoundException('Case not found');
  if(!r.rows[0].party_id)throw new BadRequestException('Case has no client; link a client before billing');
  return r.rows[0];
}
export function caseRef(k:{case_type:string;case_no:string;case_year:number}){
  return `${k.case_type} ${k.case_no}/${k.case_year}`;
}
type Line=z.output<typeof line>;
function validateLines(lines:Line[]){
  for(const l of lines)if(Number(l.quantity)<=0||Number(l.discount_rate)>100||Number(l.tax_rate)>100)
    throw new BadRequestException('Invalid quantity or rate');
}
async function insertDocument(c:Context,kase:any,kind:'quotation'|'invoice',opts:{
  title?:string;lines:Line[];status:string;due_date?:string;expires_on?:string;source_document_id?:string}){
  validateLines(opts.lines);
  const number=await nextNumber(c,kind);
  const r=await c.db.query(`INSERT INTO mindcrm.documents
    (tenant_id,kind,number,title,party_id,owner_id,source_document_id,status,currency,due_date,expires_on,billing_snapshot)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [c.tenant,kind,number,opts.title||`${kind==='quotation'?'Fee quotation':'Fee invoice'} — ${caseRef(kase)}`,
     kase.party_id,c.actor,opts.source_document_id??null,opts.status,kase.currency,
     opts.due_date??null,opts.expires_on??null,
     JSON.stringify({legal_name:kase.client_name,case_ref:caseRef(kase),case_id:kase.id})]);
  const doc=r.rows[0];
  for(const [i,l] of opts.lines.entries())
    await c.db.query(`INSERT INTO mindcrm.document_lines
      (tenant_id,document_id,position,description,quantity,unit_price,discount_rate,tax_rate,unit)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [c.tenant,doc.id,i,l.description,l.quantity,l.unit_price,l.discount_rate,l.tax_rate,l.unit]);
  await c.db.query(`UPDATE mindcrm.documents d SET subtotal=x.gross,discount_total=x.gross-x.net,tax_total=x.tax
    FROM (SELECT coalesce(sum(round(quantity*unit_price,2)),0) gross,coalesce(sum(line_net),0) net,
      coalesce(sum(line_tax),0) tax FROM mindcrm.document_lines WHERE tenant_id=$1 AND document_id=$2)x
    WHERE d.tenant_id=$1 AND d.id=$2`,[c.tenant,doc.id]);
  await c.db.query(`INSERT INTO mindcrm.legal_case_documents(tenant_id,case_id,document_id,link_kind,created_by)
    VALUES($1,$2,$3,$4,$5)`,[c.tenant,kase.id,doc.id,kind,c.actor]);
  const full=(await c.db.query('SELECT * FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2',[c.tenant,doc.id])).rows[0];
  const lines=(await c.db.query('SELECT * FROM mindcrm.document_lines WHERE tenant_id=$1 AND document_id=$2 ORDER BY position',[c.tenant,doc.id])).rows;
  return {...full,lines,case_id:kase.id};
}
function defaultLines(kase:any,amount:string):Line[]{
  return [{description:`Professional fee — ${caseRef(kase)}`,quantity:'1',unit_price:amount,
    discount_rate:'0',tax_rate:'0',unit:'each'}];
}

export async function createCaseQuotation(c:Context,caseId:string,body:unknown){
  await gate(c,true);const v=parse(quotationBody,body??{});
  const kase=await getCase(c,caseId);
  const amount=v.amount??String(kase.fee_agreed);
  if(!v.lines&&Number(amount)<=0)throw new BadRequestException('Set fee_agreed on the case or pass amount/lines');
  const doc=await insertDocument(c,kase,'quotation',{title:v.title,status:v.status,
    due_date:v.due_date,expires_on:v.expires_on,lines:v.lines??defaultLines(kase,amount)});
  await audit(c,'legal.quotation.create','quotation',doc.id,{case_id:caseId,number:doc.number,total:doc.total});
  return doc;
}

export async function createCaseInvoice(c:Context,caseId:string,body:unknown){
  await gate(c,true);const v=parse(invoiceBody,body??{});
  const kase=await getCase(c,caseId);
  let lines=v.lines,source:string|undefined;
  if(v.quotation_id){
    const q=(await c.db.query(`SELECT d.* FROM mindcrm.documents d
      JOIN mindcrm.legal_case_documents lcd ON (lcd.tenant_id,lcd.document_id)=(d.tenant_id,d.id)
      WHERE d.tenant_id=$1 AND d.id=$2 AND lcd.case_id=$3 AND lcd.link_kind='quotation' FOR UPDATE OF d`,
      [c.tenant,v.quotation_id,caseId])).rows[0];
    if(!q)throw new NotFoundException('Quotation not found for this case');
    if(['cancelled','void','rejected'].includes(q.status))throw new ConflictException('Quotation is not billable');
    source=q.id;
    if(!lines){
      const ql=(await c.db.query(`SELECT description,quantity,unit_price,discount_rate,tax_rate,unit
        FROM mindcrm.document_lines WHERE tenant_id=$1 AND document_id=$2 ORDER BY position`,
        [c.tenant,q.id])).rows;
      lines=ql.map((l:any)=>({description:l.description,quantity:String(l.quantity),
        unit_price:String(l.unit_price),discount_rate:String(l.discount_rate),
        tax_rate:String(l.tax_rate),unit:l.unit}));
    }
    if(q.status!=='accepted')
      await c.db.query("UPDATE mindcrm.documents SET status='accepted',accepted_at=now(),version=version+1 WHERE tenant_id=$1 AND id=$2",[c.tenant,q.id]);
  }
  if(!lines){
    const outstandingFee=Number(kase.fee_agreed)-Number(kase.fee_received);
    const amount=v.amount??String(outstandingFee>0?outstandingFee:kase.fee_agreed);
    if(Number(amount)<=0)throw new BadRequestException('Set fee_agreed on the case or pass amount/lines');
    lines=defaultLines(kase,amount);
  }
  const doc=await insertDocument(c,kase,'invoice',{title:v.title,status:'issued',
    due_date:v.due_date,lines,source_document_id:source});
  await audit(c,'legal.invoice.create','invoice',doc.id,{case_id:caseId,number:doc.number,total:doc.total,quotation_id:source??null});
  return {...doc,paid:'0.00',outstanding:doc.total};
}

export async function recordCasePayment(c:Context,caseId:string,body:unknown){
  await gate(c,true);const v=parse(paymentBody,body);
  if(Number(v.amount)<=0)throw new BadRequestException('Positive payment required');
  const kase=await getCase(c,caseId,true);
  // Lock open case invoices oldest-first (same lock order as allocate_payment).
  const open=(await c.db.query(`SELECT b.id,b.number,b.outstanding,b.currency
    FROM mindcrm.legal_case_documents lcd
    JOIN mindcrm.invoice_balances b ON (b.tenant_id,b.id)=(lcd.tenant_id,lcd.document_id)
    JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(lcd.tenant_id,lcd.document_id)
    WHERE lcd.tenant_id=$1 AND lcd.case_id=$2 AND lcd.link_kind='invoice'
      AND b.outstanding>0 ${v.invoice_id?'AND b.id=$3':''}
    ORDER BY d.issue_date,d.created_at,d.id FOR UPDATE OF d`,
    v.invoice_id?[c.tenant,caseId,v.invoice_id]:[c.tenant,caseId])).rows;
  if(v.invoice_id&&!open.length)throw new ConflictException('Invoice not open for this case');
  if(!open.length)throw new ConflictException('No open invoice for this case; create an invoice first');
  const totalOpen=open.reduce((s:number,r:any)=>s+Number(r.outstanding),0);
  if(Number(v.amount)>totalOpen+0.001)
    throw new ConflictException(`Payment ${v.amount} exceeds outstanding ${totalOpen.toFixed(2)} for this case`);
  const currency=open[0].currency;
  const number=await nextNumber(c,'payment');
  const p=(await c.db.query(`INSERT INTO mindcrm.payments
    (tenant_id,number,party_id,recorded_by,currency,amount,method,external_reference)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [c.tenant,number,kase.party_id,c.actor,currency,v.amount,v.method,v.external_reference??null])).rows[0];
  const key=v.idempotency_key||randomUUID();
  let remaining=Number(v.amount);const allocations:any[]=[];
  for(const inv of open){
    if(remaining<=0)break;
    const alloc=Math.min(remaining,Number(inv.outstanding)).toFixed(2);
    await c.db.query('SELECT mindcrm.allocate_payment($1,$2,$3,$4,$5)',
      [p.id,inv.id,alloc,`${key}:${inv.id}`,c.actor]);
    allocations.push({invoice_id:inv.id,invoice_number:inv.number,amount:alloc});
    remaining-=Number(alloc);
  }
  // fee_received is a maintained cache: increment preserves any pre-bridge
  // manual receipts already recorded on the case.
  const upd=(await c.db.query(`UPDATE mindcrm.legal_cases
    SET fee_received=fee_received+$3,version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 RETURNING fee_agreed,fee_received`,[c.tenant,caseId,v.amount])).rows[0];
  await audit(c,'legal.payment.record','payment',p.id,
    {case_id:caseId,number,amount:v.amount,method:v.method,allocations});
  const billing=await caseBilling(c,caseId);
  return {payment:p,allocations,fee_agreed:upd.fee_agreed,fee_received:upd.fee_received,
    outstanding_total:billing.summary.outstanding_total};
}

export async function caseBilling(c:Context,caseId:string){
  await gate(c);
  const kase=await getCase(c,caseId);
  const summary=(await c.db.query('SELECT * FROM mindcrm.legal_case_billing WHERE tenant_id=$1 AND case_id=$2',
    [c.tenant,caseId])).rows[0];
  const quotations=(await c.db.query(`SELECT d.* FROM mindcrm.legal_case_documents lcd
    JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(lcd.tenant_id,lcd.document_id)
    WHERE lcd.tenant_id=$1 AND lcd.case_id=$2 AND lcd.link_kind='quotation'
    ORDER BY d.created_at DESC`,[c.tenant,caseId])).rows;
  const invoices=(await c.db.query(`SELECT d.*,b.paid,b.outstanding FROM mindcrm.legal_case_documents lcd
    JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(lcd.tenant_id,lcd.document_id)
    LEFT JOIN mindcrm.invoice_balances b ON (b.tenant_id,b.id)=(d.tenant_id,d.id)
    WHERE lcd.tenant_id=$1 AND lcd.case_id=$2 AND lcd.link_kind='invoice'
    ORDER BY d.issue_date,d.created_at`,[c.tenant,caseId])).rows;
  const payments=(await c.db.query(`SELECT p.*,pa.invoice_id,pa.amount allocated_amount,d.number invoice_number
    FROM mindcrm.payment_allocations pa
    JOIN mindcrm.payments p ON (p.tenant_id,p.id)=(pa.tenant_id,pa.payment_id)
    JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(pa.tenant_id,pa.invoice_id)
    JOIN mindcrm.legal_case_documents lcd ON (lcd.tenant_id,lcd.document_id)=(pa.tenant_id,pa.invoice_id)
    WHERE pa.tenant_id=$1 AND lcd.case_id=$2 ORDER BY p.received_at DESC,p.created_at DESC`,
    [c.tenant,caseId])).rows;
  return {case:{id:kase.id,ref:caseRef(kase),client_id:kase.party_id,client_name:kase.client_name,
    currency:kase.currency,fee_agreed:kase.fee_agreed,fee_received:kase.fee_received},
    summary,quotations,invoices,payments};
}

export async function clientBilling(c:Context,clientId:string){
  await gate(c);
  const client=(await c.db.query(`SELECT p.id,p.legal_name,p.email,p.phone,pr.contact_pref
    FROM mindcrm.parties p LEFT JOIN mindcrm.legal_client_profiles pr
      ON (pr.tenant_id,pr.party_id)=(p.tenant_id,p.id)
    WHERE p.tenant_id=$1 AND p.id=$2`,[c.tenant,clientId])).rows[0];
  if(!client)throw new NotFoundException('Client not found');
  const cases=(await c.db.query(`SELECT lc.id case_id,lc.case_type,lc.case_no,lc.case_year,lc.status,
      b.currency,b.fee_agreed,b.fee_received,b.quoted_total,b.invoiced_total,b.paid_total,b.outstanding_total
    FROM mindcrm.legal_cases lc
    JOIN mindcrm.legal_case_billing b ON (b.tenant_id,b.case_id)=(lc.tenant_id,lc.id)
    WHERE lc.tenant_id=$1 AND lc.party_id=$2 ORDER BY lc.created_at DESC`,[c.tenant,clientId])).rows;
  const aging=(await c.db.query(`SELECT
      coalesce(sum(b.outstanding) FILTER (WHERE coalesce(d.due_date,d.issue_date)>current_date-31),0)::numeric(18,2) AS "0_30",
      coalesce(sum(b.outstanding) FILTER (WHERE coalesce(d.due_date,d.issue_date)<=current_date-31 AND coalesce(d.due_date,d.issue_date)>current_date-61),0)::numeric(18,2) AS "31_60",
      coalesce(sum(b.outstanding) FILTER (WHERE coalesce(d.due_date,d.issue_date)<=current_date-61 AND coalesce(d.due_date,d.issue_date)>current_date-91),0)::numeric(18,2) AS "61_90",
      coalesce(sum(b.outstanding) FILTER (WHERE coalesce(d.due_date,d.issue_date)<=current_date-91),0)::numeric(18,2) AS "90_plus",
      coalesce(sum(b.outstanding),0)::numeric(18,2) AS total_outstanding,
      count(*) FILTER (WHERE b.outstanding>0) AS open_invoices
    FROM mindcrm.legal_case_documents lcd
    JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(lcd.tenant_id,lcd.case_id)
    JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(lcd.tenant_id,lcd.document_id)
    JOIN mindcrm.invoice_balances b ON (b.tenant_id,b.id)=(d.tenant_id,d.id)
    WHERE lcd.tenant_id=$1 AND lc.party_id=$2 AND lcd.link_kind='invoice'`,[c.tenant,clientId])).rows[0];
  const totals=cases.reduce((s:any,r:any)=>({
    fee_agreed:s.fee_agreed+Number(r.fee_agreed),fee_received:s.fee_received+Number(r.fee_received),
    invoiced:s.invoiced+Number(r.invoiced_total),paid:s.paid+Number(r.paid_total),
    outstanding:s.outstanding+Number(r.outstanding_total)}),
    {fee_agreed:0,fee_received:0,invoiced:0,paid:0,outstanding:0});
  return {client,cases,aging,totals:Object.fromEntries(
    Object.entries(totals).map(([k,v])=>[k,(v as number).toFixed(2)]))};
}

export async function feeReceiptData(c:Context,paymentId:string){
  await gate(c);
  const p=(await c.db.query(`SELECT p.*,t.legal_name chamber,party.legal_name client_name,
      party.email client_email,party.phone client_phone,m.display_name recorded_by_name
    FROM mindcrm.payments p
    JOIN mindcrm.tenants t ON t.id=p.tenant_id
    JOIN mindcrm.parties party ON (party.tenant_id,party.id)=(p.tenant_id,p.party_id)
    LEFT JOIN mindcrm.members m ON (m.tenant_id,m.id)=(p.tenant_id,p.recorded_by)
    WHERE p.tenant_id=$1 AND p.id=$2`,[c.tenant,paymentId])).rows[0];
  if(!p)throw new NotFoundException('Payment not found');
  const allocations=(await c.db.query(`SELECT pa.amount allocated_amount,d.id invoice_id,d.number invoice_number,
      d.total invoice_total,b.paid,b.outstanding,lc.id case_id,lc.case_type,lc.case_no,lc.case_year
    FROM mindcrm.payment_allocations pa
    JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(pa.tenant_id,pa.invoice_id)
    LEFT JOIN mindcrm.invoice_balances b ON (b.tenant_id,b.id)=(d.tenant_id,d.id)
    LEFT JOIN mindcrm.legal_case_documents lcd ON (lcd.tenant_id,lcd.document_id)=(pa.tenant_id,pa.invoice_id)
    LEFT JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(lcd.tenant_id,lcd.case_id)
    WHERE pa.tenant_id=$1 AND pa.payment_id=$2 ORDER BY d.issue_date`,[c.tenant,paymentId])).rows;
  return {receipt_no:p.number,chamber:p.chamber,client:{id:p.party_id,name:p.client_name,
      email:p.client_email,phone:p.client_phone},
    payment:{id:p.id,number:p.number,amount:p.amount,currency:p.currency,method:p.method,
      external_reference:p.external_reference,received_at:p.received_at,state:p.state,
      recorded_by:p.recorded_by_name},
    allocations:allocations.map((a:any)=>({...a,
      case_ref:a.case_id?caseRef(a):null}))};
}
