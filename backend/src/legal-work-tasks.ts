import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';

const title=z.string().trim().min(1).max(250);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>!Number.isNaN(Date.parse(v+'T00:00:00Z')));
const status=z.enum(['open','for_review','done']);
const note=z.string().max(2000).nullable().optional();
const bodySchema=z.object({title,case_id:uuid.nullable().optional(),assignee_id:uuid,
  due_date:date,status:status.optional(),notes:note}).strict();
function page(q:Record<string,unknown>){return{
  limit:parse(z.coerce.number().int().min(1).max(200),q.limit??100),
  offset:parse(z.coerce.number().int().min(0).max(100000),q.offset??0)};}
export async function list(c:Context,q:Record<string,unknown>){
  await allow(c,'legal:read');const {limit,offset}=page(q),p:unknown[]=[c.tenant],where=['t.tenant_id=$1','t.deleted_at IS NULL'];
  if(q.status){p.push(parse(status,q.status));where.push('t.status=$'+p.length);}
  if(q.case_id){p.push(parse(uuid,q.case_id));where.push('t.case_id=$'+p.length);}
  if(q.q){p.push('%'+String(q.q).trim().slice(0,250).toLowerCase()+'%');where.push('(lower(t.title) LIKE $'+p.length+' OR lower(m.display_name) LIKE $'+p.length+')');}
  p.push(limit,offset);
  return (await c.db.query('SELECT t.*,m.display_name assignee,lc.case_type,lc.case_no,lc.case_year FROM mindcrm.legal_work_tasks t JOIN mindcrm.members m ON (m.tenant_id,m.id)=(t.tenant_id,t.assignee_id) LEFT JOIN mindcrm.legal_cases lc ON (lc.tenant_id,lc.id)=(t.tenant_id,t.case_id) WHERE '+where.join(' AND ')+' ORDER BY t.due_date,t.created_at LIMIT $'+(p.length-1)+' OFFSET $'+p.length,p)).rows;
}
async function validateLinks(c:Context,caseId:string|undefined,assigneeId:string){
  if(!(await c.db.query('SELECT 1 FROM mindcrm.members WHERE tenant_id=$1 AND id=$2 AND active',[c.tenant,assigneeId])).rowCount)
    throw new BadRequestException('Active assignee required');
  if(caseId&&!(await c.db.query('SELECT 1 FROM mindcrm.legal_cases WHERE tenant_id=$1 AND id=$2',[c.tenant,caseId])).rowCount)
    throw new BadRequestException('Case unavailable');
}
export async function create(c:Context,input:unknown){
  await allow(c,'legal:write');const v=parse(bodySchema,input);await validateLinks(c,v.case_id??undefined,v.assignee_id);
  const r=(await c.db.query('INSERT INTO mindcrm.legal_work_tasks (tenant_id,title,case_id,assignee_id,due_date,status,notes,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
    [c.tenant,v.title,v.case_id??null,v.assignee_id,v.due_date,v.status??'open',v.notes??null,c.actor])).rows[0];
  await audit(c,'legal.work_task.create','legal_work_tasks',r.id,{case_id:r.case_id,status:r.status});return r;
}
export async function update(c:Context,id:string,input:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({version:z.number().int().positive(),changes:z.record(z.unknown())}).strict(),input);
  const changes=parse(bodySchema.partial().strict(),v.changes);
  const old=(await c.db.query('SELECT * FROM mindcrm.legal_work_tasks WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL FOR UPDATE',[c.tenant,id])).rows[0];
  if(!old)throw new NotFoundException('Task not found');if(old.version!==v.version)throw new ConflictException('Task changed; reload');
  if(changes.assignee_id||changes.case_id!==undefined)
    await validateLinks(c,changes.case_id===undefined?old.case_id??undefined:changes.case_id??undefined,
      changes.assignee_id??old.assignee_id);
  const entries=Object.entries(changes).filter(([,x])=>x!==undefined);if(!entries.length)return old;
  const sets=entries.map(([k],i)=>k+'=$'+(i+3)).join(',');
  const r=(await c.db.query('UPDATE mindcrm.legal_work_tasks SET '+sets+',version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING *',
    [c.tenant,id,...entries.map(([,x])=>x)])).rows[0];
  await audit(c,'legal.work_task.update','legal_work_tasks',id,{changes:Object.keys(changes)});return r;
}
export async function archive(c:Context,id:string){
  await allow(c,'legal:write');
  const r=(await c.db.query('UPDATE mindcrm.legal_work_tasks SET deleted_at=now(),version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2 AND deleted_at IS NULL RETURNING id',[c.tenant,id])).rows[0];
  if(!r)throw new NotFoundException('Task not found');
  await audit(c,'legal.work_task.archive','legal_work_tasks',id,{});return {id:r.id,archived:true};
}
