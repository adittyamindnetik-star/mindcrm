const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dictionary = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/i18n-bn.json'), 'utf8'));

test('Bangla UI dictionary has bilingual strings and preserves interpolation tokens', () => {
  assert.ok(Object.keys(dictionary.strings).length >= 150);
  for (const [key, value] of Object.entries(dictionary.strings)) {
    assert.ok(value.en.trim(), `${key} English source`);
    assert.ok(value.bn.trim(), `${key} Bangla translation`);
    assert.deepEqual([...value.en.matchAll(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g)].map(m => m[0]).sort(),
      [...value.bn.matchAll(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g)].map(m => m[0]).sort(), `${key} placeholders`);
  }
});

test('dictionary covers the required legal edition modules and does not claim RTL', () => {
  const keys = Object.keys(dictionary.strings);
  for (const prefix of ['nav.', 'dashboard.', 'diary.', 'checklist.', 'notifications.', 'reports.', 'courtLists.', 'chamber.']) {
    assert.ok(keys.some(key => key.startsWith(prefix)), `missing ${prefix}`);
  }
  assert.equal(dictionary.locale, 'bn-BD');
  assert.equal(dictionary.text_direction, 'ltr');
  assert.ok(dictionary.glossary.some(item => item.review));
  assert.match(dictionary.formatting.dates, /Asia\/Dhaka/);
});
