const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const importer = require('../scripts/import-register.cjs');

const samplePath = name => path.join(__dirname, '../scripts/samples', name);

test('CSV parser handles BOM, quotes, commas and multiline fields; rejects malformed input', () => {
  const rows = importer.parseCsv('\ufeffName,Address,Note\r\n"Client, One","House 1, Dhaka","Line one\nLine two"\r\n');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].raw.Name, 'Client, One');
  assert.equal(rows[0].raw.Note, 'Line one\nLine two');
  assert.throws(() => importer.parseCsv('Name,Email\n"unfinished,x\n'), /inside a quoted field/);
  assert.throws(() => importer.parseCsv('Name,Email\n"a"x,b\n'), /after closing quote/);
  assert.throws(() => importer.parseCsv('A,B\n1\n'), /expected 2/);
});

test('English sample client register maps and produces a preview without contact fabrication', () => {
  const rows = importer.parseCsv(fs.readFileSync(samplePath('register-clients-en.csv'), 'utf8'));
  const preview = importer.previewImport({ entity: 'clients', rows });
  assert.deepEqual(preview.counts, { ready_for_review: 2, duplicate_review: 0, rejected: 0 });
  assert.equal(preview.rows[1].values.phone, '');
  assert.equal(preview.rows[1].values.email, '');
  assert.equal(preview.side_effects, 'none — preview output only; no database writes or client creation');
});

test('Bangla headings, Bengali digits, court system and date values normalize for review', () => {
  const rows = importer.parseCsv(fs.readFileSync(samplePath('register-cases-bn.csv'), 'utf8'));
  const preview = importer.previewImport({ entity: 'cases', rows });
  assert.deepEqual(preview.counts, { ready_for_review: 1, duplicate_review: 0, rejected: 0 });
  assert.equal(preview.rows[0].values.case_no, '101');
  assert.equal(preview.rows[0].values.case_year, '2026');
  assert.equal(preview.rows[0].values.court_system, 'high_court');
  assert.equal(preview.rows[0].values.next_date, '2026-12-20');
  assert.ok(preview.rows[0].warnings.some(w => w.code === 'client_resolution_required'));
});

test('invalid court, ambiguous date and missing required heading are blocking errors', () => {
  const rows = importer.parseCsv('Client Name,Case No,Case Year,Court System,Case Type,Next Date\nA,4,2026,unknown,Writ,12-10-2026\n');
  const preview = importer.previewImport({ entity: 'cases', rows });
  assert.equal(preview.counts.rejected, 1);
  const codes = preview.rows[0].errors.map(e => e.code);
  assert.ok(codes.includes('unknown_court_system'));
  assert.ok(codes.includes('invalid_date'));
  assert.ok(codes.includes('required_header_missing'));
});

test('case duplicate key is stable across court case and Bengali number digits', () => {
  const rows = importer.parseCsv(fs.readFileSync(samplePath('register-cases-en.csv'), 'utf8'));
  const first = importer.previewImport({ entity: 'cases', rows: [rows[0]] });
  const existing = { cases: [{ ...first.rows[0].values, case_no: '১০১', case_year: '২০২৬' }] };
  const duplicate = importer.previewImport({ entity: 'cases', rows: [rows[0]], existing });
  assert.equal(duplicate.counts.duplicate_review, 1);
  assert.equal(duplicate.rows[0].status, 'duplicate_review');
});

test('normalized client name/phone/email are potential duplicates; same-name rows need review', () => {
  const rows = importer.parseCsv('মক্কেলের নাম,মোবাইল,ইমেইল\nরহিম,০১৭০০০০০০০০,\nরহিম,01700000000,\n');
  const preview = importer.previewImport({ entity: 'clients', rows });
  assert.equal(preview.counts.ready_for_review, 1);
  assert.equal(preview.counts.duplicate_review, 1);
  assert.deepEqual(preview.rows[1].duplicate_keys.sort(), ['name:রহিম', 'phone:01700000000']);
});

test('formula-like cells are warned and remain inert plain values', () => {
  const rows = importer.parseCsv('Client Name,Email\n"=HYPERLINK(""https://bad.invalid"",""x"")",x@training.invalid\n');
  const preview = importer.previewImport({ entity: 'clients', rows });
  assert.ok(preview.rows[0].warnings.some(w => w.code === 'formula_like_value' && w.field === 'client_name'));
  assert.equal(preview.rows[0].values.client_name, '=HYPERLINK("https://bad.invalid","x")');
});

test('matrix parser supports workbook-shaped rows with same bilingual mapping', () => {
  const rows = importer.rowsFromMatrix([
    ['মক্কেলের নাম', 'মোবাইল'],
    ['প্রশিক্ষণ client', '০১৭০০০০০০০১'],
  ]);
  const preview = importer.previewImport({ entity: 'clients', rows });
  assert.equal(preview.rows[0].values.phone, '01700000001');
  assert.equal(preview.counts.ready_for_review, 1);
});

test('PDF is explicitly unsupported and type cannot become a write operation', () => {
  assert.throws(() => importer.readInputRows('register.pdf'), /PDF is not parsed/);
  assert.throws(() => importer.previewImport({ entity: 'fees', rows: [] }), /type must be clients or cases/);
});
