/* MindCRM Legal browser API client. No token is copied to localStorage or logged.
 * @typedef {{params?:Record<string,string|number>,query?:Record<string,unknown>,body?:unknown,signal?:AbortSignal,headers?:Record<string,string>}} LegalRequest
 * @typedef {{status:number,code:string,message:string,details:unknown,requestId:string|null,retryable:boolean}} LegalApiErrorShape
 */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.MindCrmLegalApi=factory();})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const ROUTES=[
["GET","/legal/today"],["GET","/legal/needs-date"],["GET","/legal/conflicts"],["GET","/legal/fees"],["GET","/legal/pull-list"],
["GET","/legal/clients"],["POST","/legal/clients"],["PATCH","/legal/clients/:id"],["GET","/legal/clients/:id/portal-links"],["POST","/legal/clients/:id/portal-links"],
["POST","/legal/portal-links/:id/revoke"],["GET","/legal/portal/:token",true],["POST","/legal/matters/:id/file"],["POST","/legal/cases/:id/dispose"],
["GET","/legal/cause-list/confirm"],["POST","/legal/cause-list/confirm/:id"],["GET","/legal/cause-list/today"],["POST","/legal/cause-list/run"],
["GET","/legal/board"],["GET","/legal/clients-board"],["GET","/legal/reminders"],["POST","/legal/reminders/hearings"],["GET","/legal/handlers"],
["PATCH","/legal/cases/:id/next-action"],["POST","/legal/cases/:id/handover"],["GET","/legal/cases/:id/timeline"],["GET","/legal/cases/:id/checklist"],
["POST","/legal/cases/:id/checklist/seed"],["POST","/legal/cases/:id/checklist"],["PATCH","/legal/checklist/:id"],
["GET","/legal/notifications"],["POST","/legal/notifications"],["PATCH","/legal/notifications/:id"],["GET","/legal/diary"],
["GET","/legal/clients/:id/history"],["GET","/legal/reports"],["GET","/legal/file-register"],["GET","/legal/cause-list/parity"],
["POST","/legal/cases/:id/quotations"],["POST","/legal/cases/:id/invoices"],["POST","/legal/cases/:id/payments"],["GET","/legal/cases/:id/billing"],
["GET","/legal/clients/:id/billing"],["GET","/legal/payments/:id/receipt"],["GET","/legal/health"],
["POST","/legal/clients/:id/retainer/deposit"],["POST","/legal/clients/:id/retainer/refund"],["POST","/legal/clients/:id/retainer/apply"],["GET","/legal/clients/:id/retainer"],
["GET","/legal/deadline-templates"],["POST","/legal/deadline-templates"],["POST","/legal/cases/:id/deadlines/generate"],["POST","/legal/cases/:id/deadlines"],
["GET","/legal/cases/:id/deadlines"],["PATCH","/legal/deadlines/:id"],["GET","/legal/deadlines/attention"],
["POST","/legal/cases/:id/hearing-outcome"],["GET","/legal/cases/:id/hearing-outcomes"],["GET","/legal/cases/:id/health"],
["GET","/legal/case-health"],["GET","/legal/cases/:id/brief"],["GET","/legal/:resource"],["POST","/legal/:resource"],["PATCH","/legal/:resource/:id"]
];
const slug=s=>s.replace(/^\//,"").replace(/:([a-zA-Z0-9_]+)/g,(_,n)=>n[0].toUpperCase()+n.slice(1)).replace(/[^a-zA-Z0-9]+(.)?/g,(_,c)=>c?c.toUpperCase():"");
const operationName=(method,path)=>method.toLowerCase()+slug(path).replace(/^./,c=>c.toUpperCase());
class ApiError extends Error{constructor({status=0,code="NETWORK_ERROR",message="Request failed",details=null,requestId=null,retryable=false}){super(message);this.name="LegalApiError";Object.assign(this,{status,code,details,requestId,retryable});}}
function createLegalApi({supabase,getWorkspaceId,fetchImpl=globalThis.fetch,baseUrl="/v1",onSessionExpired}={}){
 if(typeof fetchImpl!=="function")throw new TypeError("fetchImpl is required");
 const root=String(baseUrl).replace(/\/$/,"");
 async function request(method,path,options={}){
  const authless=options.auth==="none";
  const headers={"Accept":"application/json",...(options.headers||{})};
  if(options.body!==undefined){headers["Content-Type"]="application/json";}
  if(!authless){
   if(!supabase?.auth?.getSession)throw new ApiError({code:"AUTH_UNAVAILABLE",message:"Supabase session provider is unavailable"});
   const result=await supabase.auth.getSession();const session=result?.data?.session;
   if(result?.error||!session?.access_token)throw new ApiError({status:401,code:"SESSION_REQUIRED",message:"Sign in is required"});
   headers.Authorization="Bearer "+session.access_token;
   const workspace=typeof getWorkspaceId==="function"?await getWorkspaceId():getWorkspaceId;
   if(!workspace)throw new ApiError({status:400,code:"WORKSPACE_REQUIRED",message:"Choose a workspace"});
   headers["X-Workspace"]=String(workspace);
  }
  let url=root+path;
  const q=options.query||{};const pairs=[];
  for(const [k,v] of Object.entries(q)){if(v!==undefined&&v!==null)for(const item of Array.isArray(v)?v:[v])pairs.push(encodeURIComponent(k)+"="+encodeURIComponent(String(item)));}
  if(pairs.length)url+=(url.includes("?")?"&":"?")+pairs.join("&");
  let response;
  try{response=await fetchImpl(url,{method,headers,signal:options.signal,body:options.body===undefined?undefined:JSON.stringify(options.body)});}
  catch(error){if(error?.name==="AbortError")throw error;throw new ApiError({code:"NETWORK_ERROR",message:"Network request failed",details:null,retryable:true});}
  const text=await response.text();let data=null;
  if(text){try{data=JSON.parse(text);}catch{data={message:text};}}
  if(!response.ok){
   if(response.status===401&&onSessionExpired)onSessionExpired();
   const e=data?.error||data||{};
   throw new ApiError({status:response.status,code:e.code||"HTTP_ERROR",message:e.message||response.statusText||"Request failed",details:e.details??null,requestId:response.headers?.get?.("x-request-id")||null,retryable:response.status===429||response.status>=500});
  }
  return data;
 }
 const routes={};
 for(const [method,path,publicRoute] of ROUTES){
  const key=operationName(method,path);
  if(routes[key])throw new Error("Duplicate API operation: "+key);
  routes[key]=(requestOptions={})=>{
   let resolved=path;
   for(const token of path.match(/:[^/]+/g)||[]){const name=token.slice(1),value=requestOptions.params?.[name];if(value===undefined||value===null)throw new TypeError("Missing path parameter: "+name);resolved=resolved.replace(token,encodeURIComponent(String(value)));}
   return request(method,resolved,{...requestOptions,auth:publicRoute?"none":requestOptions.auth});
  };
 }
 return Object.freeze({request,routes,routeCount:ROUTES.length});
}
return {ROUTES,ApiError,createLegalApi,operationName};
});
