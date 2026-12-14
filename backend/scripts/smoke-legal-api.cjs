#!/usr/bin/env node
"use strict";
const base=(process.env.LEGAL_API_BASE_URL||"").replace(/\/$/,"");
const token=process.env.LEGAL_SMOKE_ACCESS_TOKEN||"";
const workspace=process.env.LEGAL_WORKSPACE_ID||"";
const caseId=process.env.LEGAL_SMOKE_CASE_ID||"";
const allowWrites=process.env.LEGAL_SMOKE_ALLOW_BILLING_WRITES==="true";
const paymentAmount=process.env.LEGAL_SMOKE_PAYMENT_AMOUNT||"";
if(!base){console.error("LEGAL_API_BASE_URL is required");process.exit(2);}
if(!/^https:\/\//i.test(base)){console.error("LEGAL_API_BASE_URL must use HTTPS");process.exit(2);}
if(!token||!workspace){console.error("LEGAL_SMOKE_ACCESS_TOKEN and LEGAL_WORKSPACE_ID are required; values are never printed");process.exit(2);}
const auth={"Authorization":"Bearer "+token,"X-Workspace":workspace,"Accept":"application/json","Content-Type":"application/json"};
async function call(label,path,{method="GET",body}={}){
 const response=await fetch(base+path,{method,headers:auth,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const text=await response.text();let data=null;try{data=text?JSON.parse(text):null;}catch{data={message:text.slice(0,200)};}
 if(!response.ok)throw Error(label+" failed with HTTP "+response.status+" ("+(data?.error?.code||data?.code||"API_ERROR")+")");
 console.log("PASS "+label+" ["+response.status+"]");return data;
}
async function main(){
 await call("health (auth/workspace check)","/v1/legal/health");
 await call("board read","/v1/legal/board?limit=1");
 await call("diary read","/v1/legal/diary?limit=1");
 if(!caseId){console.log("SKIP billing: set LEGAL_SMOKE_CASE_ID to run read-only case billing");return;}
 await call("case billing read","/v1/legal/cases/"+encodeURIComponent(caseId)+"/billing");
 if(!allowWrites){console.log("SKIP billing writes: set LEGAL_SMOKE_ALLOW_BILLING_WRITES=true only in an isolated test workspace");return;}
 if(!paymentAmount||!/^\d+(\.\d{1,2})?$/.test(paymentAmount)){throw Error("Write flow requires LEGAL_SMOKE_PAYMENT_AMOUNT as a positive decimal.");}
 const q=await call("create smoke quotation","/v1/legal/cases/"+encodeURIComponent(caseId)+"/quotations",{method:"POST",body:{title:"API smoke check",amount:paymentAmount,status:"draft"}});
 const qid=q?.id||q?.quotation?.id;
 if(!qid)throw Error("Quotation response did not include an ID; stopping before invoice.");
 const invoice=await call("create smoke invoice from quotation","/v1/legal/cases/"+encodeURIComponent(caseId)+"/invoices",{method:"POST",body:{quotation_id:qid}});
 const iid=invoice?.id||invoice?.invoice?.id;
 if(!iid)throw Error("Invoice response did not include an ID; stopping before payment.");
 if(process.env.LEGAL_SMOKE_RECORD_PAYMENT==="true"){
  const idem=process.env.LEGAL_SMOKE_IDEMPOTENCY_KEY;
  if(!idem)throw Error("Payment write requires LEGAL_SMOKE_IDEMPOTENCY_KEY.");
  await call("record smoke payment","/v1/legal/cases/"+encodeURIComponent(caseId)+"/payments",{method:"POST",body:{amount:paymentAmount,method:"bank",invoice_id:iid,idempotency_key:idem}});
 }
}
main().catch(error=>{console.error("FAIL "+error.message);process.exitCode=1;});
