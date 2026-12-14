'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const migration = fs.readFileSync('db/039_legal_query_indexes.sql', 'utf8');
const script = fs.readFileSync('../deploy/k6/legal-read-load.js', 'utf8');
const docs = fs.readFileSync('../docs/legal/PERFORMANCE.md', 'utf8');

test('037 is explicitly draft, non-transactional, concurrent and idempotent', () => {
  assert.match(migration, /DRAFT ONLY/);
  assert.doesNotMatch(migration, /^BEGIN\s*;/m);
  assert.equal((migration.match(/CREATE INDEX CONCURRENTLY IF NOT EXISTS/g) || []).length, 3);
  assert.match(migration, /legal_diary_entries\(tenant_id,matter_id,entry_date\)/);
  assert.match(migration, /legal_matters\(tenant_id,responsible_id,status,created_at DESC\)/);
  assert.match(migration, /legal_paper_files\(tenant_id,party_id,status,place\)/);
});

test('k6 script is guarded and limits traffic to three read-only legal routes', () => {
  assert.match(script, /LOAD_TEST_APPROVED/);
  assert.match(script, /legal\/board/);
  assert.match(script, /legal\/diary/);
  assert.match(script, /legal\/reports/);
  assert.doesNotMatch(script, /legal\/notifications['"`].*POST/);
});

test('performance document records pagination gaps and unverified targets', () => {
  assert.match(docs, /unverified/i);
  assert.match(docs, /Case timeline/);
  assert.match(docs, /reports/);
  assert.match(docs, /039_legal_query_indexes/);
});
