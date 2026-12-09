import {BadRequestException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
export async function createLot(c:Context,body:unknown){
 await allow(c,'lots:write');
 const v=parse(z.object({catalog_item_id:uuid,code:z.string().trim().min(1).max(120),expiry_date:z.string().date().optional()}).strict(),body);
 const item=(await c.db.query("SELECT id,tracking_mode FROM mindcrm.catalog_items WHERE tenant_id=$1 AND id=$2 AND active AND track_stock AND tracking_mode<>'none'",[c.tenant,v.catalog_item_id])).rows[0];
 if(!item)throw new BadRequestException('Choose an active lot- or serial-tracked product');
 const r=(await c.db.query('INSERT INTO mindcrm.stock_lots(tenant_id,catalog_item_id,code,expiry_date,created_by) VALUES($1,$2,$3,$4,$5) RETURNING *',[c.tenant,item.id,v.code,v.expiry_date??null,c.actor])).rows[0];
 await audit(c,'lot.register','stock_lot',r.id,{code:v.code,item:item.id});return r;
}
