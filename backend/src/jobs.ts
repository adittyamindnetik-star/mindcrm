// One-shot worker, intended for an explicitly configured scheduler. Never run on
// web startup. No provider calls, customer messages, refunds or payment collection.
import {pool,parse,uuid,Context} from './db';
import {run} from './automation';
import {run as runWorkflow} from './workflow';
async function main(){
 if(process.env.MINDCRM_AUTOMATION_WORKER!=='enabled')throw new Error('Worker disabled');
 const tenant=parse(uuid,process.env.MINDCRM_WORKER_TENANT),actor=parse(uuid,process.env.MINDCRM_WORKER_MEMBER);
 const db=await pool.connect();try{
 const role=(await db.query("SELECT current_user name,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=current_user")).rows[0];
 if(!role||role.name!=='mindcrm_runtime'||role.rolsuper||role.rolbypassrls||role.rolcreaterole||role.rolcreatedb)throw new Error('Least-privileged runtime role required');
 await db.query('BEGIN');await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='30s'");await db.query("SELECT set_config('mindcrm.tenant_id',$1,true)",[tenant]);
 const m=(await db.query("SELECT m.id,m.role_id,r.name role FROM mindcrm.members m JOIN mindcrm.roles r ON(r.tenant_id,r.id)=(m.tenant_id,m.role_id) JOIN mindcrm.tenants t ON t.id=m.tenant_id WHERE m.tenant_id=$1 AND m.id=$2 AND m.active AND t.active",[tenant,actor])).rows[0];
 if(!m||m.role==='Admin')throw new Error('Dedicated non-admin worker membership required');
 const c:Context={db,tenant,actor,role:m.role,roleId:m.role_id};if(process.env.MINDCRM_WORKER_KIND==='workflow'){const result=await runWorkflow(c);await db.query('COMMIT');console.log(JSON.stringify(result));}else{const result=await run(c,'scheduled');await db.query('COMMIT');console.log(JSON.stringify({issued:result.invoices.length,assigned:result.assigned,failed:result.failed}));if(result.failed)process.exitCode=1;}
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}finally{db.release();await pool.end();}
}
main().catch(()=>{console.error('Automation worker failed; review configuration, database and audit records');process.exitCode=1;});
