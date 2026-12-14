'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const doc=fs.readFileSync(path.join(__dirname,'../../docs/legal/HANDOVER_TASK10.md'),'utf8');
test('handover accounts for every numbered phase and the known route mismatch',()=>{for(let phase=55;phase<=72;phase++)assert.match(doc,new RegExp(`\\| ${phase} \\|`));assert.match(doc,/48, not requested 64/);});
test('handover records full regression result and protected-code TODOs',()=>{assert.match(doc,/tests 192 · pass 190 · fail 0 · todo 2/);assert.match(doc,/Bengali combining-mark conflict normalization/);assert.match(doc,/payment notification rendering must require `legal:fees`/i);});
