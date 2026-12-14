#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const FORMAT = 'mindcrm-chamber-backup/v1';
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function digest(value) { return crypto.createHash('sha256').update(canonical(value)).digest('hex'); }
function readJson(file) { return JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')); }
function writePrivate(file, data) {
  const target = path.resolve(file); fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  fs.renameSync(temp, target);
}
function exportPack(input, out) {
  const payload = readJson(input);
  if (!payload || typeof payload !== 'object' || !payload.records || typeof payload.records !== 'object') throw new Error('Input must be a filtered chamber export containing records');
  const pack = { format: FORMAT, created_at: new Date().toISOString(), checksum: { algorithm: 'SHA-256', scope: 'payload', value: digest(payload) }, payload };
  writePrivate(out, pack); return { format: FORMAT, checksum: pack.checksum.value, output: path.resolve(out) };
}
function validate(file) {
  const pack = readJson(file);
  if (pack.format !== FORMAT || !pack.payload || !pack.checksum || pack.checksum.algorithm !== 'SHA-256') throw new Error('Unsupported or malformed backup pack');
  const actual = digest(pack.payload);
  if (!/^[a-f0-9]{64}$/.test(pack.checksum.value) || actual !== pack.checksum.value) throw new Error('Checksum mismatch; do not import this backup');
  if (!pack.payload.records || typeof pack.payload.records !== 'object') throw new Error('Backup payload is missing records');
  return { valid: true, checksum: actual, datasets: Object.keys(pack.payload.records).length };
}
function preview(file) {
  const result = validate(file); const pack = readJson(file); const records = pack.payload.records;
  const counts = Object.fromEntries(Object.entries(records).map(([name, rows]) => {
    if (!Array.isArray(rows)) throw new Error(`Dataset ${name} must be an array`);
    const seen = new Set(); let duplicates = 0;
    for (const row of rows) { const key = row.id || row.party_id || row.case_id; if (key && seen.has(key)) duplicates++; if (key) seen.add(key); }
    return [name, { rows: rows.length, duplicateKeys: duplicates }];
  }));
  return { ...result, counts, mode: 'preview-only', writesPerformed: false };
}
function parseArgs(argv) { const args = {}; for (let i=0;i<argv.length;i++) { const k=argv[i]; if (!k.startsWith('--') || !argv[i+1]) throw new Error(`Invalid argument: ${k}`); args[k.slice(2)] = argv[++i]; } return args; }
function run(argv) {
  const args = parseArgs(argv); if (args.help) return 'Usage: backup-rehearsal.cjs --mode export --input filtered-export.json --out backup.json | --mode validate|preview --input backup.json';
  if (!args.mode || !args.input) throw new Error('--mode and --input are required');
  if (args.mode === 'export') { if (!args.out) throw new Error('--out required for export'); return exportPack(args.input, args.out); }
  if (args.mode === 'validate') return validate(args.input);
  if (args.mode === 'preview') return preview(args.input);
  throw new Error('mode must be export, validate, or preview');
}
if (require.main === module) { try { const out = run(process.argv.slice(2)); process.stdout.write(`${typeof out === 'string' ? out : JSON.stringify(out, null, 2)}\n`); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { FORMAT, canonical, digest, exportPack, validate, preview, parseArgs, run };
