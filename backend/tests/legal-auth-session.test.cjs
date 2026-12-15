'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createSessionAdapter}=require('../trial/legal-auth-session.js');
function fixture(){
  let session={access_token:'fake',user:{id:'u1'},expires_at:2000},listener,refreshes=0;
  const auth={getSession:async()=>({data:{session}}),
    refreshSession:async()=>{refreshes++;session={...session,access_token:'fresh',expires_at:3000};return {data:{session}};},
    onAuthStateChange:fn=>{listener=fn;return {data:{subscription:{unsubscribe(){listener=null;}}}};},
    signOut:async()=>{session=null;return {};}};
  return {auth,setSession:s=>session=s,event:(e,s)=>listener?.(e,s),refreshes:()=>refreshes};
}
test('refreshes near expiry and selects only authorized workspaces',async()=>{
  const f=fixture();f.setSession({access_token:'old',user:{id:'u1'},expires_at:1001});
  const a=createSessionAdapter({supabase:{auth:f.auth},now:()=>1000000,authorizeWorkspace:async id=>id==='w1'});
  await a.selectWorkspace('w1');assert.equal(a.getWorkspaceId(),'w1');assert.equal(f.refreshes(),1);
  assert.equal((await a.getSession()).data.session.access_token,'fresh');
  let denied=false;try{await a.selectWorkspace('w2');}catch{denied=true;}
  assert.ok(denied);assert.throws(()=>a.getWorkspaceId());a.dispose();
});
test('signout clears context and invalidates an in-flight request',async()=>{
  const f=fixture(),a=createSessionAdapter({supabase:{auth:f.auth},now:()=>1000000,authorizeWorkspace:async()=>true});
  await a.selectWorkspace('w1');let release;
  const fetch=a.scopedFetch(()=>new Promise(resolve=>release=resolve));
  const p=fetch('/v1/legal/board',{headers:{'X-Workspace':'w1'}});
  await a.signOut();release({ok:true});let rejected=false;try{await p;}catch{rejected=true;}
  assert.ok(rejected);assert.equal(a.snapshot().connected,false);a.dispose();
});
test('a later workspace selection wins over a slow authorization',async()=>{
  const f=fixture();let release;
  const a=createSessionAdapter({supabase:{auth:f.auth},now:()=>1000000,
    authorizeWorkspace:id=>id==='slow'?new Promise(resolve=>release=resolve):Promise.resolve(true)});
  const first=a.selectWorkspace('slow');await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();
  await a.selectWorkspace('fast');release(true);
  let rejected=false;try{await first;}catch{rejected=true;}
  assert.ok(rejected);assert.equal(a.getWorkspaceId(),'fast');a.dispose();
});
test('refresh failure clears the context',async()=>{
  const f=fixture(),a=createSessionAdapter({supabase:{auth:f.auth},now:()=>1000000,authorizeWorkspace:async()=>true});
  await a.selectWorkspace('w1');f.setSession({access_token:'old',user:{id:'u1'},expires_at:999});
  f.auth.refreshSession=async()=>({error:Error('expired')});
  let rejected=false;try{await a.getSession();}catch{rejected=true;}
  assert.ok(rejected);assert.equal(a.snapshot().connected,false);a.dispose();
});