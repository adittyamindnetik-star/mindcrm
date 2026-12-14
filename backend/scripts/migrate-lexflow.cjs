#!/usr/bin/env node
'use strict';

// Generic chamber spreadsheet migration preview. No vendor-specific schema,
// network access, SQL generation, or database writes are implemented.
const fs = require('node:fs');
const path = require('node:path');

const MAPS = Object.freeze({
  clients: {
    client_name: { required: true, aliases: ['Client', 'Client Name', 'Name', 'মক্কেলের নাম', 'ক্লায়েন্টের নাম'] },
    phone: { aliases: ['Phone', 'Mobile', 'Phone Number', 'মোবাইল', 'ফোন'] },
    email: { aliases: ['Email', 'Email Address', 'ইমেইল', 'ইমেল'] },
    client_type: { aliases: ['Client Type', 'Type', 'ধরন'] },
    notes: { aliases: ['Notes', 'Remarks', 'নোট', 'মন্তব্য'] },
  },
  cases: {
    client_name: { required: true, aliases: ['Client', 'Client Name', 'মক্কেলের নাম'] },
    court_system: { required: true, aliases: ['Court', 'Court System', 'আদালত'] },
    case_type: { required: true, aliases: ['Case Type', 'Type', 'মামলার ধরন'] },
    case_no: { required: true, aliases: ['Case No', 'Case Number', 'মামলা নম্বর'] },
    case_year: { required: true, aliases: ['Case Year', 'Year', 'সাল'] },
    party_a: { required: true, aliases: ['Party A', 'Applicant', 'Plaintiff', 'বাদী', 'আবেদনকারী'] },
    party_b: { aliases: ['Party B', 'Opposite Party', 'Defendant', 'বিবাদী', 'প্রতিপক্ষ'] },
    handler: { aliases: ['Handler', 'Assigned Advocate', 'Lawyer', 'দায়িত্বপ্রাপ্ত', 'আইনজীবী'] },
    status: { aliases: ['Status', 'অবস্থা'] },
  },
  diary: {
    case_no: { required: true, aliases: ['Case No', 'Case Number', 'মামলা নম্বর'] },
    date: { required: true, aliases: ['Hearing Date', 'Date', 'তারিখ'] },
    purpose: { aliases: ['Purpose', 'Hearing Purpose', 'কার্যক্রম', 'উদ্দেশ্য'] },
    court_room: { aliases: ['Court Room', 'Courtroom', 'Bench', 'এজলাস', 'বেঞ্চ'] },
    next_action: { aliases: ['Next Action', 'Action', 'পরবর্তী পদক্ষেপ'] },
  },
});

function normalizeHeader(value) {
  return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase()
    .replace(/[\u200b-\u200f\ufeff]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
}
function normalizeIdentity(value) {
  return String(value ?? '').normalize('NFC').toLocaleLowerCase().trim()
    .replace(/[\u200b-\u200f\ufeff]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}
function normalizeDigits(value) {
  return String(value ?? '').replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
}
function parseCsv(text) {
  const source = String(text ?? '').replace(/^\ufeff/, '');
  const matrix = []; let row = []; let field = ''; let quoted = false; let closed = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else field += c;
    } else if (c === '"') {
      if (field || closed) throw new Error(`Unexpected quote at character ${i + 1}`);
      quoted = true;
    } else if (c === ',') { row.push(field); field = ''; closed = false; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++;
      row.push(field); field = ''; closed = false;
      if (row.some(cell => String(cell).trim())) matrix.push(row);
      row = [];
    } else {
      if (closed && !/\s/.test(c)) throw new Error(`Unexpected text after quoted field at character ${i + 1}`);
      if (!closed) field += c;
    }
  }
  if (quoted) throw new Error('CSV ends inside a quoted field');
  row.push(field);
  if (row.some(cell => String(cell).trim())) matrix.push(row);
  if (!matrix.length) return [];
  const width = matrix[0].length;
  const bad = matrix.findIndex(item => item.length !== width);
  if (bad >= 0) throw new Error(`CSV row ${bad + 1} has ${matrix[bad].length} columns; expected ${width}`);
  const headers = matrix[0].map((h, i) => String(h).trim() || `__column_${i + 1}`);
  return matrix.slice(1).map((cells, i) => ({ source_row: i + 2, raw: Object.fromEntries(headers.map((h, j) => [h, String(cells[j] ?? '').trim()])) }));
}
function mapHeaders(headers, entity) {
  const spec = MAPS[entity];
  if (!spec) throw new Error(`Unsupported entity: ${entity}`);
  const available = new Map(headers.map(h => [normalizeHeader(h), h]));
  const out = {};
  for (const [field, rule] of Object.entries(spec)) {
    const found = rule.aliases.find(alias => available.has(normalizeHeader(alias)));
    if (found) out[field] = available.get(normalizeHeader(found));
  }
  return out;
}
function identityKeys(entity, record) {
  if (entity === 'clients') return [
    record.phone && `phone:${normalizeDigits(record.phone).replace(/\D/g, '')}`,
    record.email && `email:${record.email.trim().toLocaleLowerCase()}`,
    record.client_name && `name:${normalizeIdentity(record.client_name)}`,
  ].filter(Boolean);
  if (entity === 'cases') return [[record.court_system, record.case_type, record.case_no, record.case_year]
    .map(normalizeIdentity).join('|')];
  return [[record.case_no, record.date, record.purpose].map(normalizeIdentity).join('|')];
}
function safeDate(value) {
  const s = normalizeDigits(value).trim();
  let parts = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (parts) parts = [parts[0], parts[1], parts[2], parts[3]];
  else {
    const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!dmy) return null;
    parts = [dmy[0], dmy[3], dmy[2].padStart(2, '0'), dmy[1].padStart(2, '0')];
  }
  const [year, month, day] = parts.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
function existingRecords(existing, entity) {
  if (Array.isArray(existing)) return existing;
  return Array.isArray(existing?.[entity]) ? existing[entity] : [];
}
function previewMigration({ entity, rows, existing = {} }) {
  const spec = MAPS[entity];
  if (!spec) throw new Error(`Unsupported entity: ${entity}`);
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('No header or data rows found');
  const sourceHeaders = Object.keys(rows[0].raw || {});
  const mappedHeaders = mapHeaders(sourceHeaders, entity);
  const absent = Object.entries(spec).filter(([key, rule]) => rule.required && !mappedHeaders[key]).map(([key]) => key);
  const seen = new Set();
  for (const old of existingRecords(existing, entity)) for (const key of identityKeys(entity, old)) seen.add(key);
  const records = rows.map(({ source_row, raw }) => {
    const record = {};
    for (const [field, header] of Object.entries(mappedHeaders)) record[field] = String(raw[header] ?? '').trim();
    for (const key of ['case_no', 'case_year', 'phone']) if (record[key]) record[key] = normalizeDigits(record[key]);
    const errors = [], warnings = [];
    for (const [field, rule] of Object.entries(spec)) if (rule.required && !record[field]) errors.push({ code: 'required', field });
    if (record.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)) errors.push({ code: 'invalid_email', field: 'email' });
    if (record.date) {
      const parsed = safeDate(record.date);
      if (!parsed) errors.push({ code: 'invalid_date', field: 'date' }); else record.date = parsed;
    }
    if (record.case_year && !/^\d{4}$/.test(record.case_year)) errors.push({ code: 'invalid_year', field: 'case_year' });
    if (record.status && !['running', 'disposed', 'pending', 'closed'].includes(record.status.toLowerCase())) warnings.push({ code: 'unmapped_status', field: 'status' });
    for (const [field, value] of Object.entries(record)) if (/^[=+@\-]/.test(value)) warnings.push({ code: 'spreadsheet_formula_review', field });
    if (entity === 'cases' && !/^(appellate|high court|high court division|judge court|district court|tribunal|আপিল বিভাগ|হাইকোর্ট বিভাগ|জজ আদালত|জেলা আদালত|ট্রাইব্যুনাল)$/i.test(record.court_system || '')) warnings.push({ code: 'unverified_court_label', field: 'court_system' });
    const keys = identityKeys(entity, record);
    const duplicate = keys.some(key => seen.has(key));
    if (duplicate) warnings.push({ code: 'duplicate_review' });
    for (const key of keys) seen.add(key);
    const status = errors.length ? 'rejected' : duplicate ? 'duplicate_review' : 'ready_for_review';
    return { source_row, status, record, errors, warnings };
  });
  const counts = records.reduce((acc, row) => (acc[row.status]++, acc), { ready_for_review: 0, duplicate_review: 0, rejected: 0 });
  return { format: 'mindcrm-generic-chamber-migration-preview-v1', entity, dry_run: true, writes_performed: 0, mapped_headers: mappedHeaders, missing_required_headers: absent, counts, records };
}
function runCli(argv) {
  const args = Object.create(null);
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith('--')) throw new Error(`Unexpected argument: ${key}`);
    if (key === '--dry-run') { args.dryRun = true; continue; }
    args[key.slice(2)] = argv[++i];
  }
  if (args.help) return 'Usage: node migrate-lexflow.cjs --entity clients|cases|diary --input FILE.csv [--existing FILE.json] [--out FILE.json] [--dry-run]';
  if (!['clients', 'cases', 'diary'].includes(args.entity)) throw new Error('--entity must be clients, cases, or diary');
  if (!args.input) throw new Error('--input is required');
  if (!args.dryRun) throw new Error('Only --dry-run preview mode is available; no writes are implemented');
  const inputPath = path.resolve(args.input);
  const rows = parseCsv(fs.readFileSync(inputPath, 'utf8'));
  const existing = args.existing ? JSON.parse(fs.readFileSync(path.resolve(args.existing), 'utf8')) : {};
  const preview = previewMigration({ entity: args.entity, rows, existing });
  const output = `${JSON.stringify(preview, null, 2)}\n`;
  if (args.out) { fs.writeFileSync(path.resolve(args.out), output, { mode: 0o600, flag: 'wx' }); process.stdout.write(`Preview written; rows=${rows.length}; rejected=${preview.counts.rejected}; duplicate_review=${preview.counts.duplicate_review}\n`); }
  else process.stdout.write(output);
  return preview;
}
if (require.main === module) {
  try { runCli(process.argv.slice(2)); }
  catch (error) { console.error(`Migration preview failed: ${error.message}`); process.exitCode = 1; }
}
module.exports = { MAPS, normalizeHeader, normalizeIdentity, normalizeDigits, parseCsv, mapHeaders, safeDate, identityKeys, previewMigration, runCli };
