import {ForbiddenException,NotFoundException} from '@nestjs/common';
import {Context,permissionScope,parse} from './db';
import {z} from 'zod';
async function allowed(c:Context,p:string){try{await permissionScope(c,p);return true}catch(e){if(e instanceof ForbiddenException)return false;throw e;}}
export async function inbox(c:Context){
 const rows:any[]=[];
 if(await allowed(c,'tasks:read'))rows.push(...(await c.db.query("SELECT 'task:'||id::text||':'||extract(epoch from due_at)::text key,'tasks' resource,id,title,due_at due,CASE WHEN due_at<now() THEN 'overdue' ELSE 'upcoming' END urgency FROM mindcrm.tasks WHERE tenant_id=$1 AND assignee_id=$2 AND completed_at IS NULL AND due_at<=now()+interval '1 day' ORDER BY due_at LIMIT 50",[c.tenant,c.actor])).rows);
 if(await allowed(c,'leads:read'))rows.push(...(await c.db.query("SELECT 'lead:'||id::text||':'||extract(epoch from next_follow_up_at)::text key,'leads' resource,id,title,next_follow_up_at due,CASE WHEN next_follow_up_at<now() THEN 'overdue' ELSE 'upcoming' END urgency FROM mindcrm.leads WHERE tenant_id=$1 AND owner_id=$2 AND status NOT IN ('converted','junk') AND next_follow_up_at<=now()+interval '1 day' ORDER BY next_follow_up_at LIMIT 50",[c.tenant,c.actor])).rows);
 rows.sort((a,b)=>new Date(a.due).getTime()-new Date(b.due).getTime());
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
