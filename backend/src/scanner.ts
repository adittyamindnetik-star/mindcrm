import {createConnection} from 'node:net';
import {BadRequestException,ServiceUnavailableException} from '@nestjs/common';
export type AttachmentMode='disabled'|'trusted_test'|'scan';
export function attachmentMode():AttachmentMode{
 const mode=process.env.MINDCRM_ATTACHMENT_MODE||'disabled';
 if(!['disabled','trusted_test','scan'].includes(mode))throw new Error('Invalid attachment mode');
 return mode as AttachmentMode;
}
// ClamAV INSTREAM over a trusted local Unix socket. No filenames, shell,
// remote URL or caller-selected socket. Protocol replies are bounded.
export function scanBytes(bytes:Buffer,socketPath:string):Promise<'clean'|'infected'>{
 return new Promise((resolve,reject)=>{
  if(!socketPath.startsWith('/')||socketPath.length>200||bytes.length>524288){reject(new Error('Invalid scanner input'));return;}
  const socket=createConnection({path:socketPath});let response=Buffer.alloc(0),finished=false;
  const done=(err?:Error,result?:'clean'|'infected')=>{if(finished)return;finished=true;clearTimeout(timer);socket.destroy();if(err)reject(err);else resolve(result!);};
  const timer=setTimeout(()=>done(new Error('Scanner timeout')),8000);
  socket.on('connect',()=>{const n=Buffer.alloc(4);n.writeUInt32BE(bytes.length);socket.write(Buffer.concat([Buffer.from('zINSTREAM\0'),n,bytes,Buffer.alloc(4)]));});
  socket.on('data',chunk=>{response=Buffer.concat([response,chunk]);if(response.length>1024){done(new Error('Invalid scanner response'));return;}if(!response.includes(0))return;const text=response.toString('utf8').split('\0')[0];if(text==='stream: OK')done(undefined,'clean');else if(/^stream: .+ FOUND$/.test(text))done(undefined,'infected');else done(new Error('Scanner returned an error'));});
  socket.on('error',()=>done(new Error('Scanner unavailable')));socket.on('end',()=>done(new Error('Incomplete scanner response')));socket.on('close',()=>done(new Error('Scanner connection closed')));
 });
}
export async function verifyAttachment(bytes:Buffer){
 const mode=attachmentMode();
 if(mode==='disabled')throw new ServiceUnavailableException('Attachments disabled until an authorized mode is configured');
 if(mode==='trusted_test')return 'trusted_test';
 const path=process.env.CLAMAV_SOCKET;if(!path)throw new ServiceUnavailableException('Scanner not configured');
 let result;try{result=await scanBytes(bytes,path);}catch{throw new ServiceUnavailableException('File scanning unavailable; file not accepted');}
 if(result==='infected')throw new BadRequestException('File rejected by malware scanner');
 return 'clean';
}
