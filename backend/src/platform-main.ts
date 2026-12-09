// Separate local operator process. Not part of the public tenant application.
import {createServer,IncomingMessage,ServerResponse} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {Pool} from 'pg';
import {auth,parse,uuid} from './db';
import {assertPlatformRole,overview,changePlan} from './platform';
import {HttpException} from '@nestjs/common';
async function main(){
 if(process.env.MINDCRM_PLATFORM_ENABLED!=='true'||!process.env.PLATFORM_DATABASE_URL)throw Error('Platform disabled');
 const ids=(process.env.MINDCRM_PLATFORM_OPERATORS||'').split(',').filter(Boolean).map(x=>parse(uuid,x.trim()));
 if(!ids.length)throw Error('Explicit operator identity allowlist required');
 const url=new URL(process.env.SUPABASE_URL||'');if(url.protocol!=='https:')throw Error('HTTPS identity provider required');
 const db=new Pool({connectionString:process.env.PLATFORM_DATABASE_URL,max:2,connectionTimeoutMillis:5000,statement_timeout:12000,ssl:process.env.PG_CA_CERT?{ca:process.env.PG_CA_CERT,rejectUnauthorized:true}:undefined});
 await assertPlatformRole(db);
 const port=Number(process.env.MINDCRM_PLATFORM_PORT||3018);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port');
 const origin='http://127.0.0.1:'+port,files:Record<string,[string,string]>={'/':['index.html','text/html; charset=utf-8'],'/platform.js':['platform.js','text/javascript; charset=utf-8'],'/platform.css':['platform.css','text/css; charset=utf-8']};
 let windowStart=0,count=0;
 const server=createServer(async(req,res)=>{
 const send=(status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(data));};
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'none';script-src 'self';style-src 'self';connect-src 'self' "+url.origin+";form-action 'none';frame-ancestors 'none';base-uri 'none'");
 try{
 if(req.headers.host!=='127.0.0.1:'+port)return send(403,{message:'Local origin required'});
 if(req.method==='GET'&&req.url&&Object.hasOwn(files,req.url)){const [file,type]=files[req.url];res.writeHead(200,{'Content-Type':type}).end(await readFile(resolve(process.cwd(),'platform',file)));return;}
 if(req.method==='GET'&&req.url==='/api/config')return send(200,{supabaseUrl:url.href.replace(/\/$/,''),anonKey:process.env.SUPABASE_ANON_KEY});
 const now=Date.now();if(now-windowStart>60000){windowStart=now;count=0;}if(++count>60)return send(429,{message:'Rate limit reached'});
 if(req.method==='POST'&&req.headers.origin!==origin)return send(403,{message:'Local origin required'});
 const operator=await auth(req.headers.authorization,'required');if(!ids.includes(operator.subject))return send(403,{message:'Not a platform operator'});
 const client=await db.connect();try{await client.query('BEGIN');await client.query("SET LOCAL lock_timeout='5s'");
 let result;
 if(req.method==='GET'&&req.url==='/api/workspaces')result=await overview(client);
 else if(req.method==='POST'&&/^\/api\/workspaces\/[0-9a-f-]+\/plan$/i.test(req.url||'')){
 let body='';for await(const chunk of req){body+=chunk.toString();if(body.length>16000)throw new HttpException('Request too large',413);}
 let parsed;try{parsed=JSON.parse(body)}catch{throw new HttpException('Invalid JSON',400)}
 result=await changePlan(client,operator.subject,parse(uuid,req.url!.split('/')[3]),parsed);
 }else throw new HttpException('Not found',404);
 await client.query('COMMIT');send(200,result);
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e;}finally{client.release();}
 }catch(e){const code=e instanceof HttpException?e.getStatus():['23505','23514','23503','55P03'].includes((e as any)?.code)?409:500;send(code,{message:code===500?'Operator request failed':e instanceof HttpException?e.message:'Business constraint rejected the request'});}
 });
 server.listen(port,'127.0.0.1',()=>console.log('MindAdmin local operator console: '+origin));
}
main().catch(()=>{console.error('Platform console failed configuration checks');process.exitCode=1;});
