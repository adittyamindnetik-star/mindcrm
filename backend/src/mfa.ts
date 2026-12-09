import {ForbiddenException} from '@nestjs/common';
export function mfaPolicy(){const p=process.env.MINDCRM_MFA_POLICY||'enrolled';if(p!=='enrolled'&&p!=='required')throw Error('Invalid MFA policy');return p;}
/** Called ONLY after the configured identity provider has authenticated the
 * exact bearer token via /user. Decoding is not a substitute for verification. */
export function enforceMfa(bearer:string,user:{id:string;factors?:{status?:string}[]},issuer:string,policy:'enrolled'|'required'){
 const enrolled=Array.isArray(user.factors)&&user.factors.some(f=>f.status==='verified');
 if(policy!=='required'&&!enrolled)return;
 let claims:any;try{const parts=bearer.slice(7).split('.');if(parts.length!==3)throw Error();claims=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));}catch{throw new ForbiddenException('Verified second factor required');}
 if(claims.aal!=='aal2'||claims.sub!==user.id||claims.iss!==issuer||!Number.isFinite(claims.exp)||claims.exp<=Math.floor(Date.now()/1000))throw new ForbiddenException('Verified second factor required');
}
