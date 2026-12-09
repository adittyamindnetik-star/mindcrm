import {Context,allow,parse,uuid,permissionScope,assertOwner} from './db';
import {BadRequestException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
export async function subscription(c:Context){
 const s=(await c.db.query('SELECT plan,state,period_start,period_end,version FROM mindcrm.platform_subscriptions WHERE tenant_id=$1',[c.tenant])).rows[0];
 return s||{plan:'trial',state:'unconfigured',period_start:null,period_end:null,version:0};
}
export async function contribution(c:Context){
 for(const p of ['invoices','creditNotes','challans','stockMovements','organizations'])await allow(c,p+':read');
 // Billed net sales less issued credits and known dispatched inventory cost.
 // Timing may differ between billing and delivery; this is not accounting profit.
 return (await c.db.query(`WITH billed AS (
 SELECT party_id,currency,sum(CASE WHEN kind='credit_note' THEN -(subtotal-discount_total) ELSE subtotal-discount_total END) net_sales
 FROM mindcrm.documents WHERE tenant_id=$1 AND kind IN ('invoice','credit_note') AND status='issued' GROUP BY party_id,currency
 ), shipped AS (
 SELECT party_id,currency,sum(cost) known_cost,sum(unknown) unknown_movements FROM (
 SELECT d.party_id,d.currency,coalesce(sum(-m.value_delta),0) cost,count(m.id) FILTER(WHERE m.value_delta IS NULL) unknown FROM mindcrm.documents d JOIN mindcrm.stock_movements m ON m.tenant_id=d.tenant_id AND split_part(m.operation_key,':',1)=d.id::text AND m.kind='shipment' WHERE d.tenant_id=$1 AND d.kind='challan' AND d.status='fulfilled' GROUP BY d.party_id,d.currency
 UNION ALL SELECT d.party_id,d.currency,coalesce(sum(-m.value_delta),0),count(m.id) FILTER(WHERE m.value_delta IS NULL) FROM mindcrm.stock_returns r JOIN mindcrm.documents d ON(d.tenant_id,d.id)=(r.tenant_id,r.challan_id) JOIN mindcrm.stock_movements m ON m.tenant_id=r.tenant_id AND split_part(m.operation_key,':',1)=r.id::text AND m.kind='reversal' WHERE r.tenant_id=$1 GROUP BY d.party_id,d.currency
 ) x GROUP BY party_id,currency
 ) SELECT p.legal_name customer,b.currency,b.net_sales,coalesce(s.known_cost,0) known_dispatched_cost,
 coalesce(s.unknown_movements,0) uncosted_movements,
 CASE WHEN coalesce(s.unknown_movements,0)=0 THEN b.net_sales-coalesce(s.known_cost,0) END contribution
 FROM billed b JOIN mindcrm.parties p ON p.tenant_id=$1 AND p.id=b.party_id LEFT JOIN shipped s ON(s.party_id,s.currency)=(b.party_id,b.currency)
 ORDER BY b.net_sales DESC LIMIT 100`,[c.tenant])).rows;
}
export async function proposal(c:Context,id:string){
 const d=(await c.db.query("SELECT * FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 AND kind='quotation'",[c.tenant,id])).rows[0];
 if(!d)throw new NotFoundException();await assertOwner(c,await permissionScope(c,'quotations:read'),d.owner_id);
 if(!['approved','sent','accepted'].includes(d.status))throw new BadRequestException('Approved quotation required for a commercial proposal');
 const lines=(await c.db.query('SELECT description,quantity,unit,unit_price,line_net,line_tax FROM mindcrm.document_lines WHERE tenant_id=$1 AND document_id=$2 ORDER BY position',[c.tenant,id])).rows;
 const tenant=(await c.db.query('SELECT t.legal_name,coalesce(s.brand_name,t.legal_name) brand FROM mindcrm.tenants t LEFT JOIN mindcrm.workspace_settings s ON s.tenant_id=t.id WHERE t.id=$1',[c.tenant])).rows[0];
 return {title:d.title,number:d.number,provider:tenant.brand,customer:d.billing_snapshot?.legal_name||'Customer',currency:d.currency,issue_date:d.issue_date,expires_on:d.expires_on,lines,subtotal:d.subtotal,discount_total:d.discount_total,tax_total:d.tax_total,total:d.total,
 notice:'Prepared from the approved quotation. No extra scope, pricing, guarantees or payment terms have been invented.'};
}
