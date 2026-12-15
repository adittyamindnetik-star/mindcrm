'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { extract } = require('../scripts/preview-legal-csp.cjs');
test('preserves script body and order without changing other tags', () => {
  const source = '<script>let a = 1;\n</script><script src="external.js"></script><script>run(a)</script>';
  const out = extract(source);
  assert.deepEqual(out.scripts.map(s => s.body), ['let a = 1;\n','run(a)']);
  assert.equal(out.html, '<script src="legal-inline-01.js"></script><script src="external.js"></script><script src="legal-inline-02.js"></script>');
  assert.ok(source.includes('<script>let a'));
});
test('leaves JSON data blocks and rejects module and special attributes', () => {
  const json = '<script type="application/json">{"x":1}</script>';
  assert.equal(extract(json).html, json);
  assert.throws(() => extract('<script type="module">import "./a.js"</script>'));
  assert.throws(() => extract('<script defer>run()</script>'));
});
test('supports explicit classic JavaScript type', () => {
  assert.equal(extract('<script type="text/javascript">go()</script>').scripts.length, 1);
});
