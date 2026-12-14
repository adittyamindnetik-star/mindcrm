const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('src/edition.ts', 'utf8');
const migration = fs.readFileSync('db/036_edition.sql', 'utf8');
const executable = source.replace(/^export /gm, '') +
  '\nglobalThis.__editionExports={EDITIONS,PERMISSION_BUNDLES,MODULES,normalizeEdition,moduleVisibilityMatrix,permissionBundle,generateNavConfig};';
const context = { Object, Set, Error, Array, String, Map, ObjectFromEntries: Object.fromEntries };
vm.runInNewContext(executable, context);
const api = context.__editionExports;

test('edition identifiers and validation are strict', () => {
  assert.deepEqual(Array.from(api.EDITIONS), ['chamber', 'trading', 'both']);
  assert.equal(api.normalizeEdition(' CHAMBER '), 'chamber');
  assert.throws(() => api.normalizeEdition('enterprise'), /must be chamber, trading, or both/);
  assert.throws(() => api.normalizeEdition(null), /must be a string/);
});

test('visibility matrix separates chamber, trading and shared modules', () => {
  const matrix = api.moduleVisibilityMatrix();
  const find = key => matrix.find(module => module.key === key);
  assert.deepEqual(Array.from(find('cases').visibleIn), ['chamber', 'both']);
  assert.deepEqual(Array.from(find('leads').visibleIn), ['trading', 'both']);
  assert.deepEqual(Array.from(find('clients').visibleIn), ['chamber', 'trading', 'both']);
  assert.ok(find('legal-billing').permissionsByEdition.chamber.includes('legal:fees'));
});

test('permission bundles preserve legacy trading member permissions and keep fees privileged', () => {
  const trading = api.permissionBundle('trading');
  for (const permission of ['leads:read', 'deals:write', 'quotations:write', 'warehouses:read']) {
    assert.ok(trading.member.includes(permission), `missing ${permission}`);
  }
  const chamber = api.permissionBundle('chamber');
  assert.ok(chamber.member.includes('legal:read'));
  assert.ok(chamber.member.includes('legal:write'));
  assert.ok(!chamber.member.includes('legal:fees'));
  assert.ok(chamber.optionalPrivileged.includes('legal:fees'));
});

test('navigation config filters by edition and permission without elevating access', () => {
  const chamber = api.generateNavConfig('chamber', ['legal:read', 'dashboard:read']);
  assert.ok(chamber.some(item => item.key === 'cases'));
  assert.ok(!chamber.some(item => item.key === 'legal-billing'));
  assert.ok(!chamber.some(item => item.key === 'leads'));
  const both = api.generateNavConfig('both', ['legal:read', 'leads:read']);
  assert.ok(both.some(item => item.key === 'cases'));
  assert.ok(both.some(item => item.key === 'leads'));
  assert.ok(!both.some(item => item.key === 'legal-billing'));
});

test('migration draft backfills by tenant edition, scopes by tenant, and grants no new permissions', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS mindcrm\.workspace_editions/);
  assert.match(migration, /CHECK \(edition IN \('chamber','trading','both'\)\)/);
  assert.match(migration, /THEN 'both' ELSE 'chamber' END/);
  assert.match(migration, /ON CONFLICT \(tenant_id\) DO UPDATE/);
  assert.match(migration, /edition_source='migration_backfill'/);
  assert.match(migration, /tenant_id=mindcrm\.current_tenant\(\)/);
  assert.match(migration, /FORCE ROW LEVEL SECURITY/);
  assert.match(migration, /GRANT SELECT,INSERT,UPDATE ON mindcrm\.workspace_editions TO mindcrm_runtime/);
  assert.doesNotMatch(migration, /INSERT INTO mindcrm\.role_permissions/);
  assert.match(migration, /DRAFT ONLY/);
});
