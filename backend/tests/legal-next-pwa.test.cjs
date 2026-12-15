'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const root=path.join(__dirname,'../trial');const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const {register}=require('../trial/legal-next-pwa.js');
test('preview links accessibility and its own PWA assets',()=>{
  const html=read('legal-next.html');assert.match(html,/href="legal-a11y\.css"/);assert.match(html,/href="legal-next\.webmanifest"/);assert.match(html,/src="legal-next-pwa\.js"/);assert.doesNotMatch(html,/register\('pwa\/service-worker\.js'\)/);
  const manifest=JSON.parse(read('legal-next.webmanifest'));assert.equal(manifest.start_url,'./legal-next.html');
});
test('all inline preview scripts parse',()=>{
  const scripts=[...read('legal-next.html').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length);for(const [,source] of scripts)if(source.trim())assert.doesNotThrow(()=>new vm.Script(source));
});
test('registration requires a secure context and handles failures',async()=>{
  assert.equal((await register({isSecureContext:false,navigator:{serviceWorker:{}}})).status,'unavailable');
  assert.equal((await register({isSecureContext:true,navigator:{serviceWorker:{register:async()=>{throw Error('offline');}}}})).status,'failed');
  let call;const registration={addEventListener(){}};
  assert.equal((await register({isSecureContext:true,navigator:{serviceWorker:{register:async(...args)=>{call=args;return registration;}}}})).status,'registered');
  assert.deepEqual(call,['./legal-next-sw.js',{scope:'./'}]);
});
test('worker ignores API requests and writes',()=>{
  const handlers={};const self={location:{href:'https://example.test/legal-next-sw.js'},addEventListener:(type,fn)=>handlers[type]=fn};
  vm.runInNewContext(read('legal-next-sw.js'),{self,URL,Set});
  for(const request of [{method:'GET',url:'https://example.test/v1/legal/board'},{method:'POST',url:'https://example.test/legal-next.html'}]){
    let handled=false;handlers.fetch({request,respondWith(){handled=true;}});assert.equal(handled,false);
  }
});
