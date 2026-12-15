'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateOptions, runSmoke } = require('../scripts/hosted-legal-smoke.cjs');
const base = { BASE_URL: 'https://example.invalid' };
test('reject unsafe targets and incomplete credentials', () => {
  for (const url of ['http://example.invalid','https://u:p@example.invalid','https://example.invalid/path','https://example.invalid/?x=1'])
    assert.throws(() => validateOptions({ BASE_URL: url }));
  assert.throws(() => validateOptions({ ...base, SMOKE_API_TOKEN: 'abc' }));
  assert.equal(validateOptions({ BASE_URL: 'http://localhost:3000' }).origin, 'http://localhost:3000');
});
test('read-only checks and optional auth with fake fetch', async () => {
  const calls = [];
  const fake = async (url, opts) => {
    calls.push({ url, opts });
    const path = new URL(url).pathname;
    if (path.endsWith('/board') && !opts.headers.Authorization) return { status: 401 };
    const data = path.endsWith('/health') ? { status: 'ok' } :
      path.endsWith('/config') ? { supabaseUrl: 'https://example.invalid', anonKey: 'test' } :
      path.endsWith('/today') ? { date: '2026-12-15' } :
      path.endsWith('/diary') ? { entries: [] } : [];
    return { status: 200, json: async () => data };
  };
  const results = await runSmoke({ ...base, SMOKE_API_TOKEN: 'fake.token',
    SMOKE_WORKSPACE_ID: '00000000-0000-0000-0000-000000000001' }, fake);
  assert.ok(results.every(r => r.pass === true));
  assert.ok(calls.every(c => c.opts.method === 'GET' && c.opts.redirect === 'error'));
  assert.ok(calls.slice(0, 3).every(c => !c.opts.headers.Authorization));
});
test('bad response fails without exposing response data', async () => {
  const results = await runSmoke(base, async () => { throw Error('secret'); });
  assert.ok(results.filter(r => !r.skipped).every(r => r.pass === false));
  assert.ok(!JSON.stringify(results).includes('secret'));
  assert.ok(results.some(r => r.skipped));
});
