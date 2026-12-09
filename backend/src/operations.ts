import {BadRequestException,ConflictException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,uuid} from './db';
export async function autoAssign(c:Context,body:unknown){
 await allow(c,'leads:write');const v=parse(z.object({limit:z.number().int().min(1).max(50).default(20)}).strict(),body);
 // Serialize assignments per tenant; only opted-in active employees are eligible.
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':lead_assignment']);
 const leads=(await c.db.query("SELECT id FROM mindcrm.leads WHERE tenant_id=$1 AND owner_id IS NULL AND status='new' ORDER BY created_at,id LIMIT $2 FOR UPDATE",[c.tenant,v.limit])).rows;
 const assigned=[];
 for(const l of leads){const m=(await c.db.query(`SELECT m.id FROM mindcrm.members m WHERE m.tenant_id=$1 AND m.active AND m.assignment_enabled ORDER BY (SELECT count(*) FROM mindcrm.leads x WHERE x.tenant_id=m.tenant_id AND x.owner_id=m.id AND x.status IN ('new','assigned','qualified')),m.id LIMIT 1`,[c.tenant])).rows[0];if(!m)break;
 await c.db.query("UPDATE mindcrm.leads SET owner_id=$3,status='assigned',version=version+1 WHERE tenant_id=$1 AND id=$2",[c.tenant,l.id,m.id]);await audit(c,'lead.auto_assign','lead',l.id,{owner:m.id});assigned.push({lead_id:l.id,owner_id:m.id});}
 return {assigned,unassigned:leads.length-assigned.length};
}
export async function reminders(c:Context){
 await allow(c,'dashboard:read');const result:Record<string,unknown[]>={};
 // Return record IDs only when the user has corresponding all-record access.
 const queries=[['tasks','tasks:read',"SELECT id,title,due_at FROM mindcrm.tasks WHERE tenant_id=$1 AND completed_at IS NULL AND due_at<=now()+interval '1 day' ORDER BY due_at LIMIT 50"],
 ['leads','leads:read',"SELECT id,title,next_follow_up_at FROM mindcrm.leads WHERE tenant_id=$1 AND status NOT IN ('converted','junk') AND next_follow_up_at<=now()+interval '1 day' ORDER BY next_follow_up_at LIMIT 50"],
 ['invoices','invoices:read',"SELECT id,number,outstanding FROM mindcrm.invoice_balances WHERE tenant_id=$1 AND outstanding>0 ORDER BY outstanding DESC LIMIT 50"],
 ['recurring','recurring:read',"SELECT id,next_due,version FROM mindcrm.recurring_contracts WHERE tenant_id=$1 AND state='active' AND next_due<=current_date ORDER BY next_due LIMIT 50"]];
 for(const [key,perm,query] of queries){try{await allow(c,perm)}catch{continue;}result[key]=(await c.db.query(query,[c.tenant])).rows;}return result;
}
