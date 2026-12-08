const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('trial browser script parses',()=>{new vm.Script(fs.readFileSync('trial/trial.js','utf8'));});
test('public demo scripts parse',()=>{for(const f of ['../app.js','../upgrade.js'])new vm.Script(fs.readFileSync(f,'utf8'));});
test('API uses only explicit resource configuration',()=>{const s=fs.readFileSync('src/resources.ts','utf8');assert.match(s,/Object\.hasOwn\(resources,key\)/);});
