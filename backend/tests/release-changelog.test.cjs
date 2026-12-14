'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { categorize, cleanSubject, generateChangelog, parseArgs } = require('../scripts/release-changelog.cjs');

test('categorizes conventional commit subjects and preserves unclassified work', () => {
  assert.equal(categorize('feat(legal): add diary'), 'Features');
  assert.equal(categorize('fix: close conflict leak'), 'Fixes');
  assert.equal(categorize('security(api): tighten token access'), 'Security');
  assert.equal(categorize('docs: update manual'), 'Documentation');
  assert.equal(categorize('Merge pull request #4'), 'Other');
});

test('generates deterministic grouped markdown with abbreviated hashes', () => {
  const output = generateChangelog({ from: 'v0.10.0', to: 'abc1234', gitLog: () => 'aa11bb22cc33\tfeat(legal): add diary\ndd44ee55ff66\tfix(api): reject stale version\n123456789abc\tundocumented change' });
  assert.match(output, /## Changes: v0\.10\.0\.\.abc1234/);
  assert.match(output, /### Features[\s\S]*add diary/);
  assert.match(output, /### Fixes[\s\S]*reject stale version/);
  assert.match(output, /### Other[\s\S]*undocumented change/);
  assert.match(output, /`aa11bb22cc33`/);
});

test('requires explicit from ref and reports empty ranges', () => {
  assert.throws(() => generateChangelog({ to: 'HEAD', gitLog: () => '' }), /--from is required/);
  assert.match(generateChangelog({ from: 'v1.0.0', gitLog: () => '' }), /No non-merge commits/);
});

test('escapes angle brackets and parses dry-run flags', () => {
  assert.equal(cleanSubject('feat: render <case>'), 'feat: render &lt;case&gt;');
  assert.deepEqual(parseArgs(['--from', 'v1.0.0', '--dry-run']), { from: 'v1.0.0', dryRun: true });
});
