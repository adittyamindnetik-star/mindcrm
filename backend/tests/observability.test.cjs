'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('src/observability.ts', 'utf8');
const executable = source.replace(/^export /gm, '') + '\nglobalThis.api={ERROR_TAXONOMY,createRequestId,classifyError,createLogger,createMetricsRegistry,alertThresholds};';
const context = { Object, Map, Date, Math, String, Error, Number, JSON, console, crypto: { randomUUID: () => '01234567-89ab-cdef-0123-456789abcdef' } };
vm.runInNewContext(executable, context);
const api = context.api;

test('accepts only safe inbound request ids and generates a fallback id', () => {
  assert.equal(api.createRequestId('req-12345678'), 'req-12345678');
  assert.match(api.createRequestId('x\nmalicious', () => 'req-generated1'), /^req-generated1$/);
  assert.match(api.createRequestId(null), /^req-01234567-89ab-cdef/);
});

test('classifies bounded error codes without exposing message text', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(api.classifyError({ code: 'PROVIDER_TIMEOUT', message: 'client secret' }))), { category: 'provider', code: 'PROVIDER_TIMEOUT' });
  assert.deepEqual(JSON.parse(JSON.stringify(api.classifyError(new Error('private client details')))), { category: 'unknown', code: 'UNCLASSIFIED' });
});

test('structured logger drops unknown and unsafe fields', () => {
  const records = [];
  const logger = api.createLogger({ sink: row => records.push(row), clock: () => '2026-01-01T00:00:00Z' });
  logger.error('notification.failed', { request_id: 'req-12345678', provider: 'smtp', client_name: 'PRIVATE', fee: 400, operation: 'send', note: 'secret' }, { code: 'PROVIDER_REJECTED', message: 'private body' });
  assert.equal(records[0].error_category, 'provider');
  assert.equal(records[0].provider, 'smtp');
  assert.equal('client_name' in records[0], false);
  assert.equal('fee' in records[0], false);
  assert.equal('message' in records[0], false);
  assert.throws(() => logger.info('bad\nevent'), /Invalid observability event/);
});

test('metrics allow only aggregate bounded counters', () => {
  const metrics = api.createMetricsRegistry();
  assert.equal(metrics.increment('cause_list_runs', 2), 2);
  assert.equal(metrics.increment('notifications'), 1);
  assert.deepEqual(JSON.parse(JSON.stringify(metrics.snapshot())), { cause_list_runs: 2, notifications: 1, billing_events: 0 });
  assert.throws(() => metrics.increment('clients'), /Unknown metric/);
  assert.throws(() => metrics.increment('billing_events', 0), /positive safe integer/);
});

test('thresholds are explicitly unverified until pilot calibration', () => {
  assert.equal(api.alertThresholds().length, 3);
  assert.ok(api.alertThresholds().every(row => row.verified === false));
});
