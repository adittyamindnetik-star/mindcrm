'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sql = fs.readFileSync('db/036_edition.sql', 'utf8');
const docs = fs.readFileSync('../docs/legal/EDITION_SYSTEM.md', 'utf8');

test('036 is draft-only, additive, and safe to rerun', () => {
  assert.match(sql, /DRAFT ONLY/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS mindcrm\.workspace_editions/);
  assert.match(sql, /ADD COLUMN IF NOT EXISTS edition_source/);
  assert.match(sql, /ON CONFLICT \(tenant_id\) DO UPDATE/);
  assert.match(sql, /edition_source='migration_backfill'/);
  assert.match(sql, /DROP POLICY IF EXISTS tenant_scope/);
});

test('backfill distinguishes tenants with legal records from trading tenants', () => {
  assert.match(sql, /SELECT t\.id, CASE WHEN l\.tenant_id IS NULL THEN 'both' ELSE 'chamber' END/);
  for (const table of ['legal_client_profiles', 'legal_matters', 'legal_cases', 'legal_diary_entries', 'legal_documents', 'legal_notifications', 'legal_case_documents']) {
    assert.match(sql, new RegExp(`SELECT tenant_id FROM mindcrm\\.${table}`));
  }
});

test('manual edition choices are preserved and current_tenant RLS remains enforced', () => {
  assert.match(sql, /WHERE mindcrm\.workspace_editions\.edition_source='migration_backfill'/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /FORCE ROW LEVEL SECURITY/);
  assert.match(sql, /tenant_id=mindcrm\.current_tenant\(\)/);
  assert.match(sql, /REVOKE ALL ON mindcrm\.workspace_editions FROM PUBLIC/);
  assert.match(sql, /GRANT SELECT,INSERT,UPDATE ON mindcrm\.workspace_editions TO mindcrm_runtime/);
  assert.doesNotMatch(sql, /GRANT .*DELETE/);
  assert.doesNotMatch(sql, /role_permissions/);
});

test('review notes explain staging checks, rollback, and unapplied status', () => {
  assert.match(docs, /is not applied/i);
  assert.match(docs, /rollback/i);
  assert.match(docs, /workspace_editions/);
});
