#!/usr/bin/env node
"use strict";
const base=(process.env.LEGAL_API_BASE_URL||"").replace(/\/$/,"");
if(!base||!/^https:\/\//i.test(base)){console.error("Set LEGAL_API_BASE_URL to an HTTPS origin");process.exit(2);}
const headers={Accept:"application/json"};
if(process.env.LEGAL_HEALTH_ACCESS_TOKEN)headers.Authorization="Bearer "+process.env.LEGAL_HEALTH_ACCESS_TOKEN;
if(process.env.LEGAL_WORKSPACE_ID)headers["X-Workspace"]=process.env.LEGAL_WORKSPACE_ID;
(async()=>{
 const started=Date.now();
 try{
  const res=await fetch(base+"/v1/legal/health",{headers,signal:AbortSignal.timeout(Number(process.env.LEGAL_HEALTH_TIMEOUT_MS)||10000)});
  const raw=await res.text();let body;try{body=JSON.parse(raw);}catch{body=null;}
  const report={url:base+"/v1/legal/health",http_status:res.status,latency_ms:Date.now()-started,application_status:body?.status||"unknown",reasons:Array.isArray(body?.reasons)?body.reasons:[]};
  console.log(JSON.stringify(report));
  if(!res.ok||body?.status==="degraded"||body?.status!=="ok")process.exitCode=1;
 }catch(e){console.log(JSON.stringify({url:base+"/v1/legal/health",http_status:null,latency_ms:Date.now()-started,application_status:"unreachable",error:e.name==="TimeoutError"?"timeout":"network_error"}));process.exitCode=1;}
})();
