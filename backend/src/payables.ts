import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
const amount=z.string().regex(/^\d{1,12}(\.\d{1,2})?$/);
const text=z.string().trim().min(1).max(200);
export async function createBill(c:Context,body:unknown){
 await allow(c,'supplierBills:write');await allow(c,'purchaseOrders:read');
 const v=parse(z.object({receipt_id:uuid,reference:text,amount,due_date:z.string().date()}).strict(),body);
 const d=(await c.db.query("SELECT r.*,p.kind source_kind,p.party_id source_party FROM mindcrm.documents r JOIN mindcrm.documents p ON(p.tenant_id,p.id)=(r.tenant_id,r.source_document_id) WHERE r.tenant_id=$1 AND r.id=$2 AND r.kind='goods_receipt' AND r.status='fulfilled' FOR UPDATE OF r",[c.tenant,v.receipt_id])).rows[0];
 if(!d||d.source_kind!=='purchase_order'||d.source_party!==d.party_id)throw new ConflictException('Matched goods receipt required');
 const check=(await c.db.query('SELECT $1::numeric=$2::numeric exact',[v.amount,d.total])).rows[0];
 if(!check.exact)throw new BadRequestException('Supplier invoice must exactly match received PO amount; variances require separate review');
 const r=(await c.db.query('INSERT INTO mindcrm.supplier_bills(tenant_id,supplier_id,receipt_id,reference,currency,amount,due_date,recorded_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[c.tenant,d.party_id,d.id,v.reference,d.currency,v.amount,v.due_date,c.actor])).rows[0];
 await audit(c,'supplier_bill.match','supplier_bill',r.id,{receipt:d.id,reference:v.reference});return r;
}
export async function payBill(c:Context,id:string,body:unknown){
 await allow(c,'supplierPayments:write');const v=parse(z.object({amount,method:text,reference:text,version:z.number().int().positive()}).strict(),body);if(Number(v.amount)<=0)throw new BadRequestException('Positive payment required');
 const b=(await c.db.query('SELECT * FROM mindcrm.supplier_bills WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id])).rows[0];if(!b)throw new NotFoundException();if(b.version!==v.version)throw new ConflictException('Bill changed; refresh');
 const ok=(await c.db.query('SELECT outstanding >= $3::numeric ok FROM mindcrm.supplier_balances WHERE tenant_id=$1 AND id=$2',[c.tenant,id,v.amount])).rows[0].ok;
 if(!ok)throw new ConflictException('Payment exceeds supplier balance');
 const r=(await c.db.query('INSERT INTO mindcrm.supplier_payments(tenant_id,bill_id,amount,method,reference,recorded_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[c.tenant,id,v.amount,v.method,v.reference,c.actor])).rows[0];
 await c.db.query('UPDATE mindcrm.supplier_bills SET version=version+1 WHERE tenant_id=$1 AND id=$2',[c.tenant,id]);await audit(c,'supplier_payment.post','supplier_payment',r.id,{bill:id,amount:v.amount});return r;
}
export async function reverse(c:Context,id:string,body:unknown){
 await allow(c,'supplierPayments:reverse');const v=parse(z.object({reason:z.string().trim().min(3).max(1000)}).strict(),body);
 const p=(await c.db.query('SELECT * FROM mindcrm.supplier_payments WHERE tenant_id=$1 AND id=$2',[c.tenant,id])).rows[0];if(!p)throw new NotFoundException();
 await c.db.query('SELECT id FROM mindcrm.supplier_bills WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,p.bill_id]);
 const r=await c.db.query('UPDATE mindcrm.supplier_payments SET reversed_at=now(),reversed_by=$3,reversal_reason=$4 WHERE tenant_id=$1 AND id=$2 AND reversed_at IS NULL RETURNING id',[c.tenant,id,c.actor,v.reason]);if(!r.rowCount)throw new ConflictException('Already reversed');
 await c.db.query('UPDATE mindcrm.supplier_bills SET version=version+1 WHERE tenant_id=$1 AND id=$2',[c.tenant,p.bill_id]);await audit(c,'supplier_payment.reverse','supplier_payment',id,{reason:v.reason});return r.rows[0];
}
