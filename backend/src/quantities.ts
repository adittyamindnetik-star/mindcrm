import {BadRequestException,ConflictException} from '@nestjs/common';
import {z} from 'zod';
import {Context,uuid} from './db';
import {decimal} from './resources';
export const quantitySelection=z.array(z.object({line_id:uuid,quantity:decimal}).strict()).min(1).max(100).optional();
export type Selection={line_ids?:string[];quantities?:{line_id:string;quantity:string}[]};
export type Chosen={line_id:string;quantity:string};
export async function remaining(c:Context,id:string,kind:'invoice'|'goods_receipt'|'challan',selection:Selection){
 if(selection.line_ids&&selection.quantities)throw new BadRequestException('Choose line IDs or quantities, not both');
 const rows=(await c.db.query(`SELECT l.id,(l.quantity-coalesce(u.qty,0))::text remaining, l.quantity::text original,
 l.unit_price,l.discount_rate,l.tax_rate,l.line_net,l.line_tax,round(l.quantity*l.unit_price,2) gross,
 coalesce(u.gross,0) used_gross,coalesce(u.net,0) used_net,coalesce(u.tax,0) used_tax
 FROM mindcrm.document_lines l LEFT JOIN LATERAL (
 SELECT sum(x.quantity) qty,sum(round(x.quantity*x.unit_price,2)) gross,sum(x.line_net) net,sum(x.line_tax) tax
 FROM mindcrm.document_lines x JOIN mindcrm.documents d ON(d.tenant_id,d.id)=(x.tenant_id,x.document_id)
 WHERE x.tenant_id=l.tenant_id AND x.source_line_id=l.id AND ((d.kind=$3 AND d.status=CASE WHEN $3='invoice' THEN 'issued' ELSE 'fulfilled' END) OR ($3='challan' AND d.kind='credit_note' AND d.status='issued'))
 )u ON true WHERE l.tenant_id=$1 AND l.document_id=$2 AND l.quantity>coalesce(u.qty,0) ORDER BY l.position`,[c.tenant,id,kind])).rows;
 const chosen:Chosen[]=selection.quantities|| (selection.line_ids||rows.map(r=>r.id)).map(line_id=>({line_id,quantity:rows.find(r=>r.id===line_id)?.remaining||'0'}));
 if(!chosen.length||new Set(chosen.map(x=>x.line_id)).size!==chosen.length)throw new ConflictException('Choose distinct remaining lines');
 let complete=chosen.length===rows.length;
 for(const x of chosen){
  const r=rows.find(r=>r.id===x.line_id);if(!r)throw new ConflictException('Line already processed or invalid');
  // All monetary comparisons use exact PostgreSQL numeric arithmetic. A split is
  // allowed only if posted amounts + this amount + the remaining amount exactly
  // reconcile to the source line gross, net and tax. No hidden rounding drift.
  const check=(await c.db.query(`WITH q AS (SELECT $1::numeric requested,$2::numeric remaining,$3::numeric price,$4::numeric discount,$5::numeric tax),
 parts AS (SELECT requested,remaining,round(requested*price,2) g1,round((remaining-requested)*price,2) g2,discount,tax FROM q),
 net AS (SELECT *,round(g1*(1-discount/100),2) n1,round(g2*(1-discount/100),2) n2 FROM parts)
 SELECT requested>0 AND requested<=remaining valid,requested=remaining full,
 g1+g2+$6::numeric=$7::numeric AND n1+n2+$8::numeric=$9::numeric AND round(n1*tax/100,2)+round(n2*tax/100,2)+$10::numeric=$11::numeric balanced FROM net`,[x.quantity,r.remaining,r.unit_price,r.discount_rate,r.tax_rate,r.used_gross,r.gross,r.used_net,r.line_net,r.used_tax,r.line_tax])).rows[0];
  if(!check.valid)throw new ConflictException('Requested quantity exceeds remaining amount or is not positive');
  if(!check.balanced)throw new ConflictException('This quantity split would introduce currency rounding drift; choose a different quantity or complete the line');
  if(!check.full)complete=false;
 }
 return {chosen,complete,rows};
}
export async function copySelected(c:Context,source:string,target:string,chosen:Chosen[]){
 await c.db.query(`INSERT INTO mindcrm.document_lines(tenant_id,document_id,catalog_item_id,source_line_id,position,description,unit,quantity,unit_price,discount_rate,tax_rate)
 SELECT l.tenant_id,$3,l.catalog_item_id,l.id,l.position,l.description,l.unit,s.quantity,l.unit_price,l.discount_rate,l.tax_rate
 FROM mindcrm.document_lines l JOIN jsonb_to_recordset($4::jsonb) AS s(line_id uuid,quantity numeric) ON s.line_id=l.id
 WHERE l.tenant_id=$1 AND l.document_id=$2`,[c.tenant,source,target,JSON.stringify(chosen)]);
}
