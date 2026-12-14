import {Pool,PoolClient} from 'pg';
import {BadRequestException,ForbiddenException,UnauthorizedException,ServiceUnavailableException} from '@nestjs/common';
import {z} from 'zod';
import {enforceMfa,mfaPolicy} from './mfa';
export const uuid=z.string().uuid();
const dbUrl=process.env.DATABASE_URL||'';
const needsSsl=/sslmode=(require|verify-ca|verify-full)/.test(dbUrl)||/\.(supabase\.co|pooler\.supabase\.com|neon\.tech)([:/?]|$)/.test(dbUrl);
export const pool=new Pool({connectionString:dbUrl,max:5,connectionTimeoutMillis:8000,idleTimeoutMillis:10000,statement_timeout:12000,ssl:process.env.PG_CA_CERT?{ca:process.env.PG_CA_CERT,rejectUnauthorized:true}:(needsSsl?{rejectUnauthorized:false}:undefined)});
export type Context={db:PoolClient;tenant:string;actor:string;role:string;roleId:string};
export function parse<S extends z.ZodTypeAny>(schema:S,value:unknown):z.output<S>{const r=schema.safeParse(value);if(!r.success)throw new BadRequestException(r.error.issues.map(i=>i.path.join('.')+': '+i.message));return r.data;}
export async function auth(token:string|undefined,policy:'enrolled'|'required'=mfaPolicy()){
 if(!token?.startsWith('Bearer ')||token.length>12000)throw new UnauthorizedException();
 const url=process.env.SUPABASE_URL?.replace(/\/$/,'');if(!url||!process.env.SUPABASE_ANON_KEY)throw new Error('Auth configuration missing');
 let response:Response;try{response=await fetch(url+'/auth/v1/user',{headers:{apikey:process.env.SUPABASE_ANON_KEY,Authorization:token},redirect:'error',signal:AbortSignal.timeout(8000)});}catch{throw new ServiceUnavailableException('Identity service unavailable');}
 if(response.status===429||response.status>=500)throw new ServiceUnavailableException('Identity service temporarily unavailable');if(!response.ok)throw new UnauthorizedException('Invalid or expired session');
 const user=await response.json();const subject=parse(uuid,user.id),issuer=url+'/auth/v1';enforceMfa(token,user,issuer,policy);const email=z.string().email().max(254).safeParse(user.email);return {subject,issuer,confirmedEmail:user.email_confirmed_at&&email.success?email.data.toLowerCase():null};
}
export async function transaction<T>(token:string|undefined,tenantInput:string|undefined,fn:(c:Context)=>Promise<T>):Promise<T>{
 const user=await auth(token);const tenant=parse(uuid,tenantInput);const db=await pool.connect();let discarded=false;
 try{await db.query('BEGIN');await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='30s'");await db.query("SELECT set_config('mindcrm.tenant_id',$1,true),set_config('mindcrm.subject',$2,true),set_config('mindcrm.issuer',$3,true)",[tenant,user.subject,user.issuer]);
 const {rows}=await db.query(`SELECT m.id,m.role_id,r.name role FROM mindcrm.members m JOIN mindcrm.identities i ON i.id=m.identity_id JOIN mindcrm.roles r ON (r.tenant_id,r.id)=(m.tenant_id,m.role_id) JOIN mindcrm.tenants t ON t.id=m.tenant_id WHERE m.tenant_id=$1 AND i.subject=$2 AND i.issuer=$3 AND m.active AND t.active`,[tenant,user.subject,user.issuer]);
 if(rows.length!==1)throw new ForbiddenException('No active workspace membership');
 const member=rows[0];const result=await fn({db,tenant,actor:member.id,role:member.role,roleId:member.role_id});await db.query('COMMIT');return result;
 }catch(e){try{await db.query('ROLLBACK')}catch{discarded=true;db.release(true);throw e;}throw e;}finally{if(!discarded)db.release();}
}

export type Scope='own'|'team'|'all';
export async function permissionScope(c:Context,permission:string):Promise<Scope>{
 if(c.role==='Admin')return 'all';
 const r=await c.db.query('SELECT scope FROM mindcrm.role_permissions WHERE tenant_id=$1 AND role_id=$2 AND permission=$3',[c.tenant,c.roleId,permission]);
 const scope=r.rows[0]?.scope;
 if(!['own','team','all'].includes(scope))throw new ForbiddenException('Permission denied');
 return scope as Scope;
}
export async function allow(c:Context,permission:string){if(await permissionScope(c,permission)!=='all')throw new ForbiddenException('This action requires all-record permission');}
// ownerColumn is a server-defined SQL expression, never caller supplied.
export function ownerPredicate(scope:Scope,ownerColumn:string,actorParam:number){
 if(scope==='all')return 'TRUE';
 const actor='$'+actorParam+'::uuid';
 if(scope==='own')return ownerColumn+'='+actor;
 return ownerColumn+' IN (WITH RECURSIVE reporting(id) AS (SELECT '+actor+' UNION SELECT m.id FROM mindcrm.members m JOIN reporting r ON m.manager_id=r.id WHERE m.tenant_id=$1 AND m.active) SELECT id FROM reporting)';
}
export async function assertOwner(c:Context,scope:Scope,owner:string|null|undefined){
 if(scope==='all')return;if(!owner)throw new ForbiddenException('Record outside your scope');
 const r=await c.db.query('SELECT EXISTS(SELECT 1 FROM mindcrm.members WHERE tenant_id=$1 AND id=$2 AND '+ownerPredicate(scope,'id',3)+') ok',[c.tenant,owner,c.actor]);
 if(!r.rows[0].ok)throw new ForbiddenException('Record outside your scope');
}
export async function audit(c:Context,action:string,type:string,id:string,after:unknown){
 await c.db.query('INSERT INTO mindcrm.audit_events(tenant_id,actor_id,action,entity_type,entity_id,after_data) VALUES($1,$2,$3,$4,$5,$6)',[c.tenant,c.actor,action,type,id,JSON.stringify(after)]);
}
