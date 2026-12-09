const test=require('node:test'),assert=require('node:assert/strict');
const {enforceMfa}=require('../dist/mfa');
const id='test-subject',issuer='https://example.invalid/auth/v1',user={id,factors:[{status:'verified'}]};
const token=(claims={})=>'Bearer e30.'+Buffer.from(JSON.stringify({sub:id,iss:issuer,aal:'aal2',exp:Math.floor(Date.now()/1000)+60,...claims})).toString('base64url')+'.test';
test('MFA policy rejects insufficient, stale, mismatched or malformed verified sessions',()=>{
 assert.doesNotThrow(()=>enforceMfa('Bearer opaque',{id},issuer,'enrolled'));
 assert.throws(()=>enforceMfa('Bearer opaque',{id},issuer,'required'));
 assert.doesNotThrow(()=>enforceMfa(token(),user,issuer,'enrolled'));
 for(const c of [{aal:'aal1'},{sub:'another'},{iss:'wrong'},{exp:0}])assert.throws(()=>enforceMfa(token(c),user,issuer,'enrolled'));
 assert.throws(()=>enforceMfa('Bearer malformed',user,issuer,'enrolled'));
});
