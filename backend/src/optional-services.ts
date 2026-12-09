import {BadRequestException,ConflictException,ForbiddenException,NotFoundException,ServiceUnavailableException,HttpException} from '@nestjs/common';
import {createHmac} from 'node:crypto';
import {z} from 'zod';
import {Context,allow,audit,parse} from './db';
import {analytics} from './intelligence';

// Platform-configured quotas, not prices or paid billing contracts.
const quotas:Record<string,{ai:number,integration:number}>={trial:{ai:5,integration:5},starter:{ai:10,integration:20},professional:{ai:50,integration:100},enterprise:{ai:100,integration:500}};
async function config(c:Context){return (await c.db.query('SELECT * FROM mindcrm.workspace_settings WHERE tenant_id=$1',[c.tenant])).rows[0]||{plan:'trial',ai_enabled:false,external_integrations_enabled:false,version:0};}
async function spend(c:Context,feature:'ai'|'integration',plan:string){
 const max=(quotas[plan]||quotas.trial)[feature];
 const r=await c.db.query(`INSERT INTO mindcrm.workspace_usage AS w(tenant_id,usage_date,feature,used) SELECT id,timezone(timezone,now())::date,$2,1 FROM mindcrm.tenants WHERE id=$1 ON CONFLICT(tenant_id,usage_date,feature) DO UPDATE SET used=w.used+1 WHERE w.used<$3 RETURNING used`,[c.tenant,feature,max]);
 if(!r.rowCount)throw new TooManyRequestsException('Workspace daily quota reached');
 return {used:r.rows[0].used,limit:max};
}
export async function features(c:Context){const s=await config(c);const usage=(await c.db.query('SELECT feature,used FROM mindcrm.workspace_usage WHERE tenant_id=$1 AND usage_date=(SELECT timezone(timezone,now())::date FROM mindcrm.tenants WHERE id=$1)',[c.tenant])).rows;return {plan:s.plan,version:s.version,ai_enabled:s.ai_enabled,external_integrations_enabled:s.external_integrations_enabled,ai_configured:!!(process.env.OPENAI_API_KEY&&process.env.OPENAI_MODEL),gateway_configured:!!(process.env.MINDCRM_GATEWAY_URL&&process.env.MINDCRM_GATEWAY_SECRET),quotas:quotas[s.plan]||quotas.trial,usage};}
export async function setFeatures(c:Context,body:unknown){
 if(c.role!=='Admin')throw new ForbiddenException('Workspace administrator required');
 const v=parse(z.object({version:z.number().int().min(0),ai_enabled:z.boolean(),external_integrations_enabled:z.boolean(),acknowledge_external_processing:z.literal(true)}).strict(),body);
 const r=v.version===0?await c.db.query('INSERT INTO mindcrm.workspace_settings(tenant_id,ai_enabled,external_integrations_enabled) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING version',[c.tenant,v.ai_enabled,v.external_integrations_enabled]):await c.db.query('UPDATE mindcrm.workspace_settings SET ai_enabled=$2,external_integrations_enabled=$3,version=version+1,updated_at=now() WHERE tenant_id=$1 AND version=$4 RETURNING version',[c.tenant,v.ai_enabled,v.external_integrations_enabled,v.version]);
 if(!r.rowCount)throw new ConflictException('Settings changed');await audit(c,'workspace.features','workspace',c.tenant,{ai:v.ai_enabled,integrations:v.external_integrations_enabled});return features(c);
}
export async function summary(c:Context,body:unknown){
 await allow(c,'mindIQ:read');const v=parse(z.object({kind:z.enum(['management_summary','sales_actions','collections_actions']),confirm_external_processing:z.literal(true)}).strict(),body);const s=await config(c);
 if(!s.ai_enabled||!process.env.OPENAI_API_KEY||!process.env.OPENAI_MODEL)throw new ServiceUnavailableException('Optional model service is disabled or not configured');
 // Only aggregate totals/counts are sent. No tenant ID, names, contacts, notes,
 // record identifiers, custom instructions, or free-form customer information.
 const a=await analytics(c);
 const aggregate={pipeline:a.pipeline.map(x=>({currency:x.currency,count:x.count,amount:x.amount,weighted:x.weighted})),aging:a.aging,alerts:a.alerts};
 const usage=await spend(c,'ai',s.plan);
 let result:Response;try{result=await fetch('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL,store:false,max_output_tokens:700,instructions:'You are a business operations analyst. Use only the provided aggregates. State limitations and distinguish facts from suggestions. Do not invent figures, identify people, offer legal/tax advice, or claim any action was executed. Respond in plain text with concise prioritized recommendations.',input:JSON.stringify({task:v.kind,metrics:aggregate})}),signal:AbortSignal.timeout(12000)});}catch{throw new ServiceUnavailableException('Model provider unavailable');}
 if(!result.ok)throw new ServiceUnavailableException('Model provider rejected the request');
 const data=await result.json();const text=(data.output||[]).flatMap((x:any)=>x.type==='message'?(x.content||[]):[]).filter((x:any)=>x.type==='output_text').map((x:any)=>String(x.text||'')).join('\n').slice(0,12000);
 if(!text)throw new ServiceUnavailableException('Model returned no summary');
 await audit(c,'ai.summary','workspace',c.tenant,{kind:v.kind,model:process.env.OPENAI_MODEL,usage});return {text,usage,kind:v.kind,disclaimer:'Advisory output; verify against business records. No actions performed.'};
}
export async function reviewDraft(c:Context,id:string,body:unknown){
 await allow(c,'integrations:approve');const v=parse(z.object({decision:z.enum(['approve','cancel'])}).strict(),body);const r=(await c.db.query('SELECT * FROM mindcrm.integration_jobs WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id])).rows[0];if(!r)throw new NotFoundException();if(r.state!=='draft')throw new ConflictException('Draft is no longer pending');if(v.decision==='approve'&&r.requested_by===c.actor)throw new ForbiddenException('Independent reviewer required');
 const state=v.decision==='approve'?'approved':'cancelled';await c.db.query('UPDATE mindcrm.integration_jobs SET state=$3,approved_by=$4,approved_at=now() WHERE tenant_id=$1 AND id=$2',[c.tenant,id,state,c.actor]);await audit(c,'integration.'+state,'integration_job',id,{});return {id,state};
}
export async function exportDraft(c:Context,id:string){await allow(c,'integrations:read');const r=(await c.db.query('SELECT provider,action,payload,state FROM mindcrm.integration_jobs WHERE tenant_id=$1 AND id=$2',[c.tenant,id])).rows[0];if(!r)throw new NotFoundException();if(!['approved','sent','exported'].includes(r.state))throw new ConflictException('Approve draft before exporting');return r;}
export async function dispatch(c:Context,id:string,body:unknown){
 await allow(c,'integrations:dispatch');parse(z.object({confirm_external_delivery:z.literal(true)}).strict(),body);
 const s=await config(c);const url=process.env.MINDCRM_GATEWAY_URL,secret=process.env.MINDCRM_GATEWAY_SECRET;
 if(!s.external_integrations_enabled||!url||!secret)throw new ServiceUnavailableException('External gateway is disabled or not configured');
 const endpoint=new URL(url);if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password)throw new ServiceUnavailableException('Gateway must use trusted HTTPS');
 const r=(await c.db.query('SELECT * FROM mindcrm.integration_jobs WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id])).rows[0];if(!r)throw new NotFoundException();if(!['approved','failed'].includes(r.state)||!r.approved_by)throw new ConflictException('Reviewed draft required');if(r.attempts>=5)throw new ConflictException('Manual investigation required after five attempts');
 const usage=await spend(c,'integration',s.plan);
 const payload=JSON.stringify({job_id:id,workspace_id:c.tenant,provider:r.provider,action:r.action,payload:r.payload});
 const stamp=String(Math.floor(Date.now()/1000)),signature=createHmac('sha256',secret).update(stamp+'.'+payload).digest('hex');
 let ok=false,error='gateway_unavailable';
 try{const response=await fetch(endpoint,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-MindCRM-Timestamp':stamp,'X-MindCRM-Signature':signature,'Idempotency-Key':id},body:payload,signal:AbortSignal.timeout(8000)});ok=response.ok;if(!ok)error='gateway_http_'+response.status;}catch{}
 const state=ok?'sent':'failed';await c.db.query('UPDATE mindcrm.integration_jobs SET state=$3,attempts=attempts+1,last_error=$4,sent_at=CASE WHEN $3=\'sent\' THEN now() ELSE sent_at END WHERE tenant_id=$1 AND id=$2',[c.tenant,id,state,ok?null:error]);
 await audit(c,'integration.dispatch','integration_job',id,{state,usage});return {id,state,error:ok?null:error};
}
