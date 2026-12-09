import {Pool,PoolClient} from 'pg';
import {z} from 'zod';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {parse,uuid} from './db';
export async function assertPlatformRole(pool:Pool){
 const r=(await pool.query("SELECT current_user name,rolsuper,rolbypassrls,rolcreatedb,rolcreaterole,rolinherit,EXISTS(SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid OR roleid=pg_roles.oid) memberships FROM pg_roles WHERE rolname=current_user")).rows[0];
 if(!r||r.name!=='mindcrm_platform'||r.rolsuper||r.rolbypassrls||r.rolcreatedb||r.rolcreaterole||r.rolinherit||r.memberships)throw Error('Dedicated restricted platform role required');
}
export async function overview(db:PoolClient){
 const tenants=(await db.query("SELECT t.id,t.slug,t.legal_name,t.active,t.base_currency,coalesce(p.plan,s.plan,'trial') plan,coalesce(p.state,'unconfigured') contract_state,p.period_start,p.period_end,coalesce(p.version,0) contract_version,(SELECT count(*) FROM mindcrm.members m WHERE m.tenant_id=t.id AND m.active) active_members,(SELECT count(*) FROM mindcrm.documents d WHERE d.tenant_id=t.id) documents FROM mindcrm.tenants t LEFT JOIN mindcrm.workspace_settings s ON s.tenant_id=t.id LEFT JOIN mindcrm.platform_subscriptions p ON p.tenant_id=t.id ORDER BY t.created_at DESC LIMIT 500")).rows;
 const events=(await db.query("SELECT id,tenant_id,operator_label,action,created_at FROM mindcrm.platform_events ORDER BY created_at DESC LIMIT 50")).rows;
 return {tenants,events,limit:500};
}
export async function changePlan(db:PoolClient,actor:string,id:string,body:unknown){
 const v=parse(z.object({version:z.number().int().min(0),plan:z.enum(['trial','starter','professional','enterprise']),state:z.enum(['trial','active','past_due','cancelled']),period_start:z.string().date(),period_end:z.string().date().nullable(),reference:z.string().trim().min(1).max(180),confirm:z.literal(true)}).strict(),body);
 if(v.period_end&&v.period_end<v.period_start)throw new BadRequestException('Period end precedes start');
 await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[id+':platform_contract']);
 if(!(await db.query('SELECT id FROM mindcrm.tenants WHERE id=$1',[id])).rowCount)throw new NotFoundException();
 const old=(await db.query('SELECT * FROM mindcrm.platform_subscriptions WHERE tenant_id=$1 FOR UPDATE',[id])).rows[0];if((old?.version||0)!==v.version)throw new ConflictException('Contract changed; refresh');
 const params=[id,v.plan,v.state,v.period_start,v.period_end,v.reference];
 const r=v.version===0?await db.query('INSERT INTO mindcrm.platform_subscriptions(tenant_id,plan,state,period_start,period_end,reference) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING *',params):await db.query('UPDATE mindcrm.platform_subscriptions SET plan=$2,state=$3,period_start=$4,period_end=$5,reference=$6,version=version+1,updated_at=now() WHERE tenant_id=$1 AND version=$7 RETURNING *',[...params,v.version]);
 if(!r.rowCount)throw new ConflictException('Contract changed; refresh');
 await db.query('INSERT INTO mindcrm.workspace_settings(tenant_id,plan) VALUES($1,$2) ON CONFLICT(tenant_id) DO UPDATE SET plan=excluded.plan,version=workspace_settings.version+1,updated_at=now()',[id,v.plan]);
 await db.query('INSERT INTO mindcrm.platform_events(tenant_id,operator_label,action,before_data,after_data) VALUES($1,$2,$3,$4,$5)',[id,actor,'subscription.set',old?JSON.stringify(old):null,JSON.stringify(r.rows[0])]);return r.rows[0];
}
