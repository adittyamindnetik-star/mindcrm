import {S3Client,PutObjectCommand,GetObjectCommand} from '@aws-sdk/client-s3';
import {createHash} from 'node:crypto';
import {ServiceUnavailableException} from '@nestjs/common';
const limit=524288;
export type ObjectStore={put(key:string,bytes:Buffer):Promise<void>;get(key:string,expected:number):Promise<Buffer>};
export function verifyBytes(bytes:Buffer,expected:number,sha:string){
 if(bytes.length!==expected||expected<1||expected>limit||createHash('sha256').update(bytes).digest('hex')!==sha)throw new ServiceUnavailableException('Attachment storage integrity check failed');
 return bytes;
}
export function objectKey(tenant:string,id:string){if(!/^[a-f0-9-]{36}$/.test(tenant)||!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid storage identifier');return 'mindcrm/'+tenant+'/'+id;}
export async function copyVerified(store:ObjectStore,key:string,bytes:Buffer,expected:number,sha:string){verifyBytes(bytes,expected,sha);await store.put(key,bytes);verifyBytes(await store.get(key,expected),expected,sha);}
let cached:ObjectStore|undefined;
export function objectStore():ObjectStore{
 if(process.env.MINDCRM_OBJECT_STORAGE!=='enabled')throw new ServiceUnavailableException('Private object storage is not enabled');
 if(cached)return cached;
 const bucket=process.env.MINDCRM_S3_BUCKET,region=process.env.MINDCRM_S3_REGION,accessKeyId=process.env.MINDCRM_S3_ACCESS_KEY,secretAccessKey=process.env.MINDCRM_S3_SECRET_KEY,endpoint=process.env.MINDCRM_S3_ENDPOINT;
 if(!bucket||!region||!accessKeyId||!secretAccessKey||!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket))throw new ServiceUnavailableException('Object storage configuration incomplete');
 if(endpoint){const u=new URL(endpoint);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw new ServiceUnavailableException('Trusted HTTPS storage endpoint required');}
 const client=new S3Client({region,credentials:{accessKeyId,secretAccessKey},...(endpoint?{endpoint,forcePathStyle:true}:{}),maxAttempts:1});
 const guard=async<T>(fn:()=>Promise<T>)=>{try{return await fn()}catch(e){if(e instanceof ServiceUnavailableException)throw e;throw new ServiceUnavailableException('Private object storage unavailable');}};
 cached={
 put:(key,bytes)=>guard(async()=>{await client.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:bytes,ContentType:'application/octet-stream',ContentLength:bytes.length}),{abortSignal:AbortSignal.timeout(10000)});}),
 get:(key,expected)=>guard(async()=>{const result=await client.send(new GetObjectCommand({Bucket:bucket,Key:key}),{abortSignal:AbortSignal.timeout(10000)});const body=result.Body as (AsyncIterable<Uint8Array>&{destroy?:()=>void})|undefined;
  if(!body||result.ContentLength!==expected||expected<1||expected>limit){body?.destroy?.();throw new ServiceUnavailableException('Object length mismatch');}
  const chunks:Buffer[]=[];let total=0;try{for await(const chunk of body){const bytes=Buffer.from(chunk);total+=bytes.length;if(total>expected)throw new ServiceUnavailableException('Object length mismatch');chunks.push(bytes);}if(total!==expected)throw new ServiceUnavailableException('Object length mismatch');return Buffer.concat(chunks,total);}finally{body.destroy?.();}
 })
 };return cached;
}
