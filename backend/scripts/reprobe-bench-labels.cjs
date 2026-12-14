#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const path=require("node:path");
const USER_AGENT="MindCRM-Legal-BenchLabelProbe";
function isoDateInDhaka(now=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);}
function dateParam(iso){if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))throw new TypeError("date must be YYYY-MM-DD");const [y,m,d]=iso.split("-");return d+"/"+m+"/"+y;}
function benchUrl(division,id,date){
 const d=encodeURIComponent(dateParam(date));
 if(division==="appellate")return "https://www.supremecourt.gov.bd/web/cause_list_print_app.php?div_id=1&court_id="+encodeURIComponent(id)+"&date1="+d+"&result=1";
 if(division==="high_court")return "https://supremecourt.gov.bd/cl/cause_list.php?court_id="+encodeURIComponent(id)+"&date1="+d;
 throw new TypeError("Unsupported division: "+division);
}
function parseRobots(text,agent=USER_AGENT){
 const groups=[];let current=null,hasRule=false;
 for(const raw of String(text).split(/\r?\n/)){
  const line=raw.split("#")[0].trim();if(!line)continue;
  const m=line.match(/^(user-agent|allow|disallow)\s*:\s*(.*)$/i);if(!m)continue;
  const key=m[1].toLowerCase(),value=m[2].trim();
  if(key==="user-agent"){if(!current||hasRule){current={agents:[],rules:[]};groups.push(current);hasRule=false;}current.agents.push(value.toLowerCase());}
  else if(current){current.rules.push({allow:key==="allow",path:value});hasRule=true;}
 }
 const relevant=groups.filter(g=>g.agents.includes("*")||g.agents.includes(agent.toLowerCase()));
 return urlPath=>{const matches=relevant.flatMap(g=>g.rules).filter(r=>r.path&&urlPath.startsWith(r.path));if(!matches.length)return true;matches.sort((a,b)=>b.path.length-a.path.length);return matches[0].allow;};
}
function extractLabels(html){
 const lines=String(html).replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ")
  .replace(/<br\s*\/?\s*>/gi,"\n").replace(/<\/(tr|p|div|h\d|li|td|th)>/gi,"\n").replace(/<[^>]+>/g," ")
  .replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&nbsp;|&#160;/gi," ").replace(/[ \t]+/g," ").split("\n").map(x=>x.trim()).filter(Boolean);
 const head=lines.slice(0,60);
 const court=head.find(x=>/^(?:[A-Za-z ]*Building\s+)?Court No\.?\s*\d+(?:\s*\([^)]*\))?$/i.test(x))||head.find(x=>/^JUDGE-IN-CHAMBER(?:\s+\d+)?$/i.test(x))||head.find(x=>/court no\.?\s*\d+/i.test(x)&&x.length<100)||null;
 const bench=lines.find(x=>/bench\s*:/i.test(x)&&x.length<300)||null;
 return {label:court?.replace(/\s+/g," ").trim()||null,composition:bench?.replace(/\s+/g," ").trim()||null};
}
function buildPlan(map,date){
 if(!map?.divisions?.appellate?.mappings||!map?.divisions?.high_court?.mappings)throw new TypeError("Unsupported bench-map.json structure");
 return ["appellate","high_court"].flatMap(division=>map.divisions[division].mappings.map(item=>({division,court_id:item.court_id,old_label:item.label??null,old_composition:item.bench_composition??null,url:benchUrl(division,item.court_id,date)})));
}
async function probe(map,{date=isoDateInDhaka(),fetchImpl=globalThis.fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms)),delayMs=1500,contact,now=()=>new Date().toISOString()}={}){
 if(typeof fetchImpl!=="function")throw new TypeError("fetch implementation required");
 if(!contact||!String(contact).trim())throw new Error("Set MINDCRM_PROBE_CONTACT to a monitored contact address before probing");
 const plan=buildPlan(map,date),robots=new Map(),headers={"user-agent":USER_AGENT+" (contact: "+contact+")","accept":"text/plain, text/html;q=0.9"};
 const get=async(url)=>fetchImpl(url,{headers,signal:AbortSignal.timeout(20000)});
 for(const origin of [...new Set(plan.map(x=>new URL(x.url).origin))]){
  const res=await get(origin+"/robots.txt");if(!res.ok)throw new Error("Robots policy could not be read at "+origin+" (HTTP "+res.status+"); stopped without probing pages");
  robots.set(origin,parseRobots(await res.text()));
 }
 const report={schema_version:1,probed_at:now(),date,source:"official Bangladesh Supreme Court cause-list pages",results:[]};
 for(let i=0;i<plan.length;i++){
  const p=plan[i],u=new URL(p.url),allow=robots.get(u.origin);
  if(!allow(u.pathname+u.search))throw new Error("robots.txt disallows "+u.pathname+"; stopped before requesting this page");
  if(i>0)await sleep(Math.max(1500,delayMs));
  let res;
  for(let attempt=0;attempt<2;attempt++){
   res=await get(p.url);
   if(res.status!==429&&res.status<500)break;
   if(attempt===0)await sleep(3000);
  }
  if(!res.ok){report.results.push({...p,status:"fetch_error",http_status:res.status,observed_label:null,observed_composition:null,change:"unverified"});if(res.status===429||res.status>=500)throw new Error("Repeated throttling/server failure; halted at court_id "+p.court_id);continue;}
  const observed=extractLabels(await res.text());
  let change=observed.label===p.old_label?"unchanged":observed.label?"label_changed":"label_unavailable";
  if(observed.composition!==p.old_composition)change+=(change==="unchanged"?"":"; ")+"composition_"+(observed.composition?"changed":"unavailable");
  report.results.push({...p,status:"observed",http_status:res.status,observed_label:observed.label,observed_composition:observed.composition,change});
 }
 report.summary={total:report.results.length,changed:report.results.filter(x=>x.status==="observed"&&x.change!=="unchanged").length,errors:report.results.filter(x=>x.status!=="observed").length};
 return report;
}
async function main(argv=process.argv.slice(2),env=process.env){
 const mapPath=argv.find(x=>!x.startsWith("--"))||path.resolve(__dirname,"../data/bench-map.json"),date=(argv.find(x=>x.startsWith("--date="))||"").slice(7)||isoDateInDhaka();
 let map;try{map=JSON.parse(fs.readFileSync(mapPath,"utf8"));}catch(e){console.error("Unable to read bench map: "+e.message);return 2;}
 const plan=buildPlan(map,date);
 if(!argv.includes("--probe")){console.log(JSON.stringify({mode:"dry-run",date,bench_count:plan.length,origins:[...new Set(plan.map(x=>new URL(x.url).origin))],requires:"--probe and MINDCRM_PROBE_CONTACT"}));return 0;}
 try{
  const report=await probe(map,{date,contact:env.MINDCRM_PROBE_CONTACT,delayMs:Number(env.MINDCRM_PROBE_DELAY_MS)||1500});
  const out=argv.find(x=>x.startsWith("--report="))?.slice(9)||path.resolve(process.cwd(),"bench-label-diff-"+date+".json");
  fs.writeFileSync(out,JSON.stringify(report,null,2)+"\n",{flag:"wx"});console.log(JSON.stringify({report:out,...report.summary}));return 0;
 }catch(e){console.error(e.message);return 1;}
}
if(require.main===module)main().then(code=>{process.exitCode=code;});
module.exports={USER_AGENT,isoDateInDhaka,dateParam,benchUrl,parseRobots,extractLabels,buildPlan,probe,main};
