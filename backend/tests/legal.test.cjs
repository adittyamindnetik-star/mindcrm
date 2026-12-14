const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const legal=fs.readFileSync('src/legal.ts','utf8');
const main=fs.readFileSync('src/main.ts','utf8');
const migration=fs.readFileSync('db/032_legal.sql','utf8');

test('normalizeName strips punctuation, case and extra spaces',()=>{
  const match=legal.match(/export function normalizeName\(value:string\)\{[\s\S]*?\n\}/);
  assert.ok(match,'normalizeName exists in src/legal.ts');
  const fn=vm.runInNewContext(match[0].replace('export function','function').replace('value:string','value')+';normalizeName');
  assert.equal(fn('  Md.  Rahman & Sons, Ltd. '),'md rahman sons ltd');
  assert.equal(fn('ABC---DEF'),'abc def');
  assert.equal(fn(''),'');
});
test('migration creates legal tables with RLS and runtime grants',()=>{
  for(const table of ['legal_client_profiles','legal_matters','legal_cases','legal_diary_entries',
    'legal_orders','legal_paper_files','legal_documents','legal_client_portal_links'])
    assert.match(migration,new RegExp('CREATE TABLE mindcrm\\.'+table));
  assert.match(migration,/FORCE ROW LEVEL SECURITY/);
  assert.match(migration,/GRANT SELECT,INSERT,UPDATE ON mindcrm\.%I TO mindcrm_runtime/);
  assert.match(migration,/REFERENCES mindcrm\.parties\(tenant_id,id\)/);
});
test('portal tokens are hashed at rest and raw token returned once',()=>{
  assert.match(migration,/token_hash text NOT NULL CHECK\(token_hash ~ '\^\[0-9a-f\]\{64\}\$'\)/);
  assert.match(legal,/createHash\('sha256'\)\.update\(token\)/);
  assert.doesNotMatch(legal,/INSERT INTO mindcrm\.legal_client_portal_links[\s\S]{0,200}\btoken\b(?!Hash)/);
  assert.match(migration,/SECURITY DEFINER/);
});
test('fee figures are permission-gated',()=>{
  assert.match(legal,/allow\(c,'legal:fees'\)/);
  assert.match(legal,/function stripFees/);
  assert.match(legal,/guardFeeInput/);
});
test('legal routes are registered under /v1/legal',()=>{
  for(const route of ['legal/today','legal/needs-date','legal/conflicts','legal/fees','legal/pull-list',
    'legal/clients','legal/matters/:id/file','legal/cases/:id/dispose',
    'legal/clients/:id/portal-links','legal/portal-links/:id/revoke','legal/portal/:token',
    'legal/:resource','legal/:resource/:id'])
    assert.ok(main.includes("'"+route+"'"),'missing route '+route);
});
test('conflict check covers clients, opposite parties and case parties',()=>{
  assert.match(legal,/opposite_party/);
  assert.match(legal,/legal_client_profiles/);
  assert.match(legal,/party_a_norm/);
  assert.match(legal,/highest_risk/);
});
