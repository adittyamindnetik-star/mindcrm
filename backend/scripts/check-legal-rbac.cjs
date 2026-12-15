#!/usr/bin/env node
'use strict';
// Read-only staging probe. Never print tokens, response bodies or client data.
function config(env){
  let url;try{url=new URL(env.BASE_URL);}catch{throw new Error('Invalid BASE_URL');}
  if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||
    !(url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))))
    throw new Error('Use an approved HTTPS origin or local HTTP');
  const token=env.RBAC_RESTRICTED_TOKEN,workspace=env.RBAC_WORKSPACE_A,other=env.RBAC_WORKSPACE_B;
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(!token||!/^[A-Za-z0-9._~-]+$/.test(token)||!uuid.test(workspace||'')||!uuid.test(other||'')||workspace.toLowerCase()===other.toLowerCase())
    throw new Error('Provide a restricted A token and distinct workspace UUIDs');
  const canary=env.RBAC_FEE_CANARY||'',control=env.RBAC_FEE_CONTROL_TOKEN||'';
  if(canary&&(!control||!/^[A-Za-z0-9._~-]+$/.test(control)))throw new Error('Canary requires a fee-authorized control token');
  return {origin:url.origin,token,workspace,other,canary,control};
}
function containsFeeKey(value){
  if(Array.isArray(value))return value.some(containsFeeKey);
  if(value&&typeof value==='object')return Object.entries(value).some(([k,v])=>
    ['fee_agreed','fee_received','fee_due'].includes(k.toLowerCase())||containsFeeKey(v));
  return false;
}
async function probe(env,fetchImpl=globalThis.fetch){
  const c=config(env),results=[];
  async function check(name,path,workspace,authenticated,validate){
    try{
      const headers=authenticated?{Authorization:'Bearer '+c.token,'X-Workspace':workspace}:{};
      const r=await fetchImpl(c.origin+path,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(30000)});
      const body=r.status===200?await r.json():null;
      const pass=validate(r.status,body);
      results.push({check:name,pass:!!pass});
    }catch{results.push({check:name,pass:false});}
  }
  const denied=s=>s===401||s===403;
  await check('anonymous denied','/v1/legal/board?limit=1','',false,denied);
  await check('workspace isolation','/v1/legal/board?limit=1',c.other,true,s=>s===403);
  await check('restricted board','/v1/legal/board?limit=20',c.workspace,true,
    (s,b)=>s===200&&Array.isArray(b)&&!containsFeeKey(b));
  await check('fee endpoint denied','/v1/legal/fees',c.workspace,true,s=>s===403);
  if(c.canary){
    try{
      const r=await fetchImpl(c.origin+'/v1/legal/notifications?limit=100',{method:'GET',headers:{Authorization:'Bearer '+c.control,'X-Workspace':c.workspace},redirect:'error',signal:AbortSignal.timeout(30000)});
      const present=r.status===200&&JSON.stringify(await r.json()).includes(c.canary);
      results.push({check:'authorized canary control',pass:present});
    }catch{results.push({check:'authorized canary control',pass:false});}
    await check('notification canary absent','/v1/legal/notifications?limit=100',c.workspace,true,
    (s,b)=>s===200&&!JSON.stringify(b).includes(c.canary));
  } else results.push({check:'notification canary absent',skipped:true});
  return results;
}
if(require.main===module){
  probe(process.env).then(results=>{
    for(const r of results)process.stdout.write(JSON.stringify(r)+'\n');
    if(results.some(r=>r.pass===false)||(process.env.RBAC_REQUIRE_CANARY==='true'&&results.some(r=>r.skipped)))process.exitCode=1;
  }).catch(()=>{process.stderr.write('Invalid RBAC probe configuration\n');process.exitCode=2;});
}
module.exports={config,containsFeeKey,probe};
