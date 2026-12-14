#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAP_FILE = path.join(__dirname, '../data/register-import-maps.json');
const MAPS = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8'));

function normalizeHeader(value) {
  return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase()
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
}

function normalizeIdentity(value) {
  return String(value ?? '').normalize('NFC').toLocaleLowerCase().trim()
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ').trim();
}

function normalizeDigits(value) {
  return String(value ?? '').replace(/[০-৯]/g, digit => String('০১২৩৪৫৬৭৮৯'.indexOf(digit)));
}

function parseCsv(text) {
  const source = String(text ?? '').replace(/^\ufeff/, '');
  const rows = [];
  let row = [], field = '', inQuotes = false, afterQuote = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') { inQuotes = false; afterQuote = true; }
      else field += ch;
      continue;
    }
    if (ch === '"') {
      if (field.length !== 0 || afterQuote) throw new Error(`Unexpected quote at character ${i + 1}`);
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = ''; afterQuote = false;
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(field); field = ''; afterQuote = false;
      if (row.some(cell => String(cell).trim() !== '')) rows.push(row);
      row = [];
    } else {
      if (afterQuote && !/\s/.test(ch)) throw new Error(`Unexpected text after closing quote at character ${i + 1}`);
      if (!afterQuote) field += ch;
    }
  }
  if (inQuotes) throw new Error('CSV ends inside a quoted field');
  row.push(field);
  if (row.some(cell => String(cell).trim() !== '')) rows.push(row);
  if (!rows.length) return [];
  const width = rows[0].length;
  const inconsistent = rows.findIndex(r => r.length !== width);
  if (inconsistent >= 0) throw new Error(`CSV row ${inconsistent + 1} has ${rows[inconsistent].length} columns; expected ${width}`);
  const headers = rows[0].map((h, i) => String(h).trim() || `__column_${i + 1}`);
  return rows.slice(1).map((cells, index) => ({
    source_row: index + 2,
    raw: Object.fromEntries(headers.map((header, i) => [header, String(cells[i] ?? '').trim()])),
  }));
}

function rowsFromMatrix(matrix) {
  if (!Array.isArray(matrix) || !matrix.length) return [];
  const headers = matrix[0].map((h, i) => String(h ?? '').trim() || `__column_${i + 1}`);
  return matrix.slice(1).map((cells, index) => ({
    source_row: index + 2,
    raw: Object.fromEntries(headers.map((header, i) => [header, String(cells?.[i] ?? '').trim()])),
  }));
}

function readWorkbook(filePath, sheetName) {
  let XLSX;
  try { XLSX = require('xlsx'); }
  catch { throw new Error('Excel .xlsx input requires the optional "xlsx" package; install it in the host tool environment or save as UTF-8 CSV.'); }
  const workbook = XLSX.readFile(filePath, { cellDates: true, raw: false });
  const selected = sheetName || workbook.SheetNames[0];
  if (!selected || !workbook.Sheets[selected]) throw new Error(`Workbook sheet not found: ${selected || '(none)'}`);
  return rowsFromMatrix(XLSX.utils.sheet_to_json(workbook.Sheets[selected], { header: 1, defval: '', raw: false }));
}

function buildHeaderMap(headers, entity) {
  const spec = MAPS.entities[entity];
  if (!spec) throw new Error(`Unsupported import type: ${entity}`);
  const available = new Map(headers.map(h => [normalizeHeader(h), h]));
  const mapped = {};
  for (const [field, rule] of Object.entries(spec.fields)) {
    const aliases = [...(rule.headers_en || []), ...(rule.headers_bn || [])];
    const found = aliases.find(alias => available.has(normalizeHeader(alias)));
    if (found) mapped[field] = available.get(normalizeHeader(found));
  }
  return mapped;
}

function readMapped(raw, mapped, field) {
  const header = mapped[field];
  return header === undefined ? '' : String(raw[header] ?? '').trim();
}

function normalizeCourtSystem(value) {
  const key = normalizeIdentity(value).replace(/ /g, '');
  const groups = [
    [['appellate', 'appellate division', 'আপিল বিভাগ'], 'appellate'],
    [['high court', 'high court division', 'হাইকোর্ট বিভাগ'], 'high_court'],
    [['judge court', 'judge court/district court', 'জজ আদালত', 'জেলা আদালত'], 'judge_court'],
    [['tribunal', 'ট্রাইব্যুনাল', 'ট্রাইবুনাল'], 'tribunal'],
  ];
  return groups.find(([names]) => names.some(name => normalizeIdentity(name).replace(/ /g, '') === key))?.[1] || null;
}

function parseDate(value) {
  const input = normalizeDigits(value).trim();
  if (!input) return null;
  let year, month, day;
  let match = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) [, year, month, day] = match;
  else {
    match = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!match) return null;
    [, day, month, year] = match;
  }
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function clientDuplicateKeys(row) {
  return [
    row.client_name && `name:${normalizeIdentity(row.client_name)}`,
    row.phone && `phone:${String(row.phone).replace(/\D/g, '')}`,
    row.email && `email:${String(row.email).trim().toLocaleLowerCase()}`,
  ].filter(Boolean);
}

function caseDuplicateKey(row) {
  return [row.court_system, normalizeIdentity(row.case_type), normalizeIdentity(normalizeDigits(row.case_no)), normalizeDigits(row.case_year)].join('|');
}

function existingRows(existing, entity) {
  if (Array.isArray(existing)) return existing;
  return Array.isArray(existing?.[entity]) ? existing[entity] : [];
}

function previewImport({ entity, rows, existing = {} }) {
  if (!['clients', 'cases'].includes(entity)) throw new Error('type must be clients or cases');
  if (!Array.isArray(rows) || !rows.length) throw new Error('No header or data rows found');
  const headers = Object.keys(rows[0].raw || {});
  const mapped = buildHeaderMap(headers, entity);
  const spec = MAPS.entities[entity].fields;
  const missingHeaders = Object.entries(spec).filter(([field, rule]) => rule.required && !mapped[field]).map(([field]) => field);
  const seen = new Map();
  if (entity === 'cases') {
    for (const item of existingRows(existing, entity)) {
      const key = caseDuplicateKey(item);
      if (key && !key.startsWith('|||')) seen.set(key, 'existing');
    }
  } else {
    for (const item of existingRows(existing, entity)) for (const key of clientDuplicateKeys(item)) seen.set(key, 'existing');
  }

  const results = rows.map(({ source_row, raw }) => {
    const values = {};
    for (const field of Object.keys(spec)) values[field] = readMapped(raw, mapped, field);
    for (const field of ['case_no', 'case_year', 'next_date', 'phone']) {
      if (values[field]) values[field] = normalizeDigits(values[field]);
    }
    const errors = [];
    const warnings = [];
    for (const [field, rule] of Object.entries(spec)) {
      if (rule.required && !values[field]) errors.push({ code: 'required', field, message: `Required value missing: ${field}` });
    }
    if (entity === 'clients') {
      if (values.client_type) {
        const type = values.client_type.toLocaleLowerCase();
        const clientType = { individual: 'individual', ব্যক্তি: 'individual', company: 'company', কোম্পানি: 'company', প্রতিষ্ঠান: 'company', other: 'other', অন্যান্য: 'other' }[type];
        if (!clientType) errors.push({ code: 'invalid_client_type', field: 'client_type' });
        else values.client_type = clientType;
      }
      if (values.contact_pref) {
        const pref = values.contact_pref.toLowerCase();
        const contact = { whatsapp: 'whatsapp', 'হোয়াটসঅ্যাপ': 'whatsapp', হোয়াটসঅ্যাপ: 'whatsapp', phone: 'phone', ফোন: 'phone', email: 'email', ইমেইল: 'email', ইমেল: 'email' }[pref];
        if (!contact) errors.push({ code: 'invalid_contact_pref', field: 'contact_pref' });
        else values.contact_pref = contact;
      }
      if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.push({ code: 'invalid_email', field: 'email' });
      if (values.phone && !/^\+?[\d().\-\s]{7,24}$/.test(values.phone)) errors.push({ code: 'invalid_phone', field: 'phone' });
      if (!values.phone && !values.email) warnings.push({ code: 'no_contact_address', field: 'phone' });
    } else {
      if (values.court_system) {
        const normalized = normalizeCourtSystem(values.court_system);
        if (!normalized) errors.push({ code: 'unknown_court_system', field: 'court_system' });
        else values.court_system = normalized;
      }
      if (values.case_year && !/^\d{4}$/.test(values.case_year)) errors.push({ code: 'invalid_case_year', field: 'case_year' });
      if (values.next_date) {
        const parsed = parseDate(values.next_date);
        if (!parsed) errors.push({ code: 'invalid_date', field: 'next_date', expected: MAPS.date_formats });
        else values.next_date = parsed;
      }
      if (values.status) {
        const status = values.status.toLocaleLowerCase();
        const caseStatus = { running: 'running', চলমান: 'running', disposed: 'disposed', নিষ্পত্তি: 'disposed', নিষ্পত্তিকৃত: 'disposed' }[status];
        if (!caseStatus) errors.push({ code: 'invalid_case_status', field: 'status' });
        else values.status = caseStatus;
      }
      warnings.push({ code: 'client_resolution_required', field: 'client_name', message: 'Resolve to an existing client during the human review step; this preview does not create a client.' });
    }
    for (const [field, value] of Object.entries(values)) {
      if (/^[\s]*[=+@-]/.test(value)) warnings.push({ code: 'formula_like_value', field, message: 'Review this spreadsheet formula-like value as plain text; it is never evaluated.' });
    }
    const duplicateKeys = entity === 'cases' ? [caseDuplicateKey(values)] : clientDuplicateKeys(values);
    const duplicates = duplicateKeys.filter(key => seen.has(key));
    const status = errors.length ? 'rejected' : duplicates.length ? 'duplicate_review' : 'ready_for_review';
    if (status === 'ready_for_review') for (const key of duplicateKeys) if (key) seen.set(key, source_row);
    return { source_row, status, values, errors, warnings, duplicate_keys: duplicates };
  });
  const mappingWarnings = missingHeaders.map(field => ({ code: 'required_header_missing', field }));
  if (mappingWarnings.length) {
    for (const result of results) {
      result.status = 'rejected';
      result.errors.push(...mappingWarnings.map(warning => ({ ...warning })));
    }
  }
  return {
    format: 'mindcrm-register-import-preview-v1',
    entity,
    mapping: mapped,
    header_row: MAPS.header_row,
    source_row_count: results.length,
    counts: {
      ready_for_review: results.filter(r => r.status === 'ready_for_review').length,
      duplicate_review: results.filter(r => r.status === 'duplicate_review').length,
      rejected: results.filter(r => r.status === 'rejected').length,
    },
    rows: results,
    side_effects: 'none — preview output only; no database writes or client creation',
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`Unexpected argument: ${arg}`);
    const key = arg.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for --${key}`);
    out[key] = value; i++;
  }
  return out;
}

function readInputRows(inputPath, sheetName) {
  const ext = path.extname(inputPath).toLowerCase();
  if (ext === '.csv' || ext === '.txt') return parseCsv(fs.readFileSync(inputPath, 'utf8'));
  if (ext === '.xlsx') return readWorkbook(inputPath, sheetName);
  throw new Error('Supported input formats are UTF-8 CSV and XLSX. PDF is not parsed.');
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.type || !args.input) throw new Error('Usage: node scripts/import-register.cjs --type clients|cases --input file.csv|file.xlsx [--existing records.json] [--sheet Sheet1] [--out preview.json]');
  const rows = readInputRows(args.input, args.sheet);
  const existing = args.existing ? JSON.parse(fs.readFileSync(args.existing, 'utf8')) : {};
  const report = previewImport({ entity: args.type, rows, existing });
  const output = args.out || path.resolve('register-import-preview.json');
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  process.stdout.write(JSON.stringify({ output, counts: report.counts, mapping: report.mapping }, null, 2) + '\n');
  return report;
}

if (require.main === module) {
  try { main(); }
  catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1; }
}

module.exports = { normalizeHeader, normalizeIdentity, normalizeDigits, parseCsv, rowsFromMatrix, buildHeaderMap, normalizeCourtSystem, parseDate, clientDuplicateKeys, caseDuplicateKey, previewImport, readInputRows };
