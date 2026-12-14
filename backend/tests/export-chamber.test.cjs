'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { TABLE_QUERIES, PARTY_QUERIES, TENANT_RE, collectChamberExport, parseArgs } = require('../scripts/export-chamber.cjs');
const tenant = '123e4567-e89b-42d3-a456-426614174000';

function mockClient(failAt = -1) {
  const calls = [];
  return { calls, async query(sql, params) {
    calls.push({ sql, params });
    if (calls.length === failAt) throw new Error('mock failure');
    return { rows: sql === 'COMMIT' || sql === 'ROLLBACK' || sql.startsWith('SELECT set_config') ? [] : [{ row: { marker: 'fictional' } }] };
  }};
}

test('export rejects malformed tenant identifiers before starting a transaction', async () => {
  assert.equal(TENANT_RE.test(tenant), true);
  const client = mockClient();
  await assert.rejects(collectChamberExport(client, { tenantId: 'not-a-uuid' }), /valid tenant UUID/);
  assert.equal(client.calls.length, 0);
});

test('export is read-only, sets tenant context, and excludes fee data by default', async () => {
  const client = mockClient();
  const result = await collectChamberExport(client, { tenantId: tenant, now: () => new Date('2026-01-01T00:00:00Z') });
  assert.equal(client.calls[0].sql, 'BEGIN READ ONLY');
  assert.deepEqual(client.calls[1].params, [tenant]);
  assert.equal(client.calls.at(-1).sql, 'COMMIT');
  assert.equal(result.include_fees, false);
  assert.ok(!('legal_case_billing' in result.records));
  assert.ok(!('linked_payments' in result.records));
  assert.match(TABLE_QUERIES.find(x => x[0] === 'legal_cases')[1](false), /- 'fee_agreed' - 'fee_received'/);
});

test('export never includes portal token hashes and all query binds are tenant-scoped', async () => {
  const client = mockClient();
  const result = await collectChamberExport(client, { tenantId: tenant, includeFees: true });
  assert.match(TABLE_QUERIES.find(x => x[0] === 'legal_client_portal_links')[1], /- 'token_hash'/);
  assert.ok(result.excluded.some(x => x.includes('portal token_hash')));
  for (const call of client.calls.slice(2, -1)) assert.deepEqual(call.params, [tenant]);
  assert.ok(Object.keys(result.records).includes('legal_audit_events'));
});

test('export rolls back on query failure and propagates the error', async () => {
  const client = mockClient(4);
  await assert.rejects(collectChamberExport(client, { tenantId: tenant }), /mock failure/);
  assert.ok(client.calls.some(call => call.sql === 'ROLLBACK'));
});

test('CLI requires explicit owner authorization and fee inclusion is opt-in', () => {
  const args = parseArgs(['--tenant-id', tenant, '--out', 'x.json', '--confirm-owner-authorization']);
  assert.equal(args['include-fees'], undefined);
  assert.equal(args['confirm-owner-authorization'], true);
});
