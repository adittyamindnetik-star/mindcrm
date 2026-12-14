'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {parseCsv,normalize,triage}=require('../scripts/triage-feedback.cjs');

test('CSV parser handles quoted commas, newlines, and escaped quotes',()=>{const rows=parseCsv('issue,impact\n"button, slow","4"\n"says ""error""\non save",2\n');assert.equal(rows[0].issue,'button, slow');assert.equal(rows[1].issue,'says "error"\non save');});
test('triage score follows published rubric and produces draft roadmap buckets',()=>{const result=triage([{id:'a',issue:'BN follow-up',language:'bn',impact:5,frequency:5,urgency:4,confidence:5,effort:4},{id:'b',issue:'minor',impact:1,frequency:1,urgency:1,confidence:1}]);assert.equal(result.items[0].score,4.75);assert.deepEqual(result.roadmap_draft.now,['a']);assert.deepEqual(result.roadmap_draft.review,['b']);assert.match(result.warning,/Draft/);});
test('missing input text and out-of-range rubric values are rejected',()=>{assert.throws(()=>normalize([{issue:'',impact:3}]),/missing issue/);assert.throws(()=>normalize([{issue:'x',impact:6}]),/impact must/);});
test('repeated IDs have deterministic tie-breaking without deleting feedback',()=>{const result=triage([{id:'same',issue:'first'},{id:'same',issue:'second'}]);assert.equal(result.items.length,2);assert.equal(result.items[0].issue,'first');});
