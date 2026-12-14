'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const file=path.join(__dirname,'../data/i18n-bn-v2.json');const data=JSON.parse(fs.readFileSync(file,'utf8'));
test('Bangla dictionary v2 contains at least 400 complete EN/BN strings',()=>{assert.ok(Object.keys(data.strings).length>=400);for(const [key,item] of Object.entries(data.strings)){assert.ok(item.en?.trim(),`${key} missing EN`);assert.ok(item.bn?.trim(),`${key} missing BN`);}});
test('all interpolation placeholders match exactly across languages',()=>{for(const [key,item] of Object.entries(data.strings)){const en=[...item.en.matchAll(/\{\{([^{}]+)\}\}/g)].map(x=>x[1]).sort();const bn=[...item.bn.matchAll(/\{\{([^{}]+)\}\}/g)].map(x=>x[1]).sort();assert.deepEqual(bn,en,`${key} placeholder mismatch`);}});
test('glossary and date/number/bidi notes mark review requirements',()=>{assert.ok(data.glossary.length>=20);assert.ok(data.glossary.every(x=>x.en&&x.bn&&x.review));assert.match(data.formatting.numbers,/ASCII/);assert.match(data.formatting.rtl,/left-to-right/);assert.match(data.formatting.review,/review is required/i);});
