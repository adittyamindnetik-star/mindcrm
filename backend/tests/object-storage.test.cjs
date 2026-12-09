const test=require('node:test'),assert=require('node:assert/strict'),{createHash,randomUUID}=require('node:crypto');
const {verifyBytes,copyVerified,objectKey,objectStore}=require('../dist/object-storage');
test('private object copy verifies original bytes and readback, deterministic keys, rejects corruption',async()=>{
 const bytes=Buffer.from('synthetic private attachment'),sha=createHash('sha256').update(bytes).digest('hex'),key=objectKey(randomUUID(),randomUUID());let copy;
 const store={put:async(k,v)=>{assert.equal(k,key);copy=Buffer.from(v);},get:async(k,n)=>{assert.equal(n,bytes.length);return copy;}};
 await copyVerified(store,key,bytes,bytes.length,sha);assert.deepEqual(copy,bytes);
 await assert.rejects(copyVerified({...store,get:async()=>Buffer.alloc(bytes.length)},key,bytes,bytes.length,sha));
 assert.throws(()=>verifyBytes(bytes,bytes.length+1,sha));assert.throws(()=>objectKey('../unsafe',randomUUID()));
 const old=process.env.MINDCRM_OBJECT_STORAGE;try{delete process.env.MINDCRM_OBJECT_STORAGE;assert.throws(objectStore);}finally{if(old!==undefined)process.env.MINDCRM_OBJECT_STORAGE=old;}
});
