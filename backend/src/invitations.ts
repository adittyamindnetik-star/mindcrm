import {BadRequestException,ConflictException,ForbiddenException,NotFoundException,ServiceUnavailableException} from '@nestjs/common';
import {randomBytes,createHash} from 'node:crypto';
import {z} from 'zod';
import {auth,pool,Context,parse,uuid,audit} from './db';
function enabled(){if(process.env.MINDCRM_INVITES_ENABLED!=='true')throw new ServiceUnavailableException('Invitations disabled by platform operator');}
function admin(c:Context){if(c.role!=='Admin')throw new ForbiddenException('Workspace administrator required');}
const digest=(token:string)=>createHash('sha256').update(token,'utf8').digest('hex');
async function createAuthAccount(email:string,displayName:string,tenant:string,inviteToken:string){
 const base=process.env.SUPABASE_URL?.replace(/\/$/,'');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const appUrl=process.env.MINDCRM_APP_URL;
 if(!base||!key||!appUrl)throw new ServiceUnavailableException('One-time account creation setup is incomplete');
 const temporaryPassword=randomBytes(32).toString('base64url')+'A9!';
 let response:Response;
 try{response=await fetch(base+'/auth/v1/admin/users',{method:'POST',redirect:'error',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({email,password:temporaryPassword,email_confirm:true,user_metadata:{display_name:displayName}}),signal:AbortSignal.timeout(10000)});}catch{throw new ServiceUnavailableException('Supabase account service is unavailable');}
 const created=await response.json().catch(()=>({}));
 if(!response.ok){
  const message=String(created.msg||created.message||created.error_description||'').toLowerCase();
  if(response.status===422&&/already|exists|registered/.test(message))return {account_created:false,password_setup_email_sent:false};
  throw new ServiceUnavailableException('Supabase could not create this account');
 }
 const redirect=new URL('/',appUrl);
 redirect.searchParams.set('recovery','1');
 redirect.searchParams.set('workspace',tenant);
 redirect.searchParams.set('invite',inviteToken);
 let setupSent=false;
 try{
  const sent=await fetch(base+'/auth/v1/recover?redirect_to='+encodeURIComponent(redirect.toString()),{method:'POST',redirect:'error',headers:{apikey:process.env.SUPABASE_ANON_KEY||'','Content-Type':'application/json'},body:JSON.stringify({email}),signal:AbortSignal.timeout(10000)});
  setupSent=sent.ok;
 }catch{}
 return {account_created:true,password_setup_email_sent:setupSent,temporary_password:setupSent?null:temporaryPassword};
}
export async function list(c:Context){admin(c);return (await c.db.query("SELECT i.id,i.email,i.display_name,i.expires_at,i.state,i.created_at,i.claimed_at,r.name role FROM mindcrm.member_invitations i JOIN mindcrm.roles r ON(r.tenant_id,r.id)=(i.tenant_id,i.role_id) WHERE i.tenant_id=$1 ORDER BY i.created_at DESC LIMIT 100",[c.tenant])).rows;}
export async function create(c:Context,body:unknown){enabled();admin(c);const v=parse(z.object({email:z.string().trim().email().max(254).transform(x=>x.toLowerCase()),display_name:z.string().trim().min(1).max(200),role_id:uuid}).strict(),body);
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':member_admin']);
 const r=(await c.db.query("SELECT id FROM mindcrm.roles WHERE tenant_id=$1 AND id=$2 AND lower(name)<>'admin'",[c.tenant,v.role_id])).rows[0];if(!r)throw new BadRequestException('Select a non-administrator role');
 await c.db.query("UPDATE mindcrm.member_invitations SET state='revoked' WHERE tenant_id=$1 AND email=$2 AND state='pending'",[c.tenant,v.email]);
 const count=(await c.db.query("SELECT count(*)::int n FROM mindcrm.member_invitations WHERE tenant_id=$1 AND state='pending' AND expires_at>now()",[c.tenant])).rows[0].n;if(count>=100)throw new ConflictException('Too many pending invitations');
 const token=randomBytes(32).toString('hex');
 const account=await createAuthAccount(v.email,v.display_name,c.tenant,token);
 const result=(await c.db.query("INSERT INTO mindcrm.member_invitations(tenant_id,email,display_name,role_id,token_hash,expires_at,created_by) VALUES($1,$2,$3,$4,$5,now()+interval '48 hours',$6) RETURNING id,email,expires_at",[c.tenant,v.email,v.display_name,v.role_id,digest(token),c.actor])).rows[0];
 await audit(c,'member.invite','invitation',result.id,{role_id:v.role_id,expires_at:result.expires_at,account_created:account.account_created});return {...result,...account,token};
}
export async function revoke(c:Context,id:string){admin(c);const r=await c.db.query("UPDATE mindcrm.member_invitations SET state='revoked' WHERE tenant_id=$1 AND id=$2 AND state='pending' RETURNING id",[c.tenant,id]);if(!r.rowCount)throw new NotFoundException();await audit(c,'member.invite.revoke','invitation',id,{});return {id,state:'revoked'};}
export async function claim(bearer:string|undefined,tenantInput:string|undefined,body:unknown){
 enabled();const user=await auth(bearer),tenant=parse(uuid,tenantInput),v=parse(z.object({token:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),body);
 if(!user.confirmedEmail)throw new ForbiddenException('Confirmed identity-provider email required');
 const db=await pool.connect();let discard=false;
 try{await db.query('BEGIN');await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='30s'");await db.query("SELECT set_config('mindcrm.tenant_id',$1,true),set_config('mindcrm.subject',$2,true),set_config('mindcrm.issuer',$3,true)",[tenant,user.subject,user.issuer]);
 await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[tenant+':member_admin']);
 const i=(await db.query("SELECT i.* FROM mindcrm.member_invitations i JOIN mindcrm.tenants t ON t.id=i.tenant_id JOIN mindcrm.roles r ON(r.tenant_id,r.id)=(i.tenant_id,i.role_id) WHERE i.tenant_id=$1 AND i.token_hash=$2 AND i.email=$3 AND i.state='pending' AND i.expires_at>now() AND t.active AND lower(r.name)<>'admin' FOR UPDATE OF i",[tenant,digest(v.token),user.confirmedEmail])).rows[0];
 if(!i)throw new ForbiddenException('Invitation is invalid, expired or unavailable');
 await db.query('INSERT INTO mindcrm.identities(issuer,subject,email) VALUES($1,$2,$3) ON CONFLICT(issuer,subject) DO NOTHING',[user.issuer,user.subject,user.confirmedEmail]);
 const identity=(await db.query('SELECT id FROM mindcrm.identities WHERE issuer=$1 AND subject=$2',[user.issuer,user.subject])).rows[0];
 if((await db.query('SELECT 1 FROM mindcrm.members WHERE tenant_id=$1 AND identity_id=$2',[tenant,identity.id])).rowCount)throw new ConflictException('Membership already exists; contact your administrator');
 const member=(await db.query('INSERT INTO mindcrm.members(tenant_id,identity_id,role_id,display_name) VALUES($1,$2,$3,$4) RETURNING id',[tenant,identity.id,i.role_id,i.display_name])).rows[0];
 await db.query("UPDATE mindcrm.member_invitations SET state='claimed',claimed_by=$3,claimed_at=now() WHERE tenant_id=$1 AND id=$2",[tenant,i.id,member.id]);
 await db.query('INSERT INTO mindcrm.audit_events(tenant_id,actor_id,action,entity_type,entity_id,after_data) VALUES($1,$2,$3,$4,$5,$6)',[tenant,member.id,'member.invite.claim','invitation',i.id,JSON.stringify({role_id:i.role_id})]);
 await db.query('COMMIT');return {id:member.id,tenant};
 }catch(e){try{await db.query('ROLLBACK')}catch{discard=true;db.release(true);}throw e;}finally{if(!discard)db.release();}
}
