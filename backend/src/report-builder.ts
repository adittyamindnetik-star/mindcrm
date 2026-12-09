import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,parse,uuid} from './db';
const definition=z.object({metric:z.enum(['invoices','credit_notes','receipts','refunds','won_deals','supplier_bills','supplier_payments']),group_by:z.enum(['month','day','customer']),from:z.string().date(),to:z.string().date()}).strict();
// Entire expressions are selected from a server allowlist. User strings are never interpolated.
const specs={
 invoices:{permission:'invoices:read',from:"mindcrm.documents d",date:'d.issue_date',currency:'d.currency',amount:'d.total',party:'d.party_id',where:"d.kind='invoice' AND d.status='issued'"},
 credit_notes:{permission:'creditNotes:read',from:"mindcrm.documents d",date:'d.issue_date',currency:'d.currency',amount:'d.total',party:'d.party_id',where:"d.kind='credit_note' AND d.status='issued'"},
 receipts:{permission:'receipts:read',from:"mindcrm.payments d",date:'timezone(t.timezone,d.received_at)::date',currency:'d.currency',amount:'d.amount',party:'d.party_id',where:"d.state='posted'"},
 refunds:{permission:'refunds:read',from:"mindcrm.customer_refunds d JOIN mindcrm.documents i ON(i.tenant_id,i.id)=(d.tenant_id,d.invoice_id)",date:'timezone(t.timezone,d.created_at)::date',currency:'i.currency',amount:'d.amount',party:'i.party_id',where:'TRUE'},
 won_deals:{permission:'deals:read',from:"mindcrm.deals d JOIN mindcrm.pipeline_stages s ON(s.tenant_id,s.id)=(d.tenant_id,d.stage_id)",date:'timezone(t.timezone,d.closed_at)::date',currency:'d.currency',amount:'d.amount',party:'d.party_id',where:"s.outcome='won'"},
 supplier_bills:{permission:'supplierBills:read',from:"mindcrm.supplier_bills d",date:'timezone(t.timezone,d.created_at)::date',currency:'d.currency',amount:'d.amount',party:'d.supplier_id',where:'TRUE'},
 supplier_payments:{permission:'supplierPayments:read',from:"mindcrm.supplier_payments d JOIN mindcrm.supplier_bills b ON(b.tenant_id,b.id)=(d.tenant_id,d.bill_id)",date:'timezone(t.timezone,d.created_at)::date',currency:'b.currency',amount:'d.amount',party:'b.supplier_id',where:'d.reversed_at IS NULL'}
} as const;
function dates(v:z.infer<typeof definition>){if(v.from>v.to||(Date.parse(v.to)-Date.parse(v.from))/86400000>366)throw new BadRequestException('Choose a period of at most 367 days');}
async function permit(c:Context,v:z.infer<typeof definition>){await allow(c,specs[v.metric].permission);if(v.group_by==='customer')await allow(c,(v.metric.startsWith('supplier_')?'suppliers':'organizations')+':read');}
export async function execute(c:Context,body:unknown){
 const v=parse(definition,body);dates(v);await permit(c,v);const s=specs[v.metric];const byParty=v.group_by==='customer';
 const group=byParty?'p.legal_name':v.group_by==='month'?"to_char("+s.date+",'YYYY-MM')":"to_char("+s.date+",'YYYY-MM-DD')";
 const join=byParty?' LEFT JOIN mindcrm.parties p ON(p.tenant_id,p.id)=(d.tenant_id,'+s.party+')':'';
 const rows=(await c.db.query('SELECT '+group+' label,'+(byParty?'p.id party_id,':'')+s.currency+' currency,count(*) count,sum('+s.amount+') amount FROM '+s.from+' JOIN mindcrm.tenants t ON t.id=d.tenant_id'+join+' WHERE d.tenant_id=$1 AND ('+s.where+') AND '+s.date+' BETWEEN $2::date AND $3::date GROUP BY '+group+','+(byParty?'p.id,':'')+s.currency+' ORDER BY '+(byParty?'amount DESC,label':'label,currency')+' LIMIT 1001',[c.tenant,v.from,v.to])).rows;
 return {definition:v,rows:rows.slice(0,1000),truncated:rows.length>1000,method:'Current-state operational totals; not historical accounting statements. Amounts separated by currency.'};
}
export async function save(c:Context,body:unknown){const v=parse(z.object({name:z.string().trim().min(1).max(100),definition}).strict(),body);dates(v.definition);await permit(c,v.definition);await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':reports:'+c.actor]);const n=(await c.db.query('SELECT count(*)::int n FROM mindcrm.saved_reports WHERE tenant_id=$1 AND member_id=$2',[c.tenant,c.actor])).rows[0].n;if(n>=30)throw new ConflictException('Maximum 30 saved reports');return (await c.db.query('INSERT INTO mindcrm.saved_reports(tenant_id,member_id,name,definition) VALUES($1,$2,$3,$4) RETURNING *',[c.tenant,c.actor,v.name,JSON.stringify(v.definition)])).rows[0];}
export async function saved(c:Context){return (await c.db.query('SELECT id,name,definition FROM mindcrm.saved_reports WHERE tenant_id=$1 AND member_id=$2 ORDER BY name',[c.tenant,c.actor])).rows;}
export async function remove(c:Context,id:string){const r=await c.db.query('DELETE FROM mindcrm.saved_reports WHERE tenant_id=$1 AND member_id=$2 AND id=$3 RETURNING id',[c.tenant,c.actor,id]);if(!r.rowCount)throw new NotFoundException();return r.rows[0];}
