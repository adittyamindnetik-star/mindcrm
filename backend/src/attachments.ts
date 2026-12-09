import {BadRequestException,ForbiddenException,NotFoundException,ConflictException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {verifyAttachment} from './scanner';
import {Context,audit,parse,permissionScope,assertOwner,uuid} from './db';
const keys:Record<string,string>={quotation:'quotations',invoice:'invoices',credit_note:'creditNotes',purchase_order:'purchaseOrders',goods_receipt:'purchaseOrders',challan:'challans',internal_requisition:'internalRequisitions',external_requisition:'externalRequisitions'};
async function permit(c:Context,id:string,write=false){
 const d=(await c.db.query('SELECT kind,owner_id FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2',[c.tenant,id])).rows[0];
 if(!d)throw new NotFoundException();const k=keys[d.kind];if(!k)throw new ForbiddenException();
 await assertOwner(c,await permissionScope(c,k+':read'),d.owner_id);
 if(write)await assertOwner(c,await permissionScope(c,k+':write'),d.owner_id);
}
export async function list(c:Context,id:string){await permit(c,id);return (await c.db.query('SELECT id,filename,mime_type,byte_size,sha256,scan_state,scanned_at,created_at FROM mindcrm.attachments WHERE tenant_id=$1 AND document_id=$2 ORDER BY created_at DESC LIMIT 100',[c.tenant,id])).rows;}
export async function upload(c:Context,id:string,body:unknown){
 await permit(c,id,true);
 const v=parse(z.object({filename:z.string().trim().min(1).max(180),mime_type:z.enum(['application/pdf','image/png','image/jpeg']),base64:z.string().min(4).max(699052).regex(/^[A-Za-z0-9+/]+={0,2}$/)}).strict(),body);
 if(/[\\/\x00-\x1f\x7f]/.test(v.filename))throw new BadRequestException('Invalid filename');
 const bytes=Buffer.from(v.base64,'base64');if(bytes.toString('base64')!==v.base64||!bytes.length||bytes.length>524288)throw new BadRequestException('Invalid file or size; 512 KB maximum');
 const signatures={'application/pdf':'255044462d','image/png':'89504e470d0a1a0a','image/jpeg':'ffd8ff'};
 if(!bytes.toString('hex',0,8).startsWith(signatures[v.mime_type]))throw new BadRequestException('File signature does not match selected type');
 const ext={'application/pdf':/\.pdf$/i,'image/png':/\.png$/i,'image/jpeg':/\.jpe?g$/i};
 if(!ext[v.mime_type].test(v.filename))throw new BadRequestException('Filename extension must match file type');
 // Trial storage limits, serialized per document. Files are never rendered inline.
 await c.db.query('SELECT id FROM mindcrm.documents WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id]);
 const count=(await c.db.query('SELECT count(*)::int n FROM mindcrm.attachments WHERE tenant_id=$1 AND document_id=$2',[c.tenant,id])).rows[0].n;if(count>=10)throw new ConflictException('10 attachments per document maximum');
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':attachments']);
 const total=(await c.db.query('SELECT coalesce(sum(byte_size),0)::bigint bytes FROM mindcrm.attachments WHERE tenant_id=$1',[c.tenant])).rows[0].bytes;if(Number(total)+bytes.length>20*1024*1024)throw new ConflictException('20 MB workspace trial attachment quota exceeded');
 const scan=await verifyAttachment(bytes);
 const hash=createHash('sha256').update(bytes).digest('hex');
 const r=(await c.db.query('INSERT INTO mindcrm.attachments(tenant_id,document_id,filename,mime_type,byte_size,sha256,content,uploaded_by,scan_state,scanned_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,CASE WHEN $9=\'clean\' THEN now() END) RETURNING id,filename,mime_type,byte_size,sha256,scan_state',[c.tenant,id,v.filename,v.mime_type,bytes.length,hash,bytes,c.actor,scan])).rows[0];
 await audit(c,'attachment.upload','document',id,{attachment:r.id,size:r.byte_size,sha256:hash});return r;
}
export async function download(c:Context,id:string,attachment:string){await permit(c,id);const r=(await c.db.query('SELECT filename,mime_type,content,sha256 FROM mindcrm.attachments WHERE tenant_id=$1 AND document_id=$2 AND id=$3',[c.tenant,id,attachment])).rows[0];if(!r)throw new NotFoundException();await verifyAttachment(r.content);await audit(c,'attachment.download','document',id,{attachment});return {filename:r.filename,mime_type:r.mime_type,sha256:r.sha256,base64:r.content.toString('base64')};}
