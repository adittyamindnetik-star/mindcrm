'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {probe,config,containsFeeKey}=require('../scripts/check-legal-rbac.cjs');
const env={BASE_URL:'https://example.invalid',RBAC_RESTRICTED_TOKEN:'fake.token',
 RBAC_WORKSPACE_A:'00000000-0000-0000-0000-000000000001',
 RBAC_WORKSPACE_B:'00000000-0000-0000-0000-000000000002',RBAC_FEE_CONTROL_TOKEN:'control.token',RBAC_FEE_CANARY:'SYNTHETIC-FEE-CANARY'};
test('reject unsafe target and same tenant',()=>{
  assert.throws(()=>config({...env,BASE_URL:'http://example.invalid'}));
  assert.throws(()=>config({...env,RBAC_WORKSPACE_B:env.RBAC_WORKSPACE_A}));
});
test('read-only probe detects denial and redaction',async()=>{
  const calls=[];
  const results=await probe(env,async(url,o)=>{
    calls.push(o);
    if(o.headers.Authorization==='Bearer control.token')return {status:200,json:async()=>[{body:env.RBAC_FEE_CANARY}]};
    if(!o.headers.Authorization||o.headers['X-Workspace']===env.RBAC_WORKSPACE_B||url.endsWith('/fees'))return {status:403};
    return {status:200,json:async()=>[]};
  });
  assert.ok(results.every(r=>r.pass));assert.ok(calls.every(o=>o.method==='GET'));
});
test('nested fees and notification canaries fail without leaking data',async()=>{
  assert.equal(containsFeeKey([{nested:{fee_due:12}}]),true);
  const results=await probe(env,async(url,o)=>{
    if(!o.headers.Authorization||o.headers['X-Workspace']===env.RBAC_WORKSPACE_B||url.endsWith('/fees'))return {status:403};
    return {status:200,json:async()=>[{fee_due:12,body:env.RBAC_FEE_CANARY}]};
  });
  assert.equal(results.find(r=>r.check==='restricted board').pass,false);
  assert.equal(results.find(r=>r.check==='notification canary absent').pass,false);
  assert.ok(!JSON.stringify(results).includes(env.RBAC_FEE_CANARY));
});
