import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid,permissionScope,assertOwner} from './db';
import {list,one} from './resources';
const moduleSchema=z.enum(['organizations','leads','deals']);
const label=z.string().trim().min(1).max(100);
const version=z.number().int().min(0);
const types=z.enum(['text','number','date','boolean','choice']);
const cards=['leads','pipeline','outstanding','approvals'] as const;
function admin(c:Context){if(c.role!=='Admin')throw new ForbiddenException('Workspace administrator required');}
export async function definitions(c:Context){admin(c);return (await c.db.query('SELECT * FROM mindcrm.custom_fields WHERE tenant_id=$1 ORDER BY resource,created_at,id',[c.tenant])).rows;}
export async function createField(c:Context,body:unknown){
 admin(c);const v=parse(z.object({resource:moduleSchema,field_key:z.string().regex(/^[a-z][a-z0-9_]{1,39}$/),label,field_type:types,options:z.array(label).max(30).default([])}).strict(),body);
 if(v.field_type==='choice'?(v.options.length<2||new Set(v.options).size!==v.options.length):v.options.length>0)throw new BadRequestException('Choice fields need distinct options; other types do not accept options');
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':studio']);
 const count=(await c.db.query('SELECT count(*)::int n FROM mindcrm.custom_fields WHERE tenant_id=$1 AND resource=$2',[c.tenant,v.resource])).rows[0].n;
 if(count>=50)throw new ConflictException('Maximum 50 field definitions per module');
 const r=(await c.db.query('INSERT INTO mindcrm.custom_fields(tenant_id,resource,field_key,label,field_type,options) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[c.tenant,v.resource,v.field_key,v.label,v.field_type,JSON.stringify(v.options)])).rows[0];
 await audit(c,'studio.field.create','custom_field',r.id,v);return r;
}
export async function archiveField(c:Context,id:string,body:unknown){
 admin(c);const v=parse(z.object({version}).strict(),body);
 const r=await c.db.query('UPDATE mindcrm.custom_fields SET active=false,version=version+1 WHERE tenant_id=$1 AND id=$2 AND version=$3 AND active RETURNING id',[c.tenant,id,v.version]);
 if(!r.rowCount)throw new ConflictException('Field changed or already archived');await audit(c,'studio.field.archive','custom_field',id,{});return r.rows[0];
}
export async function readFields(c:Context,key:string,id:string){
 const resource=parse(moduleSchema,key);await one(c,resource,id);
 return (await c.db.query("SELECT f.id,f.label,f.field_key,f.field_type,f.options,v.value,coalesce(v.version,0) version FROM mindcrm.custom_fields f LEFT JOIN mindcrm.custom_field_values v ON(v.tenant_id,v.resource,v.field_id)=(f.tenant_id,f.resource,f.id) AND v.record_id=$3 WHERE f.tenant_id=$1 AND f.resource=$2 AND f.active ORDER BY f.created_at,f.id",[c.tenant,resource,id])).rows;
}
function typed(field:any,value:unknown){
 if(value===null)return null;
 switch(field.field_type){
 case 'text':return parse(z.string().max(2000),value);
 case 'number':return parse(z.string().regex(/^-?\d{1,12}(\.\d{1,4})?$/),value);
 case 'date':return parse(z.string().date(),value);
 case 'boolean':return parse(z.boolean(),value);
 case 'choice':if(typeof value==='string'&&field.options.includes(value))return value;break;
 }
 throw new BadRequestException('Invalid custom field value');
}
export async function setField(c:Context,key:string,id:string,fieldId:string,body:unknown){
 const resource=parse(moduleSchema,key);const v=parse(z.object({version,value:z.unknown()}).strict(),body);if(v.value===undefined)throw new BadRequestException('Value required; use null to clear');
 const scope=await permissionScope(c,resource+':write');await one(c,resource,id);
 const table=resource==='organizations'?'parties':resource;
 const record=(await c.db.query('SELECT * FROM mindcrm.'+table+' WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id])).rows[0];
 if(!record||resource==='organizations'&&!record.is_customer||resource==='deals'&&record.closed_at)throw new NotFoundException();
 if(resource==='leads'&&record.status==='converted')throw new ConflictException('Converted lead is locked');
 await assertOwner(c,scope,record.owner_id);
 const f=(await c.db.query('SELECT * FROM mindcrm.custom_fields WHERE tenant_id=$1 AND resource=$2 AND id=$3 AND active FOR SHARE',[c.tenant,resource,fieldId])).rows[0];
 if(!f)throw new NotFoundException('Field not active');
 const value=typed(f,v.value);const params=[c.tenant,resource,id,fieldId,JSON.stringify(value)];
 const r=v.version===0?await c.db.query('INSERT INTO mindcrm.custom_field_values(tenant_id,resource,record_id,field_id,value) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING *',params):await c.db.query('UPDATE mindcrm.custom_field_values SET value=$5,version=version+1,updated_at=now() WHERE tenant_id=$1 AND resource=$2 AND record_id=$3 AND field_id=$4 AND version=$6 RETURNING *',[...params,v.version]);
 if(!r.rowCount)throw new ConflictException('Field value changed; reopen record');
 await audit(c,'studio.value.update',resource,id,{field_id:fieldId,version:r.rows[0].version});return r.rows[0];
}
export async function createPipeline(c:Context,body:unknown){
 admin(c);const v=parse(z.object({name:label,stages:z.array(z.object({name:label,probability:z.number().int().min(0).max(100),outcome:z.enum(['open','won','lost'])}).strict()).min(3).max(12)}).strict(),body);
 if(!v.stages.some(s=>s.outcome==='open')||v.stages.filter(s=>s.outcome==='won').length!==1||v.stages.filter(s=>s.outcome==='lost').length!==1||new Set(v.stages.map(s=>s.name.toLowerCase())).size!==v.stages.length||v.stages.some(s=>s.outcome==='won'&&s.probability!==100||s.outcome==='lost'&&s.probability!==0))throw new BadRequestException('Pipeline needs unique stages, one won (100%), one lost (0%) and at least one open stage');
 const p=(await c.db.query('INSERT INTO mindcrm.pipelines(tenant_id,name) VALUES($1,$2) RETURNING *',[c.tenant,v.name])).rows[0];
 for(const [i,s] of v.stages.entries())await c.db.query('INSERT INTO mindcrm.pipeline_stages(tenant_id,pipeline_id,name,position,probability,outcome) VALUES($1,$2,$3,$4,$5,$6)',[c.tenant,p.id,s.name,i+1,s.probability,s.outcome]);
 await audit(c,'studio.pipeline.create','pipeline',p.id,v);return p;
}
export async function board(c:Context){
 const deals=await list(c,'deals',100,0);await allow(c,'stages:read');await allow(c,'pipelines:read');
 const pipelines=(await c.db.query('SELECT id,name,active FROM mindcrm.pipelines WHERE tenant_id=$1 ORDER BY name',[c.tenant])).rows;
 const stages=(await c.db.query('SELECT id,pipeline_id,name,position,probability,outcome FROM mindcrm.pipeline_stages WHERE tenant_id=$1 ORDER BY pipeline_id,position',[c.tenant])).rows;
 return {deals,pipelines,stages,limit:100};
}
export async function preferences(c:Context){
 return (await c.db.query('SELECT dashboard_cards,version FROM mindcrm.member_preferences WHERE tenant_id=$1 AND member_id=$2',[c.tenant,c.actor])).rows[0]||{dashboard_cards:cards,version:0};
}
export async function savePreferences(c:Context,body:unknown){
 const v=parse(z.object({version,dashboard_cards:z.array(z.enum(cards)).min(1).max(4)}).strict(),body);
 if(new Set(v.dashboard_cards).size!==v.dashboard_cards.length)throw new BadRequestException('Duplicate dashboard card');
 const p=[c.tenant,c.actor,JSON.stringify(v.dashboard_cards)];
 const r=v.version===0?await c.db.query('INSERT INTO mindcrm.member_preferences(tenant_id,member_id,dashboard_cards) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING dashboard_cards,version',p):await c.db.query('UPDATE mindcrm.member_preferences SET dashboard_cards=$3,version=version+1,updated_at=now() WHERE tenant_id=$1 AND member_id=$2 AND version=$4 RETURNING dashboard_cards,version',[...p,v.version]);
 if(!r.rowCount)throw new ConflictException('Preferences changed; refresh');return r.rows[0];
}
