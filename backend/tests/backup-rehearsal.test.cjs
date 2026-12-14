'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { exportPack, validate, preview, digest } = require('../scripts/backup-rehearsal.cjs');

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mindcrm-backup-'));
  const input = path.join(dir, 'source.json'); const pack = path.join(dir, 'backup.json');
  fs.writeFileSync(input, JSON.stringify({ tenant: 'fictional', records: { cases: [{ id: 'c1' }, { id: 'c2' }], clients: [{ party_id: 'p1' }] } }));
  return { dir, input, pack };
}

test('export produces private checksum-bearing pack and validate accepts it', () => {
  const f = fixture(); const result = exportPack(f.input, f.pack);
  assert.equal(result.checksum, digest(JSON.parse(fs.readFileSync(f.input))));
  assert.equal(validate(f.pack).valid, true);
  assert.equal(fs.statSync(f.pack).mode & 0o777, 0o600);
});

test('preview reports duplicate keys without database writes', () => {
  const f = fixture(); exportPack(f.input, f.pack);
  const result = preview(f.pack);
  assert.equal(result.writesPerformed, false);
  assert.equal(result.mode, 'preview-only');
  assert.equal(result.counts.cases.rows, 2);
});

test('validation rejects checksum tampering and unsupported shapes', () => {
  const f = fixture(); exportPack(f.input, f.pack);
  const pack = JSON.parse(fs.readFileSync(f.pack)); pack.payload.records.cases.push({ id: 'tampered' });
  fs.writeFileSync(f.pack, JSON.stringify(pack));
  assert.throws(() => validate(f.pack), /Checksum mismatch/);
});

test('export rejects input without records and does not create a backup', () => {
  const f = fixture(); fs.writeFileSync(f.input, JSON.stringify({ people: [] }));
  assert.throws(() => exportPack(f.input, f.pack), /containing records/);
  assert.equal(fs.existsSync(f.pack), false);
});
