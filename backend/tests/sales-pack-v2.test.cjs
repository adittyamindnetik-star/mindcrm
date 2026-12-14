'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const dir=path.join(__dirname,'../../docs/legal/sales');
test('competitor sheet cites public sources and dates its volatile pricing snapshot',()=>{const s=fs.readFileSync(path.join(dir,'COMPETITOR_SHEET.md'),'utf8');assert.match(s,/Checked:\*\* 15 December 2026/);assert.match(s,/lexflowbd\.com\/pricing\.html/);assert.match(s,/Recheck before/);assert.match(s,/No comparative\s+quality/);});
test('objection scripts are bilingual and avoid complete court-coverage claims',()=>{const s=fs.readFileSync(path.join(dir,'OBJECTIONS.md'),'utf8');assert.match(s,/বাংলা উত্তর/);assert.match(s,/No complete-coverage claim/);assert.match(s,/official cause list remains authoritative/);});
test('pilot proposal keeps commercial fields as placeholders and requests counsel review',()=>{const s=fs.readFileSync(path.join(dir,'PILOT_PROPOSAL_TEMPLATE.md'),'utf8');assert.match(s,/{{commercial_terms_to_confirm}}/);assert.match(s,/Counsel should review/);assert.match(s,/বাংলা সারাংশ/);});
