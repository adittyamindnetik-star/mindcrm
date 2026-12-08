import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
const version=z.number().int().positive();
export async function start(c:Context,quote:string,body:unknown){
 await allow(c,'recurring:write');await allow(c,'quotations:read');
 const v=parse(z.object({version,start_date:z.string().date(),end_date:z.string().date().optional(),interval_months:z.number().int().min(1).max(12),payment_days:z.number().int().min(0).max(120)}).strict(),body);
 const d=(await c.db.query('SELECT * FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,quote])).rows[0];
 if(!d||d.kind!=='quotation'||d.status!=='accepted'||d.version!==v.version)throw new ConflictException('Accepted current quotation required');
 if(v.end_date&&v.end_date<v.start_date)throw new BadRequestException('End date must follow start date');
 if((await c.db.query("SELECT 1 FROM mindcrm.documents WHERE tenant_id=$1 AND source_document_id=$2 AND kind='invoice'",[c.tenant,quote])).rowCount)throw new ConflictException('Quotation already billed');
 const r=await c.db.query("SELECT count(*)::int total,count(*) FILTER(WHERE i.kind='service' AND NOT i.track_stock)::int eligible FROM mindcrm.document_lines l LEFT JOIN mindcrm.catalog_items i ON(i.tenant_id,i.id)=(l.tenant_id,l.catalog_item_id) WHERE l.tenant_id=$1 AND l.document_id=$2",[c.tenant,quote]);
 if(!r.rows[0].total||r.rows[0].total!==r.rows[0].eligible)throw new BadRequestException('Recurring billing requires catalog service lines only');
 const contract=(await c.db.query('INSERT INTO mindcrm.recurring_contracts(tenant_id,quotation_id,owner_id,start_date,end_date,interval_months,payment_days,next_due) VALUES($1,$2,$3,$4,$5,$6,$7,$4) RETURNING *',[c.tenant,quote,c.actor,v.start_date,v.end_date??null,v.interval_months,v.payment_days])).rows[0];
 await c.db.query('UPDATE mindcrm.documents SET version=version+1 WHERE tenant_id=$1 AND id=$2',[c.tenant,quote]);await audit(c,'recurring.start','contract',contract.id,{quotation:quote});return contract;
}
export async function generate(c:Context,id:string,body:unknown){
 await allow(c,'recurring:write');await allow(c,'invoices:write');
 const v=parse(z.object({version}).strict(),body);
 const r=(await c.db.query(`SELECT r.*,r.next_due::text period,t.base_currency,to_char(timezone(t.timezone,now()),'YYYY-MM') seq_period,timezone(t.timezone,now())::date >= r.next_due is_due FROM mindcrm.recurring_contracts r JOIN mindcrm.tenants t ON t.id=r.tenant_id WHERE r.tenant_id=$1 AND r.id=$2 FOR UPDATE OF r`,[c.tenant,id])).rows[0];
 if(!r)throw new NotFoundException();if(r.state!=='active'||r.version!==v.version||!r.is_due)throw new ConflictException('Current due active contract required');
 const d=(await c.db.query("SELECT * FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 AND kind='quotation' AND status='accepted'",[c.tenant,r.quotation_id])).rows[0];if(!d)throw new ConflictException('Accepted template unavailable');
 const n=(await c.db.query("SELECT mindcrm.next_document_number('invoice',$1) n",[r.seq_period])).rows[0].n;
 const inv=(await c.db.query(`INSERT INTO mindcrm.documents(tenant_id,kind,number,title,party_id,contact_id,deal_id,owner_id,source_document_id,status,currency,exchange_rate,billing_snapshot,subtotal,discount_total,tax_total,recurring_contract_id,billing_period,due_date)
 SELECT $1,'invoice',$2,$3,$4,$5,$6,$7,$8,'issued',$9,$10,$11,$12,$13,$14,$15,$16,(timezone(t.timezone,now())::date+$17::int) FROM mindcrm.tenants t WHERE t.id=$1 RETURNING id,number`,[c.tenant,'IN-'+r.seq_period+'-'+n,d.title,d.party_id,d.contact_id,d.deal_id,c.actor,d.id,d.currency,d.exchange_rate,JSON.stringify(d.billing_snapshot),d.subtotal,d.discount_total,d.tax_total,id,r.period,r.payment_days])).rows[0];
 await c.db.query('INSERT INTO mindcrm.document_lines(tenant_id,document_id,catalog_item_id,source_line_id,position,description,unit,quantity,unit_price,discount_rate,tax_rate) SELECT tenant_id,$3,catalog_item_id,id,position,description,unit,quantity,unit_price,discount_rate,tax_rate FROM mindcrm.document_lines WHERE tenant_id=$1 AND document_id=$2',[c.tenant,d.id,inv.id]);
 await c.db.query(`UPDATE mindcrm.recurring_contracts SET cycle_no=cycle_no+1,next_due=(start_date+make_interval(months=>interval_months*(cycle_no+1)))::date,state=CASE WHEN end_date IS NOT NULL AND (start_date+make_interval(months=>interval_months*(cycle_no+1)))::date>end_date THEN 'completed' ELSE 'active' END,version=version+1 WHERE tenant_id=$1 AND id=$2`,[c.tenant,id]);
 await audit(c,'recurring.generate','invoice',inv.id,{contract:id,period:r.period});return inv;
}
export async function cancel(c:Context,id:string,body:unknown){await allow(c,'recurring:write');const v=parse(z.object({version,reason:z.string().trim().min(3).max(1000)}).strict(),body);const r=await c.db.query("UPDATE mindcrm.recurring_contracts SET state='cancelled',version=version+1 WHERE tenant_id=$1 AND id=$2 AND version=$3 AND state='active' RETURNING id",[c.tenant,id,v.version]);if(!r.rowCount)throw new ConflictException('Contract changed or inactive');await audit(c,'recurring.cancel','contract',id,{reason:v.reason});return r.rows[0];}
