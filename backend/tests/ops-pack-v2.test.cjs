'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const dir=path.join(__dirname,'../../docs/legal/ops');
test('four incident runbooks are actionable and present',()=>{for(const f of ['DB_DOWN.md','CAUSE_LIST_FAILURE.md','NOTIFICATION_FAILURE.md','COLD_START.md']){const s=fs.readFileSync(path.join(dir,f),'utf8');assert.match(s,/Incident runbook/);assert.match(s,/Record|Check|Pause|Note/);}});
test('status templates include English/Bangla and privacy-safe placeholders',()=>{const s=fs.readFileSync(path.join(dir,'STATUS_TEMPLATES.md'),'utf8');assert.match(s,/Initial notice — English/);assert.match(s,/Initial notice — বাংলা/);assert.match(s,/Resolved — English/);assert.match(s,/সমাধান — বাংলা/);assert.match(s,/Do not include client names/);});
test('runbooks warn against duplicate reminders and unverified cause-list absence',()=>{assert.match(fs.readFileSync(path.join(dir,'NOTIFICATION_FAILURE.md'),'utf8'),/duplicate/);assert.match(fs.readFileSync(path.join(dir,'CAUSE_LIST_FAILURE.md'),'utf8'),/no cases found/);});
