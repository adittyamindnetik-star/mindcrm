import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
import {quantitySelection,remaining,copySelected,Chosen} from './quantities';
const version=z.number().int().positive();
async function lock(c:Context,id:string){const r=await c.db.query('SELECT * FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id]);if(!r.rowCount)throw new NotFoundException();return r.rows[0];}
async function number(c:Context,kind:string,prefix:string){const p=(await c.db.query("SELECT to_char(timezone(timezone,now()),'YYYY-MM') period FROM mindcrm.tenants WHERE id=$1",[c.tenant])).rows[0].period;const n=(await c.db.query('SELECT mindcrm.next_document_number($1,$2) n',[kind,p])).rows[0].n;return prefix+'-'+p+'-'+n;}
async function duplicate(c:Context,id:string,kind:string){if((await c.db.query('SELECT 1 FROM mindcrm.documents WHERE tenant_id=$1 AND source_document_id=$2 AND kind=$3',[c.tenant,id,kind])).rowCount)throw new ConflictException('Source document already processed');}
async function clone(c:Context,d:any,kind:string,prefix:string,status:string,party:string,warehouse:string|null,selected?:Chosen[]){const num=await number(c,kind,prefix);const r=await c.db.query('INSERT INTO mindcrm.documents(tenant_id,kind,number,title,party_id,owner_id,source_document_id,status,currency,exchange_rate,subtotal,discount_total,tax_total,billing_snapshot,warehouse_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id,number',[c.tenant,kind,num,d.title,party,c.actor,d.id,status,d.currency,d.exchange_rate,d.subtotal,d.discount_total,d.tax_total,JSON.stringify(d.billing_snapshot),warehouse]);const id=r.rows[0].id;if(selected)await copySelected(c,d.id,id,selected);else await c.db.query('INSERT INTO mindcrm.document_lines(tenant_id,document_id,catalog_item_id,source_line_id,position,description,unit,quantity,unit_price,discount_rate,tax_rate) SELECT tenant_id,$3,catalog_item_id,id,position,description,unit,quantity,unit_price,discount_rate,tax_rate FROM mindcrm.document_lines WHERE tenant_id=$1 AND document_id=$2',[c.tenant,d.id,id]);if(selected)await c.db.query('UPDATE mindcrm.documents d SET subtotal=x.gross,discount_total=x.gross-x.net,tax_total=x.tax FROM (SELECT coalesce(sum(round(quantity*unit_price,2)),0) gross,coalesce(sum(line_net),0) net,coalesce(sum(line_tax),0) tax FROM mindcrm.document_lines WHERE tenant_id=$1 AND document_id=$2)x WHERE d.tenant_id=$1 AND d.id=$2',[c.tenant,id]);return r.rows[0];}
export async function requisitionPO(c:Context,id:string,body:unknown){await allow(c,'purchaseOrders:write');const v=parse(z.object({version,supplier_id:uuid}).strict(),body);const d=await lock(c,id);if(!['internal_requisition','external_requisition'].includes(d.kind)||d.status!=='approved'||d.version!==v.version)throw new ConflictException('Approved current requisition required');await allow(c,(d.kind==='internal_requisition'?'internalRequisitions':'externalRequisitions')+':read');if(d.kind==='external_requisition'&&d.party_id!==v.supplier_id)throw new BadRequestException('Supplier must match requisition');const s=(await c.db.query('SELECT to_jsonb(p) - \'tenant_id\' snapshot FROM mindcrm.parties p WHERE tenant_id=$1 AND id=$2 AND active AND is_supplier',[c.tenant,v.supplier_id])).rows[0];if(!s)throw new BadRequestException('Active supplier required');await duplicate(c,id,'purchase_order');const result=await clone(c,{...d,billing_snapshot:s.snapshot},'purchase_order','PO','draft',v.supplier_id,null);await audit(c,'requisition.convert','purchase_order',result.id,{source:id});return result;}
export async function acceptPO(c:Context,id:string,body:unknown){await allow(c,'purchaseOrders:write');const v=parse(z.object({version}).strict(),body);const d=await lock(c,id);if(d.kind!=='purchase_order'||d.status!=='approved'||d.version!==v.version)throw new ConflictException('Approved current PO required');await c.db.query("UPDATE mindcrm.documents SET status='accepted',version=version+1,accepted_at=now() WHERE tenant_id=$1 AND id=$2",[c.tenant,id]);await audit(c,'purchase_order.accept','purchase_order',id,{});return {id};}
async function move(c:Context,source:string,target:string,warehouse:string,dir:1|-1,lots:Record<string,string>={}){
 if(!(await c.db.query('SELECT 1 FROM mindcrm.warehouses WHERE tenant_id=$1 AND id=$2',[c.tenant,warehouse])).rowCount)throw new BadRequestException('Warehouse not found');
 const items=(await c.db.query(`SELECT l.catalog_item_id id,sum(l.quantity)::text quantity,sum(l.line_net)::text receipt_net FROM mindcrm.document_lines l JOIN mindcrm.catalog_items i ON (i.tenant_id,i.id)=(l.tenant_id,l.catalog_item_id) WHERE l.tenant_id=$1 AND l.document_id=$2 AND i.track_stock GROUP BY l.catalog_item_id ORDER BY l.catalog_item_id`,[c.tenant,source])).rows;
 // All stock commands must take the same transaction advisory locks in sorted key order.
 for(const item of items)await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':'+warehouse+':'+item.id]);
 for(const item of items){if(dir===-1){const r=await c.db.query(`SELECT coalesce((SELECT sum(quantity_delta) FROM mindcrm.stock_movements WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3),0)-coalesce((SELECT sum(quantity) FROM mindcrm.stock_reservations WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3 AND state='active'),0) >= $4::numeric ok`,[c.tenant,warehouse,item.id,item.quantity]);if(!r.rows[0].ok)throw new ConflictException('Insufficient available stock');}
 await c.db.query('INSERT INTO mindcrm.stock_movements(tenant_id,warehouse_id,catalog_item_id,actor_id,kind,quantity_delta,operation_key,value_delta,cost_basis,lot_id) VALUES($1,$2,$3,$4,$5,$6::numeric*$7,$8,$9,$10,$11)',[c.tenant,warehouse,item.id,c.actor,dir===1?'receipt':'shipment',item.quantity,dir,target+':'+item.id,dir===1?item.receipt_net:null,dir===1?'receipt_net':null,lots[item.id]??null]);}
 return items.length;
}
const selection=z.object({version,warehouse_id:uuid,line_ids:z.array(uuid).min(1).max(100).optional(),quantities:quantitySelection,lots:z.record(uuid).optional()}).strict();
export async function receivePO(c:Context,id:string,body:unknown){
 await allow(c,'purchaseOrders:write');await allow(c,'stock:write');const v=parse(selection,body);const d=await lock(c,id);
 if(d.kind!=='purchase_order'||!['accepted','partially_fulfilled'].includes(d.status)||d.version!==v.version)throw new ConflictException('Accepted current purchase order required');
 const s=await remaining(c,id,'goods_receipt',v);const result=await clone(c,d,'goods_receipt','GR','fulfilled',d.party_id,v.warehouse_id,s.chosen);const items=await move(c,result.id,result.id,v.warehouse_id,1,v.lots);
 await c.db.query('UPDATE mindcrm.documents SET status=$3,version=version+1 WHERE tenant_id=$1 AND id=$2',[c.tenant,id,s.complete?'fulfilled':'partially_fulfilled']);await audit(c,'purchase_order.receive','goods_receipt',result.id,{source:id,stock_items:items});return result;
}
export async function deliverInvoice(c:Context,id:string,body:unknown){
 await allow(c,'challans:write');await allow(c,'invoices:read');await allow(c,'stock:write');const v=parse(selection,body);const d=await lock(c,id);
 if(d.kind!=='invoice'||d.status!=='issued'||d.version!==v.version)throw new ConflictException('Issued current invoice required');
 const s=await remaining(c,id,'challan',v);const result=await clone(c,d,'challan','CH','fulfilled',d.party_id,v.warehouse_id,s.chosen);await consumeReservations(c,id,s.chosen,v.warehouse_id,v.lots);const items=await move(c,result.id,result.id,v.warehouse_id,-1,v.lots);await c.db.query('UPDATE mindcrm.documents SET version=version+1 WHERE tenant_id=$1 AND id=$2',[c.tenant,id]);await audit(c,'invoice.deliver','challan',result.id,{source:id,stock_items:items});return result;
}
export async function transfer(c:Context,body:unknown){
 await allow(c,'stock:write');const v=parse(z.object({item_id:uuid,from:uuid,to:uuid,quantity:z.string().regex(/^\d{1,12}(\.\d{1,4})?$/),reference:uuid,lot_id:uuid.optional()}).strict(),body);
 if(v.from===v.to||Number(v.quantity)<=0)throw new BadRequestException('Distinct warehouses and positive quantity required');
 const t=c.tenant;const item=(await c.db.query('SELECT id FROM mindcrm.catalog_items WHERE tenant_id=$1 AND id=$2 AND active AND track_stock',[t,v.item_id])).rows[0];if(!item)throw new BadRequestException('Stock-tracked item required');
 if((await c.db.query('SELECT id FROM mindcrm.warehouses WHERE tenant_id=$1 AND id=ANY($2::uuid[])',[t,[v.from,v.to]])).rowCount!==2)throw new BadRequestException('Warehouse not found');
 for(const warehouse of [v.from,v.to].sort())await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[t+':'+warehouse+':'+v.item_id]);
 const available=(await c.db.query(`SELECT coalesce((SELECT sum(quantity_delta) FROM mindcrm.stock_movements WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3),0)-coalesce((SELECT sum(quantity) FROM mindcrm.stock_reservations WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3 AND state='active'),0) >= $4::numeric ok`,[t,v.from,v.item_id,v.quantity])).rows[0].ok;
 if(!available)throw new ConflictException('Insufficient available stock');
 for(const [w,kind,sign] of [[v.from,'transfer_out',-1],[v.to,'transfer_in',1]])await c.db.query('INSERT INTO mindcrm.stock_movements(tenant_id,warehouse_id,catalog_item_id,actor_id,kind,quantity_delta,operation_key,lot_id) VALUES($1,$2,$3,$4,$5,$6::numeric*$7,$8,$9)',[t,w,v.item_id,c.actor,kind,v.quantity,sign,v.reference+':'+kind,v.lot_id??null]);
 await audit(c,'stock.transfer','catalog_item',v.item_id,v);return {reference:v.reference};
}

async function consumeReservations(c:Context,invoice:string,lines:Chosen[],warehouse:string,lots:Record<string,string>={}){
 const r=(await c.db.query("SELECT r.* FROM mindcrm.stock_reservations r JOIN mindcrm.document_lines l ON(l.tenant_id,l.id)=(r.tenant_id,r.document_line_id) WHERE r.tenant_id=$1 AND l.document_id=$2 AND l.id=ANY($3::uuid[]) AND r.state='active' ORDER BY r.catalog_item_id",[c.tenant,invoice,lines.map(x=>x.line_id)])).rows;
 if(r.some(x=>Number(x.quantity)!==Number(lines.find(l=>l.line_id===x.document_line_id)?.quantity)))throw new ConflictException('Release the full-line reservation before partial dispatch');
 if(r.some(x=>x.lot_id&&x.lot_id!==lots[x.catalog_item_id]))throw new ConflictException('Dispatch must use the reserved lot or serial');
 if(r.some(x=>x.warehouse_id!==warehouse))throw new ConflictException('Release reservations in other warehouses before dispatch');
 // Locks for all selected tracked items, in the same sorted order as movement.
 const items=(await c.db.query('SELECT DISTINCT catalog_item_id id FROM mindcrm.document_lines WHERE tenant_id=$1 AND id=ANY($2::uuid[]) AND catalog_item_id IS NOT NULL ORDER BY id',[c.tenant,lines.map(x=>x.line_id)])).rows;
 for(const x of items)await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':'+warehouse+':'+x.id]);
 if(r.length)await c.db.query("UPDATE mindcrm.stock_reservations SET state='consumed' WHERE tenant_id=$1 AND id=ANY($2::uuid[]) AND state='active'",[c.tenant,r.map(x=>x.id)]);
}
export async function reserve(c:Context,id:string,body:unknown){
 await allow(c,'stock:write');await allow(c,'invoices:read');const v=parse(z.object({version,warehouse_id:uuid,line_ids:z.array(uuid).min(1).max(100),lots:z.record(uuid).optional()}).strict(),body);const d=await lock(c,id);if(d.kind!=='invoice'||d.status!=='issued'||d.version!==v.version)throw new ConflictException('Current invoice required');
 const s=await remaining(c,id,'challan',{line_ids:v.line_ids});
 if(!(await c.db.query('SELECT 1 FROM mindcrm.warehouses WHERE tenant_id=$1 AND id=$2',[c.tenant,v.warehouse_id])).rowCount)throw new BadRequestException('Warehouse not found');
 const lines=(await c.db.query('SELECT l.id,l.catalog_item_id,l.quantity,i.tracking_mode FROM mindcrm.document_lines l JOIN mindcrm.catalog_items i ON(i.tenant_id,i.id)=(l.tenant_id,l.catalog_item_id) WHERE l.tenant_id=$1 AND l.id=ANY($2::uuid[]) AND i.track_stock ORDER BY l.catalog_item_id,l.id',[c.tenant,s.chosen.map(x=>x.line_id)])).rows;
 if(lines.length!==s.chosen.length)throw new BadRequestException('Select stock-tracked lines only');
 for(const item of [...new Set(lines.map(x=>x.catalog_item_id as string))])await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':'+v.warehouse_id+':'+item]);
 for(const l of lines){
 const quantity=s.chosen.find(x=>x.line_id===l.id)!.quantity;
 const lot=v.lots?.[l.catalog_item_id]??null;
 if(l.tracking_mode!=='none'&&!lot||l.tracking_mode==='none'&&lot)throw new BadRequestException('Select a matching lot or serial for tracked items only');
 if(l.tracking_mode==='serial'&&Number(quantity)!==1)throw new BadRequestException('Serial reservation must be one unit');
 if(lot){const valid=(await c.db.query("SELECT coalesce((SELECT sum(quantity_delta) FROM mindcrm.stock_movements WHERE tenant_id=$1 AND warehouse_id=$2 AND lot_id=$3),0)-coalesce((SELECT sum(quantity) FROM mindcrm.stock_reservations WHERE tenant_id=$1 AND warehouse_id=$2 AND lot_id=$3 AND state='active'),0)>=$4::numeric AND EXISTS(SELECT 1 FROM mindcrm.stock_lots l JOIN mindcrm.tenants t ON t.id=l.tenant_id WHERE l.tenant_id=$1 AND l.id=$3 AND l.catalog_item_id=$5 AND (l.expiry_date IS NULL OR l.expiry_date>=timezone(t.timezone,now())::date)) ok",[c.tenant,v.warehouse_id,lot,quantity,l.catalog_item_id])).rows[0].ok;if(!valid)throw new ConflictException('Lot unavailable, expired or already reserved');}
 const ok=(await c.db.query("SELECT coalesce((SELECT sum(quantity_delta) FROM mindcrm.stock_movements WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3),0)-coalesce((SELECT sum(quantity) FROM mindcrm.stock_reservations WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3 AND state='active'),0)>=$4::numeric ok",[c.tenant,v.warehouse_id,l.catalog_item_id,quantity])).rows[0].ok;
 if(!ok)throw new ConflictException('Insufficient available stock');
 await c.db.query('INSERT INTO mindcrm.stock_reservations(tenant_id,warehouse_id,catalog_item_id,document_line_id,quantity,lot_id) VALUES($1,$2,$3,$4,$5,$6)',[c.tenant,v.warehouse_id,l.catalog_item_id,l.id,quantity,lot]);}
 await audit(c,'stock.reserve','invoice',id,{warehouse:v.warehouse_id,lines:s.chosen});return {reserved:lines.length};
}
export async function release(c:Context,id:string,body:unknown){
 await allow(c,'stock:write');const v=parse(z.object({reason:z.string().trim().min(3).max(1000)}).strict(),body);
 const r=(await c.db.query('SELECT r.*,l.document_id FROM mindcrm.stock_reservations r JOIN mindcrm.document_lines l ON(l.tenant_id,l.id)=(r.tenant_id,r.document_line_id) WHERE r.tenant_id=$1 AND r.id=$2',[c.tenant,id])).rows[0];if(!r)throw new NotFoundException();
 await lock(c,r.document_id);await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':'+r.warehouse_id+':'+r.catalog_item_id]);const result=await c.db.query("UPDATE mindcrm.stock_reservations SET state='released' WHERE tenant_id=$1 AND id=$2 AND state='active' RETURNING id",[c.tenant,id]);if(!result.rowCount)throw new ConflictException('Reservation is no longer active');await audit(c,'stock.release','reservation',id,{reason:v.reason});return result.rows[0];
}

export async function adjustStock(c:Context,body:unknown){
 await allow(c,'stock:adjust');
 const v=parse(z.object({warehouse_id:uuid,item_id:uuid,delta:z.string().regex(/^-?\d{1,12}(\.\d{1,4})?$/),reason:z.string().trim().min(8).max(1000),reference:uuid,unit_cost:z.string().regex(/^\d{1,12}(\.\d{1,4})?$/).optional(),lot_id:uuid.optional()}).strict(),body);
 if(Number(v.delta)===0)throw new BadRequestException('Nonzero signed quantity required');if(Number(v.delta)>0&&v.unit_cost===undefined)throw new BadRequestException('Enter documented unit cost for stock additions');
 const t=c.tenant;
 if(!(await c.db.query('SELECT 1 FROM mindcrm.catalog_items WHERE tenant_id=$1 AND id=$2 AND active AND track_stock',[t,v.item_id])).rowCount)throw new BadRequestException('Active stock-tracked item required');
 if(!(await c.db.query('SELECT 1 FROM mindcrm.warehouses WHERE tenant_id=$1 AND id=$2',[t,v.warehouse_id])).rowCount)throw new BadRequestException('Warehouse not found');
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[t+':'+v.warehouse_id+':'+v.item_id]);
 const previous=(await c.db.query("SELECT * FROM mindcrm.stock_movements WHERE tenant_id=$1 AND operation_key=$2",[t,'adjust:'+v.reference])).rows[0];
 if(previous)throw new ConflictException('Adjustment reference already used');
 const ok=(await c.db.query(`SELECT coalesce((SELECT sum(quantity_delta) FROM mindcrm.stock_movements WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3),0)+$4::numeric >= coalesce((SELECT sum(quantity) FROM mindcrm.stock_reservations WHERE tenant_id=$1 AND warehouse_id=$2 AND catalog_item_id=$3 AND state='active'),0) ok`,[t,v.warehouse_id,v.item_id,v.delta])).rows[0].ok;
 if(!ok)throw new ConflictException('Adjustment would make stock negative or invalidate reservations');
 const r=(await c.db.query("INSERT INTO mindcrm.stock_movements(tenant_id,warehouse_id,catalog_item_id,actor_id,kind,quantity_delta,operation_key,value_delta,cost_basis,lot_id) VALUES($1,$2,$3,$4,'adjustment',$5,$6,CASE WHEN $5::numeric>0 THEN round($5::numeric*$7::numeric,2) END,CASE WHEN $5::numeric>0 THEN 'adjustment_entered' END,$8) RETURNING id",[t,v.warehouse_id,v.item_id,c.actor,v.delta,'adjust:'+v.reference,v.unit_cost??null,v.lot_id??null])).rows[0];
 await audit(c,'stock.adjust','stock_movement',r.id,{...v});return r;
}

/** Atomic batch of existing partial fulfillment commands. Each allocation produces
 * its own traceable GR/challan; all commit together or all roll back. */
export async function fulfillBatch(c:Context,id:string,body:unknown,kind:'receive'|'deliver'){
 const quantity=z.string().regex(/^\d{1,12}(\.\d{1,4})?$/).refine(x=>Number(x)>0);
 const v=parse(z.object({version,warehouse_id:uuid,allocations:z.array(z.object({line_id:uuid,quantity,lot_id:uuid.optional()}).strict()).min(1).max(20)}).strict(),body);
 if(kind==='receive')await allow(c,'purchaseOrders:write');else{await allow(c,'challans:write');await allow(c,'invoices:read');}
 await allow(c,'stock:write');
 const d=await lock(c,id);if(d.version!==v.version||kind==='receive'&&d.kind!=='purchase_order'||kind==='deliver'&&d.kind!=='invoice')throw new ConflictException('Current source document required');
 const ids=[...new Set(v.allocations.map(x=>x.line_id))];
 const lines=(await c.db.query('SELECT l.id,l.catalog_item_id,i.tracking_mode FROM mindcrm.document_lines l LEFT JOIN mindcrm.catalog_items i ON(i.tenant_id,i.id)=(l.tenant_id,l.catalog_item_id) WHERE l.tenant_id=$1 AND l.document_id=$2 AND l.id=ANY($3::uuid[])',[c.tenant,id,ids])).rows;
 if(lines.length!==ids.length)throw new BadRequestException('Allocation lines must belong to source document');
 const keys=[...new Set(lines.map(x=>x.catalog_item_id as string|null).filter((x):x is string=>!!x))].sort();
 for(const item of keys)await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':'+v.warehouse_id+':'+item]);
 const docs=[];let current=v.version;
 for(const a of v.allocations){
  const line=lines.find(l=>l.id===a.line_id)!;
  const tracked=line.tracking_mode==='serial'||line.tracking_mode==='lot';
  if(tracked!==!!a.lot_id)throw new BadRequestException('Tracked allocations require a lot or serial; untracked allocations must omit it');
  const payload={version:current,warehouse_id:v.warehouse_id,quantities:[{line_id:a.line_id,quantity:a.quantity}],...(a.lot_id?{lots:{[line.catalog_item_id]:a.lot_id}}:{})};
  docs.push(await (kind==='receive'?receivePO:deliverInvoice)(c,id,payload));
  current++;
 }
 await audit(c,'stock.fulfillment_batch',kind==='receive'?'purchase_order':'invoice',id,{documents:docs.map(d=>d.id),allocations:v.allocations.length});
 return {documents:docs,version:current};
}
