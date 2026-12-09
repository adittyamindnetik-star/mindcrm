import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
import {decimal} from './resources';
export async function receiveReturn(c:Context,id:string,body:unknown){
 await allow(c,'stock:write');await allow(c,'stockReturns:write');await allow(c,'challans:read');
 const v=parse(z.object({reason:z.string().trim().min(8).max(1000),lines:z.array(z.object({line_id:uuid,quantity:decimal}).strict()).min(1).max(100)}).strict(),body);
 if(new Set(v.lines.map(x=>x.line_id)).size!==v.lines.length)throw new BadRequestException('Duplicate return lines');
 // Lock parent invoice first, matching the order for credit and dispatch.
 const source=(await c.db.query("SELECT * FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 AND kind='challan' AND status='fulfilled'",[c.tenant,id])).rows[0];if(!source)throw new NotFoundException();
 await c.db.query('SELECT id FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,source.source_document_id]);
 const d=(await c.db.query("SELECT * FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 AND kind='challan' AND status='fulfilled' FOR UPDATE",[c.tenant,id])).rows[0];
 if(!d?.warehouse_id)throw new ConflictException('Original warehouse not available');
 const lines=(await c.db.query(`SELECT l.id,l.catalog_item_id,s.quantity requested,(l.quantity-coalesce((SELECT sum(r.quantity) FROM mindcrm.stock_return_lines r WHERE r.tenant_id=l.tenant_id AND r.source_line_id=l.id),0))>=s.quantity AND s.quantity>0 ok
 FROM mindcrm.document_lines l JOIN mindcrm.catalog_items i ON(i.tenant_id,i.id)=(l.tenant_id,l.catalog_item_id)
 JOIN jsonb_to_recordset($3::jsonb) AS s(line_id uuid,quantity numeric) ON s.line_id=l.id
 WHERE l.tenant_id=$1 AND l.document_id=$2 AND i.track_stock ORDER BY l.catalog_item_id,l.id`,[c.tenant,id,JSON.stringify(v.lines)])).rows;
 if(lines.length!==v.lines.length||lines.some(x=>!x.ok))throw new ConflictException('Return exceeds dispatched quantity or includes non-stock lines');
 const items=[...new Set(lines.map(x=>x.catalog_item_id as string))];
 for(const item of items)await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':'+d.warehouse_id+':'+item]);
 const header=(await c.db.query('INSERT INTO mindcrm.stock_returns(tenant_id,challan_id,warehouse_id,recorded_by,reason) VALUES($1,$2,$3,$4,$5) RETURNING *',[c.tenant,id,d.warehouse_id,c.actor,v.reason])).rows[0];
 for(const l of lines)await c.db.query('INSERT INTO mindcrm.stock_return_lines(tenant_id,return_id,source_line_id,quantity) VALUES($1,$2,$3,$4)',[c.tenant,header.id,l.id,l.requested]);
 for(const item of items){
  const cost=(await c.db.query(`WITH original AS (SELECT lot_id,-quantity_delta quantity,-value_delta value FROM mindcrm.stock_movements WHERE tenant_id=$1 AND operation_key=$2 AND kind='shipment'),
  returned AS (SELECT coalesce(sum(rl.quantity),0) qty,coalesce(sum(rl.quantity) FILTER(WHERE r.id=$3),0) this_qty FROM mindcrm.stock_returns r JOIN mindcrm.stock_return_lines rl ON(rl.tenant_id,rl.return_id)=(r.tenant_id,r.id) JOIN mindcrm.document_lines l ON(l.tenant_id,l.id)=(rl.tenant_id,rl.source_line_id) WHERE r.tenant_id=$1 AND r.challan_id=$4 AND l.catalog_item_id=$5)
  SELECT o.lot_id,returned.this_qty::text qty,CASE WHEN o.value IS NOT NULL THEN round(o.value*returned.qty/o.quantity,2)-round(o.value*(returned.qty-returned.this_qty)/o.quantity,2) END value FROM original o CROSS JOIN returned`,[c.tenant,id+':'+item,header.id,id,item])).rows[0];
  if(!cost)throw new ConflictException('Original shipment ledger is missing');
  await c.db.query("INSERT INTO mindcrm.stock_movements(tenant_id,warehouse_id,catalog_item_id,actor_id,kind,quantity_delta,operation_key,lot_id,value_delta,cost_basis) VALUES($1,$2,$3,$4,'reversal',$5,$6,$7,$8,$9)",[c.tenant,d.warehouse_id,item,c.actor,cost.qty,header.id+':'+item,cost.lot_id,cost.value,cost.value===null?'unknown':'return_original']);
 }
 await audit(c,'stock.return','stock_return',header.id,{challan:id,reason:v.reason,lines:v.lines});return header;
}
export async function readReturn(c:Context,id:string){
 await allow(c,'stockReturns:read');const r=(await c.db.query('SELECT * FROM mindcrm.stock_returns WHERE tenant_id=$1 AND id=$2',[c.tenant,id])).rows[0];if(!r)throw new NotFoundException();
 const lines=(await c.db.query('SELECT r.quantity,l.description,l.unit FROM mindcrm.stock_return_lines r JOIN mindcrm.document_lines l ON(l.tenant_id,l.id)=(r.tenant_id,r.source_line_id) WHERE r.tenant_id=$1 AND r.return_id=$2',[c.tenant,id])).rows;
 return {...r,lines};
}
