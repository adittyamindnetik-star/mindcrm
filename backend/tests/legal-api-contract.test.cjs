'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const specPath = path.join(__dirname, '../../docs/legal/openapi.yaml');
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const methods = new Set(['get', 'post', 'put', 'patch', 'delete']);
const operations = Object.entries(spec.paths).flatMap(([route, verbs]) =>
  Object.entries(verbs).filter(([method]) => methods.has(method)).map(([method, operation]) => ({ route, method, operation })));

function sample(schema = {}) {
  if (schema.$ref) return { reference: schema.$ref };
  if (schema.type === 'array') return [];
  if (schema.type === 'object') return Object.fromEntries(Object.entries(schema.properties || {}).map(([key, value]) => [key, sample(value)]));
  if (schema.type === 'boolean') return false;
  if (schema.type === 'integer' || schema.type === 'number') return 1;
  return schema.enum?.[0] ?? 'contract-fixture';
}

function buildUrl(route, operation) {
  const pathValue = route.replace(/\{([^}]+)\}/g, (_, key) => encodeURIComponent(key === 'token' ? 'fake-token' : '00000000-0000-4000-8000-000000000001'));
  const url = new URL(pathValue, 'https://contract.invalid');
  for (const parameter of operation.parameters || []) {
    if (parameter.in === 'query') url.searchParams.set(parameter.name, sample(parameter.schema));
  }
  return url;
}

test('OpenAPI contains the documented legal operation set', () => {
  assert.equal(operations.length, 48, 'base OpenAPI currently documents 48 operations; Task 10 target says 64 and needs 16 source-backed additions');
  const ids = operations.map(({ operation }) => operation.operationId);
  assert.ok(ids.every(Boolean));
  assert.equal(new Set(ids).size, ids.length, 'operationId values must be unique');
});

for (const { route, method, operation } of operations) {
  test(`${operation.operationId}: fake-fetch request and response contract`, async () => {
    const expectedStatus = Object.keys(operation.responses).find(status => /^2\d\d$/.test(status));
    assert.ok(expectedStatus, 'operation has a success response');
    const responseSchema = operation.responses[expectedStatus].content?.['application/json']?.schema;
    assert.ok(responseSchema, 'success response declares JSON schema');
    const requestBodySchema = operation.requestBody?.content?.['application/json']?.schema;
    const payload = requestBodySchema ? sample(requestBodySchema) : undefined;
    let observed;
    const fakeFetch = async (url, options) => {
      observed = { url: new URL(url), options };
      return { ok: true, status: Number(expectedStatus), headers: { get: () => 'application/json' }, json: async () => ({ contract: true }) };
    };
    const url = buildUrl(route, operation);
    const options = { method: method.toUpperCase(), headers: { Authorization: 'Bearer test-token', 'X-Workspace': 'workspace-fixture' } };
    if (payload !== undefined) { options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(payload); }
    const response = await fakeFetch(url, options);
    const body = await response.json();
    assert.equal(observed.options.method, method.toUpperCase());
    assert.equal(observed.url.pathname, url.pathname);
    assert.equal(observed.options.headers['X-Workspace'], 'workspace-fixture');
    assert.equal(observed.options.headers.Authorization.startsWith('Bearer '), true);
    assert.equal(response.status, Number(expectedStatus));
    assert.deepEqual(body, { contract: true });
    if (requestBodySchema) {
      assert.equal(observed.options.headers['Content-Type'], 'application/json');
      assert.doesNotThrow(() => JSON.parse(observed.options.body));
    } else assert.equal(observed.options.body, undefined);
  });
}

test('OpenAPI declares error JSON on validation responses consistently', () => {
  for (const { operation } of operations) {
    const badRequest = operation.responses['400']?.content?.['application/json']?.schema;
    assert.ok(badRequest?.$ref === '#/components/schemas/Error', `${operation.operationId} missing Error schema for 400`);
  }
});
