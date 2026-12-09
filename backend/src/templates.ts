import {ConflictException,ForbiddenException} from '@nestjs/common';
import {z} from 'zod';
import {Context,audit,parse} from './db';
import {readDocument} from './commands';
const kinds=['quotation','invoice','challan','purchase_order','internal_requisition','external_requisition','credit_note','goods_receipt'] as const;
const defaults:Record<typeof kinds[number],string>={quotation:'Quotation',invoice:'Invoice',challan:'Delivery challan',purchase_order:'Purchase order',internal_requisition:'Internal requisition',external_requisition:'External requisition',credit_note:'Credit note',goods_receipt:'Goods receipt'};
function admin(c:Context){if(c.role!=='Admin')throw new ForbiddenException('Workspace administrator required');}
export async function list(c:Context){admin(c);const rows=(await c.db.query('SELECT * FROM mindcrm.document_templates WHERE tenant_id=$1',[c.tenant])).rows;return kinds.map(kind=>rows.find(r=>r.kind===kind)||{kind,heading:defaults[kind],footer:'',show_address:true,show_tax_id:true,version:0});}
export async function save(c:Context,kindInput:string,body:unknown){
 admin(c);const kind=parse(z.enum(kinds),kindInput);
 const v=parse(z.object({version:z.number().int().min(0),heading:z.string().trim().min(1).max(100),footer:z.string().max(1000),show_address:z.boolean(),show_tax_id:z.boolean()}).strict(),body);
 const params=[c.tenant,kind,v.heading,v.footer,v.show_address,v.show_tax_id];
 const r=v.version===0?await c.db.query('INSERT INTO mindcrm.document_templates(tenant_id,kind,heading,footer,show_address,show_tax_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING *',params):await c.db.query('UPDATE mindcrm.document_templates SET heading=$3,footer=$4,show_address=$5,show_tax_id=$6,version=version+1,updated_at=now() WHERE tenant_id=$1 AND kind=$2 AND version=$7 RETURNING *',[...params,v.version]);
 if(!r.rowCount)throw new ConflictException('Template changed; reload');await audit(c,'template.update','workspace',c.tenant,{kind,version:r.rows[0].version});return r.rows[0];
}
export async function printable(c:Context,id:string){
 const d=await readDocument(c,id);
 const kind=parse(z.enum(kinds),d.kind);
 const t=(await c.db.query('SELECT heading,footer,show_address,show_tax_id,version FROM mindcrm.document_templates WHERE tenant_id=$1 AND kind=$2',[c.tenant,kind])).rows[0]||{heading:defaults[kind],footer:'',show_address:true,show_tax_id:true,version:0};
 const brand=(await c.db.query("SELECT t.legal_name,coalesce(s.brand_name,t.legal_name) brand FROM mindcrm.tenants t LEFT JOIN mindcrm.workspace_settings s ON s.tenant_id=t.id WHERE t.id=$1",[c.tenant])).rows[0];
 const party=d.billing_snapshot||{};
 return {document:{id:d.id,number:d.number,title:d.title,status:d.status,kind,currency:d.currency,issue_date:d.issue_date,due_date:d.due_date,expires_on:d.expires_on,subtotal:d.subtotal,discount_total:d.discount_total,tax_total:d.tax_total,total:d.total,lines:d.lines.map((l:any)=>({description:l.description,quantity:l.quantity,unit:l.unit,unit_price:l.unit_price,discount_rate:l.discount_rate,tax_rate:l.tax_rate,line_net:l.line_net,line_tax:l.line_tax}))},party:{name:party.legal_name||null,address:t.show_address?party.address||party.billing_address||null:null,tax_id:t.show_tax_id?party.tax_id||null:null},brand,template:t,notice:'Current print layout applied to stored document values. Draft/unapproved documents are not final.'};
}
