import {ForbiddenException,ConflictException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse} from './db';
import {autoAssign} from './operations';
import {generate} from './recurring';
export async function settings(c:Context){
 await allow(c,'automation:read');
 const s=(await c.db.query('SELECT automatic_recurring,automatic_assignment,version FROM mindcrm.workspace_settings WHERE tenant_id=$1',[c.tenant])).rows[0]||{automatic_recurring:false,automatic_assignment:false,version:0};
 const runs=(await c.db.query('SELECT trigger_kind,result,created_at FROM mindcrm.automation_runs WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 20',[c.tenant])).rows;
 return {...s,runs};
}
export async function configure(c:Context,body:unknown){
 if(c.role!=='Admin')throw new ForbiddenException('Workspace administrator required');
 const v=parse(z.object({version:z.number().int().min(0),automatic_recurring:z.boolean(),automatic_assignment:z.boolean(),confirm_automatic_issuance:z.literal(true)}).strict(),body);
 const r=v.version===0?await c.db.query('INSERT INTO mindcrm.workspace_settings(tenant_id,automatic_recurring,automatic_assignment) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING version',[c.tenant,v.automatic_recurring,v.automatic_assignment]):await c.db.query('UPDATE mindcrm.workspace_settings SET automatic_recurring=$2,automatic_assignment=$3,version=version+1,updated_at=now() WHERE tenant_id=$1 AND version=$4 RETURNING version',[c.tenant,v.automatic_recurring,v.automatic_assignment,v.version]);
 if(!r.rowCount)throw new ConflictException('Settings changed; reload');
 await audit(c,'automation.configure','workspace',c.tenant,v);return settings(c);
}
export async function run(c:Context,kind:'manual'|'scheduled'){
 await allow(c,'automation:run');
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':automation']);
 const s=(await c.db.query('SELECT automatic_recurring,automatic_assignment FROM mindcrm.workspace_settings WHERE tenant_id=$1 FOR SHARE',[c.tenant])).rows[0];
 if(!s||!s.automatic_recurring&&!s.automatic_assignment)throw new ConflictException('Enable an automation rule first');
 const result:{invoices:string[];assigned:number;failed:number}={invoices:[],assigned:0,failed:0};
 if(s.automatic_recurring){await allow(c,'recurring:write');await allow(c,'invoices:write');
 const due=(await c.db.query("SELECT r.id,r.version FROM mindcrm.recurring_contracts r JOIN mindcrm.tenants t ON t.id=r.tenant_id WHERE r.tenant_id=$1 AND r.state='active' AND r.next_due<=timezone(t.timezone,now())::date ORDER BY r.next_due,r.id LIMIT 20",[c.tenant])).rows;
 for(const r of due){await c.db.query('SAVEPOINT recurring_item');try{const invoice=await generate(c,r.id,{version:r.version});result.invoices.push(invoice.id);await c.db.query('RELEASE SAVEPOINT recurring_item');}catch(e){await c.db.query('ROLLBACK TO SAVEPOINT recurring_item');await c.db.query('RELEASE SAVEPOINT recurring_item');result.failed++;}}
 }
 if(s.automatic_assignment){const a=await autoAssign(c,{limit:20});result.assigned=a.assigned.length;}
 await c.db.query('INSERT INTO mindcrm.automation_runs(tenant_id,actor_id,trigger_kind,result) VALUES($1,$2,$3,$4)',[c.tenant,c.actor,kind,JSON.stringify(result)]);
 await audit(c,'automation.run','workspace',c.tenant,{kind,...result});return result;
}
