/* Local backup review/import helpers. Apply is opt-in and never retries writes. */
"use strict";
const COLLECTIONS={
 clients:{route:"/legal/clients",method:"POST",required:["name"]},
 matters:{route:"/legal/matters",method:"POST",required:["title"]},
 cases:{route:"/legal/cases",method:"POST",required:["court","no","year"]},
 orders:{route:"/legal/orders",method:"POST",required:["case_id","type"]},
 diary:{route:"/legal/diary",method:"POST",required:["case_id","date"]},
 files:{route:"/legal/paper-files",method:"POST",required:["case_id"]},
 docs:{route:"/legal/documents",method:"POST",required:["case_id","title"]},
 notifications:{route:"/legal/notifications",method:"POST",required:["channel","recipient","body"]}
};
const LOCAL_ONLY=["tasks","holidays","team"];
function normalizeText(v){return String(v??"").normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g," ");}
function fingerprint(collection,row){
 if(collection==="cases")return ["case",normalizeText(row.court),normalizeText(row.type),normalizeText(row.no),String(row.year||"")].join("|");
 if(collection==="clients")return ["client",normalizeText(row.name),normalizeText(row.phone)].join("|");
 return collection+"|"+String(row.id??row.title??row.date??"");
}
function parseBackup(input){
 const obj=typeof input==="string"?JSON.parse(input):input;
 const root=obj?.mindlegal&&typeof obj.mindlegal==="object"?obj.mindlegal:obj;
 if(!root||typeof root!=="object"||Array.isArray(root))throw new TypeError("Backup must be a JSON object or {mindlegal: collections}");
 return root;
}
function planImport(input,{existing=[]}={}){
 const data=parseBackup(input),plan=[],unsupported=[],errors=[],seen=new Map(),existingSet=new Set(existing.map(x=>x.fingerprint));
 for(const name of LOCAL_ONLY)if(Array.isArray(data[name])&&data[name].length)unsupported.push({collection:name,count:data[name].length,reason:"No verified write route in the legal API; export/review manually."});
 for(const [collection,spec] of Object.entries(COLLECTIONS)){
  const rows=data[collection];if(rows===undefined)continue;
  if(!Array.isArray(rows)){errors.push({collection,reason:"Expected an array"});continue;}
  rows.forEach((row,index)=>{
   if(!row||typeof row!=="object"||Array.isArray(row)){errors.push({collection,index,reason:"Row must be an object"});return;}
   const missing=spec.required.filter(k=>row[k]===undefined||row[k]===null||String(row[k]).trim()==="");
   const fp=fingerprint(collection,row);
   const duplicateLocal=seen.has(fp);if(!duplicateLocal)seen.set(fp,index);
   const duplicateExisting=existingSet.has(fp);
   plan.push({collection,index,localId:row.id??null,method:spec.method,path:spec.route,payload:{...row},fingerprint:fp,missing,duplicateLocalOf:duplicateLocal?seen.get(fp):null,duplicateExisting,decision:missing.length?"review":duplicateLocal||duplicateExisting?"review":"create"});
  });
 }
 return {dryRun:true,summary:{planned:plan.length,create:plan.filter(x=>x.decision==="create").length,review:plan.filter(x=>x.decision==="review").length,unsupported:unsupported.reduce((n,x)=>n+x.count,0),errors:errors.length},plan,unsupported,errors};
}
async function applyPlan(report,{api,confirm=false,transformRow,resolveConflict}={}){
 if(!confirm)throw new Error("Explicit confirm:true is required to perform writes");
 if(!api||typeof api.request!=="function")throw new TypeError("API client is required");
 const results=[];
 for(const item of report.plan){
  if(item.decision!=="create"){results.push({item,status:"skipped-review"});continue;}
  if(resolveConflict){const choice=await resolveConflict(item);if(choice!=="create"){results.push({item,status:"skipped-review"});continue;}}
  const payload=transformRow?await transformRow(item):item.payload;
  try{const result=await api.request(item.method,item.path,{body:payload});results.push({item,status:"created",result});}
  catch(error){results.push({item,status:"failed",error:{code:error.code||"ERROR",message:error.message}});throw Object.assign(new Error("Import stopped after a failed write; inspect result and resume manually."),{cause:error,results});}
 }
 return {results,created:results.filter(x=>x.status==="created").length};
}
module.exports={COLLECTIONS,LOCAL_ONLY,parseBackup,fingerprint,planImport,applyPlan};
