import {ConflictException,ForbiddenException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
function admin(c:Context){if(c.role!=='Admin')throw new ForbiddenException('Workspace administrator required');}
export async function listRules(c:Context){await allow(c,'workflow:read');return (await c.db.query('SELECT * FROM mindcrm.workflow_rules WHERE tenant_id=$1 ORDER BY created_at,id',[c.tenant])).rows;}
export async function create(c:Context,body:unknown){
 admin(c);const v=parse(z.object({name:z.string().trim().min(1).max(100),trigger_kind:z.enum(['overdue_lead','overdue_task']),delay_hours:z.number().int().min(1).max(720),action_kind:z.enum(['notify_manager','notify_owner'])}).strict(),body);
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':workflow']);
 if((await c.db.query('SELECT count(*)::int n FROM mindcrm.workflow_rules WHERE tenant_id=$1',[c.tenant])).rows[0].n>=50)throw new ConflictException('Maximum 50 workflow rules');
 const r=(await c.db.query('INSERT INTO mindcrm.workflow_rules(tenant_id,name,trigger_kind,delay_hours,action_kind) VALUES($1,$2,$3,$4,$5) RETURNING *',[c.tenant,v.name,v.trigger_kind,v.delay_hours,v.action_kind])).rows[0];
 await audit(c,'workflow.create','workflow_rule',r.id,v);return r;
}
export async function toggle(c:Context,id:string,body:unknown){
 admin(c);const v=parse(z.object({version:z.number().int().positive(),active:z.boolean()}).strict(),body);
 const r=await c.db.query('UPDATE mindcrm.workflow_rules SET active=$3,version=version+1 WHERE tenant_id=$1 AND id=$2 AND version=$4 RETURNING *',[c.tenant,id,v.active,v.version]);if(!r.rowCount)throw new ConflictException('Rule changed or missing');
 await audit(c,'workflow.toggle','workflow_rule',id,v);return r.rows[0];
}
export async function run(c:Context){
 await allow(c,'workflow:run');await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':workflow']);
 const rules=(await c.db.query('SELECT * FROM mindcrm.workflow_rules WHERE tenant_id=$1 AND active ORDER BY created_at,id LIMIT 50 FOR SHARE',[c.tenant])).rows;
 let created=0;for(const r of rules){
 const lead=r.trigger_kind==='overdue_lead';await allow(c,(lead?'leads':'tasks')+':read');
 // Only internal notification records are generated. No messages, financial actions or reassignment.
 const source=lead?"SELECT id,owner_id assignee,next_follow_up_at due FROM mindcrm.leads WHERE tenant_id=$1 AND status NOT IN ('converted','junk') AND owner_id IS NOT NULL":"SELECT id,assignee_id assignee,due_at due FROM mindcrm.tasks WHERE tenant_id=$1 AND completed_at IS NULL";
 const sql="WITH source AS ("+source+"), candidates AS (SELECT s.id,s.due,recipient.id recipient FROM source s JOIN mindcrm.members owner ON owner.tenant_id=$1 AND owner.id=s.assignee AND owner.active JOIN mindcrm.members recipient ON recipient.tenant_id=$1 AND recipient.id=CASE WHEN $4='notify_manager' THEN owner.manager_id ELSE owner.id END AND recipient.active WHERE s.due<=now()-($3::int*interval '1 hour') AND NOT EXISTS(SELECT 1 FROM mindcrm.workflow_events e WHERE e.tenant_id=$1 AND e.rule_id=$2 AND e.source_id=s.id AND e.source_due=s.due AND e.recipient_id=recipient.id) ORDER BY s.due,s.id LIMIT 100) INSERT INTO mindcrm.workflow_events(tenant_id,rule_id,source_id,source_due,recipient_id,source_kind) SELECT $1,$2,id,due,recipient,$5 FROM candidates ON CONFLICT DO NOTHING";
 const result=await c.db.query(sql,[c.tenant,r.id,r.delay_hours,r.action_kind,lead?'leads':'tasks']);created+=result.rowCount||0;
 }
 await audit(c,'workflow.run','workspace',c.tenant,{rules:rules.length,created});return {rules:rules.length,created};
}
