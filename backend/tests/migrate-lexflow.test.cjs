'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, mapHeaders, safeDate, previewMigration, normalizeIdentity } = require('../scripts/migrate-lexflow.cjs');

test('parses quoted commas, embedded newlines and escaped quotes', () => {
  const rows = parseCsv('Client,Notes\n"A, B","first line\nsecond ""quoted"" line"\n');
  assert.equal(rows[0].raw.Client, 'A, B');
  assert.equal(rows[0].raw.Notes, 'first line\nsecond "quoted" line');
});

test('maps Bangla headers and normalizes Bangla numerals in case identifiers', () => {
  const rows = parseCsv('মক্কেলের নাম,আদালত,মামলার ধরন,মামলা নম্বর,সাল,বাদী\nরহিম,জেলা আদালত,দেওয়ানি,১২৩,২০২৪,করিম');
  const map = mapHeaders(Object.keys(rows[0].raw), 'cases');
  assert.equal(rows[0].raw[map.case_no], '১২৩');
  const preview = previewMigration({ entity: 'cases', rows });
  assert.equal(preview.records[0].record.case_no, '123');
  assert.equal(preview.records[0].status, 'ready_for_review');
});

test('detects duplicate client identity across English and Bangla name normalization', () => {
  assert.equal(normalizeIdentity('  RAHIM—Uddin '), normalizeIdentity('rahim uddin'));
  const rows = parseCsv('Client Name,Phone\nRahim Uddin,০১৭০০০০০০০০');
  const preview = previewMigration({ entity: 'clients', rows, existing: { clients: [{ client_name: 'Rahim Uddin', phone: '01700000000' }] } });
  assert.equal(preview.records[0].status, 'duplicate_review');
});

test('rejects invalid date and reports missing required fields without writes', () => {
  assert.equal(safeDate('31/02/2026'), null);
  const rows = parseCsv('Case No,Date\nA-1,2026-02-30');
  const preview = previewMigration({ entity: 'diary', rows });
  assert.equal(preview.writes_performed, 0);
  assert.ok(preview.missing_required_headers.includes('purpose') === false);
  assert.equal(preview.records[0].status, 'rejected');
  assert.ok(preview.records[0].errors.some(error => error.code === 'invalid_date'));
});

test('refuses unsupported vendor schema assumptions', () => {
  assert.throws(() => previewMigration({ entity: 'lexflow_export', rows: [] }), /Unsupported entity/);
});
