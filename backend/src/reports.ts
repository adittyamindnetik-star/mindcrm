import {BadRequestException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
export async function report(c:Context,query:unknown){
 await allow(c,'dashboard:read');for(const p of ['deals','invoices','creditNotes','receipts','refunds','supplierBills','supplierPayments','targets','employees','sbu'])await allow(c,p+':read');
 const v=parse(z.object({from:z.string().date(),to:z.string().date()}).strict(),query);
 if(v.from>v.to||(Date.parse(v.to)-Date.parse(v.from))/86400000>366)throw new BadRequestException('Choose a period of at most 367 days');
 const params=[c.tenant,v.from,v.to];
 const sums=(await c.db.query(`WITH tenant AS (SELECT timezone FROM mindcrm.tenants WHERE id=$1),
 metrics AS (
 SELECT currency,'invoiced' metric,sum(total) amount FROM mindcrm.documents WHERE tenant_id=$1 AND kind='invoice' AND status='issued' AND issue_date BETWEEN $2 AND $3 GROUP BY currency
 UNION ALL SELECT currency,'credit_notes',sum(total) FROM mindcrm.documents WHERE tenant_id=$1 AND kind='credit_note' AND status='issued' AND issue_date BETWEEN $2 AND $3 GROUP BY currency
 UNION ALL SELECT p.currency,'cash_received',sum(p.amount) FROM mindcrm.payments p CROSS JOIN tenant t WHERE p.tenant_id=$1 AND p.state='posted' AND timezone(t.timezone,p.received_at)::date BETWEEN $2 AND $3 GROUP BY p.currency
 UNION ALL SELECT d.currency,'customer_refunds',sum(r.amount) FROM mindcrm.customer_refunds r JOIN mindcrm.documents d ON(d.tenant_id,d.id)=(r.tenant_id,r.invoice_id) CROSS JOIN tenant t WHERE r.tenant_id=$1 AND timezone(t.timezone,r.created_at)::date BETWEEN $2 AND $3 GROUP BY d.currency
 UNION ALL SELECT d.currency,'won_deals',sum(d.amount) FROM mindcrm.deals d JOIN mindcrm.pipeline_stages s ON(s.tenant_id,s.id)=(d.tenant_id,d.stage_id) CROSS JOIN tenant t WHERE d.tenant_id=$1 AND s.outcome='won' AND timezone(t.timezone,d.closed_at)::date BETWEEN $2 AND $3 GROUP BY d.currency
 UNION ALL SELECT b.currency,'supplier_bills',sum(b.amount) FROM mindcrm.supplier_bills b CROSS JOIN tenant t WHERE b.tenant_id=$1 AND timezone(t.timezone,b.created_at)::date BETWEEN $2 AND $3 GROUP BY b.currency
 UNION ALL SELECT b.currency,'supplier_payments',sum(p.amount) FROM mindcrm.supplier_payments p JOIN mindcrm.supplier_bills b ON(b.tenant_id,b.id)=(p.tenant_id,p.bill_id) CROSS JOIN tenant t WHERE p.tenant_id=$1 AND p.reversed_at IS NULL AND timezone(t.timezone,p.created_at)::date BETWEEN $2 AND $3 GROUP BY b.currency)
 SELECT currency,metric,amount FROM metrics ORDER BY currency,metric`,params)).rows;
 const targets=(await c.db.query(`SELECT st.id,st.period_start,st.period_end,st.currency,st.target,coalesce(m.display_name,b.name,'Company-wide') scope,
 coalesce((SELECT sum(d.amount) FROM mindcrm.deals d JOIN mindcrm.pipeline_stages ps ON(ps.tenant_id,ps.id)=(d.tenant_id,d.stage_id) LEFT JOIN mindcrm.members own ON(own.tenant_id,own.id)=(d.tenant_id,d.owner_id) CROSS JOIN mindcrm.tenants t WHERE t.id=st.tenant_id AND d.tenant_id=st.tenant_id AND ps.outcome='won' AND d.currency=st.currency AND timezone(t.timezone,d.closed_at)::date BETWEEN st.period_start AND st.period_end AND (st.member_id IS NULL OR st.member_id=d.owner_id) AND(st.business_unit_id IS NULL OR st.business_unit_id=own.business_unit_id)),0) actual
 FROM mindcrm.sales_targets st LEFT JOIN mindcrm.members m ON(m.tenant_id,m.id)=(st.tenant_id,st.member_id) LEFT JOIN mindcrm.business_units b ON(b.tenant_id,b.id)=(st.tenant_id,st.business_unit_id) WHERE st.tenant_id=$1 AND st.period_start<=$3 AND st.period_end>=$2 ORDER BY st.period_start,st.id`,params)).rows;
 return {from:v.from,to:v.to,metrics:sums,targets,method:'Current-state operational report; not historical accrual accounting. Currency amounts are not combined. Target actuals use the entire target period.'};
}
export async function target(c:Context,body:unknown){
 await allow(c,'targets:write');const v=parse(z.object({period_start:z.string().date(),period_end:z.string().date(),target:z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),member_id:uuid.optional(),business_unit_id:uuid.optional()}).strict(),body);
 if(v.period_start>v.period_end||Number(v.target)<=0||v.member_id&&v.business_unit_id)throw new BadRequestException('Valid target and at most one scope required');
 const r=(await c.db.query('INSERT INTO mindcrm.sales_targets(tenant_id,member_id,business_unit_id,period_start,period_end,currency,target) SELECT id,$2,$3,$4,$5,base_currency,$6 FROM mindcrm.tenants WHERE id=$1 RETURNING *',[c.tenant,v.member_id??null,v.business_unit_id??null,v.period_start,v.period_end,v.target])).rows[0];await audit(c,'target.create','sales_target',r.id,{target:v.target});return r;
}
