import {ForbiddenException,NotFoundException} from '@nestjs/common';
import {Context,permissionScope,parse,ownerPredicate} from './db';
import {z} from 'zod';
async function allowed(c:Context,p:string,all=false){try{const s=await permissionScope(c,p);return !all||s==='all'}catch(e){if(e instanceof ForbiddenException)return false;throw e;}}
export async function inbox(c:Context){
 const rows:any[]=[];
 if(await allowed(c,'tasks:read'))rows.push(...(await c.db.query("SELECT 'task:'||id::text||':'||extract(epoch from due_at)::text key,'tasks' resource,id,title,due_at due,CASE WHEN due_at<now() THEN 'overdue' ELSE 'upcoming' END urgency FROM mindcrm.tasks WHERE tenant_id=$1 AND assignee_id=$2 AND completed_at IS NULL AND due_at<=now()+interval '1 day' ORDER BY due_at LIMIT 50",[c.tenant,c.actor])).rows);
 if(await allowed(c,'leads:read'))rows.push(...(await c.db.query("SELECT 'lead:'||id::text||':'||extract(epoch from next_follow_up_at)::text key,'leads' resource,id,title,next_follow_up_at due,CASE WHEN next_follow_up_at<now() THEN 'overdue' ELSE 'upcoming' END urgency FROM mindcrm.leads WHERE tenant_id=$1 AND owner_id=$2 AND status NOT IN ('converted','junk') AND next_follow_up_at<=now()+interval '1 day' ORDER BY next_follow_up_at LIMIT 50",[c.tenant,c.actor])).rows);
 if(await allowed(c,'approvals:read',true)&&await allowed(c,'approvals:decide',true))rows.push(...(await c.db.query(`SELECT 'approval:'||a.id::text||':'||step.position::text key,'approvals' resource,a.id,'Approval request '||left(a.id::text,8) title,a.created_at+interval '24 hours' due,CASE WHEN a.created_at+interval '24 hours'<now() THEN 'overdue' ELSE 'pending' END urgency FROM mindcrm.approval_requests a CROSS JOIN LATERAL (
 SELECT (s->>'position')::int position,(s->>'role_id')::uuid role_id FROM jsonb_array_elements(a.rule_snapshot->'steps') s WHERE (SELECT count(*) FROM mindcrm.approval_decisions d WHERE d.tenant_id=a.tenant_id AND d.request_id=a.id AND d.step_position=(s->>'position')::int AND d.decision='approve')<(s->>'required_count')::int ORDER BY (s->>'position')::int LIMIT 1
 )step WHERE a.tenant_id=$1 AND a.state='pending' AND a.requester_id<>$2 AND step.role_id=$3 AND NOT EXISTS(SELECT 1 FROM mindcrm.approval_decisions d WHERE d.tenant_id=a.tenant_id AND d.request_id=a.id AND d.step_position=step.position AND d.actor_id=$2) ORDER BY a.created_at LIMIT 50`,[c.tenant,c.actor,c.roleId])).rows);
 for(const resource of ['leads','tasks']){let scope;try{scope=await permissionScope(c,resource+':read')}catch(e){if(e instanceof ForbiddenException)continue;throw e;}
 const field=resource==='leads'?'s.owner_id':'s.assignee_id';const params:unknown[]=[c.tenant,c.actor,resource];let pred='TRUE';if(scope!=='all'){params.push(c.actor);pred=ownerPredicate(scope,field,4);}
 const due=resource==='leads'?'s.next_follow_up_at':'s.due_at',active=resource==='leads'?"s.status NOT IN ('converted','junk')":"s.completed_at IS NULL";
 rows.push(...(await c.db.query("SELECT 'workflow:'||e.id::text key,e.source_kind resource,e.source_id id,'Escalation: '||s.title title,e.source_due due,'overdue' urgency FROM mindcrm.workflow_events e JOIN mindcrm."+resource+" s ON(s.tenant_id,s.id)=(e.tenant_id,e.source_id) JOIN mindcrm.workflow_rules r ON(r.tenant_id,r.id)=(e.tenant_id,e.rule_id) WHERE e.tenant_id=$1 AND e.recipient_id=$2 AND e.source_kind=$3 AND r.active AND "+due+"=e.source_due AND "+active+" AND ("+pred+") ORDER BY e.created_at DESC LIMIT 50",params)).rows);}
 rows.sort((a,b)=>new Date(a.due).getTime()-new Date(b.due).getTime());
 rows.splice(100);
 const read=await c.db.query('SELECT notification_key FROM mindcrm.notification_reads WHERE tenant_id=$1 AND member_id=$2 AND notification_key=ANY($3::text[])',[c.tenant,c.actor,rows.map(x=>x.key)]);
 const keys=new Set(read.rows.map(x=>x.notification_key));
 return {items:rows.map(x=>({...x,read:keys.has(x.key)})),unread:rows.filter(x=>!keys.has(x.key)).length,limit:100};
}
export async function markRead(c:Context,body:unknown){
 const v=parse(z.object({keys:z.array(z.string().min(1).max(180)).min(1).max(100)}).strict(),body);
 const available=new Set((await inbox(c)).items.map(x=>x.key));if(v.keys.some(x=>!available.has(x)))throw new NotFoundException('Notification no longer available');
 await c.db.query('INSERT INTO mindcrm.notification_reads(tenant_id,member_id,notification_key) SELECT $1,$2,k FROM unnest($3::text[]) k ON CONFLICT DO NOTHING',[c.tenant,c.actor,v.keys]);
 return {marked:v.keys.length};
}
