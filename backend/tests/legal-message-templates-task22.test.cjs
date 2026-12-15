const test=require('node:test'),assert=require('node:assert/strict');
const pack=require('../trial/legal-message-templates-task22.json');
const vars={client:'Fictional Client',date:'2027-01-10',court:'Test Court',chamber:'Test Chamber',amount:'100.00',documents:'requested copies'};
test('all channels and languages have valid placeholders',()=>{
 assert.equal(pack.status,'draft');assert.equal(new Set(pack.templates.map(t=>t.kind)).size,4);
 for(const t of pack.templates)for(const channel of ['subject','sms','email'])for(const lang of ['en','bn']){
   const value=t[channel][lang];assert.ok(value.length>0);
   const rendered=value.replace(/\{\{([a-z]+)\}\}/g,(_,k)=>{assert.ok(k in vars,k);return vars[k];});
   assert.ok(!rendered.includes('{{'));
 }
});
test('SMS drafts omit client names and document details',()=>{
 for(const t of pack.templates)for(const lang of ['en','bn']){
   assert.ok(!t.sms[lang].includes('{{client}}'));assert.ok(!t.sms[lang].includes('{{documents}}'));
 }
});
