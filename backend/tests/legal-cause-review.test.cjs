'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {controller,card,sourceLink}=require('../trial/legal-cause-review.js');
test('queue reads and an explicit confirmation posts the expected body',async()=>{
  const calls=[];const c=controller({async request(method,path,options){calls.push({method,path,options});
    return method==='GET'?{total:1,matches:[{id:'a',status:'pending'}]}:{diary_created:true};}});
  await c.load();await c.decide('a','confirm');
  assert.deepEqual(calls[1],{method:'POST',path:'/legal/cause-list/confirm/a',options:{body:{decision:'confirm'}}});
  assert.equal(c.get().total,0);assert.match(c.get().message,/Diary entry created/);
});
test('failed decision prevents retry until refreshed',async()=>{
  const c=controller({async request(method){if(method==='GET')return {total:1,matches:[{id:'a',status:'pending'}]};throw Object.assign(Error(),{status:409});}});
  await c.load();await c.decide('a','reject');assert.equal(c.get().status,'error');
  await assert.rejects(c.decide('a','confirm'));await c.load();assert.equal(c.get().status,'ready');
});
test('renders escaped source data and restricts links',()=>{
  assert.equal(sourceLink('javascript:alert(1)'),null);assert.equal(sourceLink('https://supremecourt.gov.bd.evil.test'),null);
  assert.ok(sourceLink('https://www.supremecourt.gov.bd/list'));
  assert.match(card({id:'"><img>',case_type:'<script>'}),/&lt;script&gt;/);
  assert.doesNotMatch(card({id:'"><img>'}),/<img>/);
});
