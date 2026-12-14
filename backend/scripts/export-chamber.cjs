#!/usr/bin/env node
'use strict';

// Tenant-scoped, read-only export preview. Requires a database role with RLS
// enforced and SELECT on the listed legal tables. Portal token hashes omitted.
const fs = require('node:fs');
const path = require('node:path');

const TABLE_QUERIES = Object.freeze([
  ['legal_client_profiles', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_client_profiles t WHERE tenant_id=$1 ORDER BY party_id'],
  ['legal_matters', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_matters t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_cases', (includeFees) => `SELECT to_jsonb(t)${includeFees ? '' : " - 'fee_agreed' - 'fee_received'"} AS row FROM mindcrm.legal_cases t WHERE tenant_id=$1 ORDER BY id`],
  ['legal_diary_entries', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_diary_entries t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_orders', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_orders t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_paper_files', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_paper_files t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_documents', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_documents t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_client_portal_links', "SELECT to_jsonb(t) - 'token_hash' AS row FROM mindcrm.legal_client_portal_links t WHERE tenant_id=$1 ORDER BY id"],
  ['legal_document_checklist', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_document_checklist t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_notifications', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_notifications t WHERE tenant_id=$1 ORDER BY id'],
  ['cause_list_matches', 'SELECT to_jsonb(t) AS row FROM mindcrm.cause_list_matches t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_case_documents', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_case_documents t WHERE tenant_id=$1 ORDER BY id'],
  ['legal_case_billing', 'SELECT to_jsonb(t) AS row FROM mindcrm.legal_case_billing t WHERE tenant_id=$1 ORDER BY case_id'],
  ['linked_billing_documents', `SELECT to_jsonb(d) AS row FROM mindcrm.documents d
    JOIN mindcrm.legal_case_documents l ON (l.tenant_id,l.document_id)=(d.tenant_id,d.id)
    WHERE d.tenant_id=$1 AND l.link_kind IN ('quotation','invoice') ORDER BY d.id`],
  ['linked_billing_lines', `SELECT to_jsonb(line) AS row FROM mindcrm.document_lines line
    WHERE line.tenant_id=$1 AND line.document_id IN
      (SELECT document_id FROM mindcrm.legal_case_documents WHERE tenant_id=$1) ORDER BY line.id`],
  ['linked_payment_allocations', `SELECT to_jsonb(a) AS row FROM mindcrm.payment_allocations a
    WHERE a.tenant_id=$1 AND a.invoice_id IN
      (SELECT document_id FROM mindcrm.legal_case_documents WHERE tenant_id=$1 AND link_kind='invoice') ORDER BY a.id`],
  ['linked_payments', `SELECT to_jsonb(p) AS row FROM mindcrm.payments p
    WHERE p.tenant_id=$1 AND p.id IN (
      SELECT DISTINCT a.payment_id FROM mindcrm.payment_allocations a
      WHERE a.tenant_id=$1 AND a.invoice_id IN
        (SELECT document_id FROM mindcrm.legal_case_documents WHERE tenant_id=$1 AND link_kind='invoice')
    ) ORDER BY p.id`],
  ['legal_audit_events', `SELECT to_jsonb(a) AS row FROM mindcrm.audit_events a
    WHERE a.tenant_id=$1 AND (a.action LIKE 'legal.%' OR a.entity_type LIKE 'legal_%') ORDER BY a.created_at,a.id`],
]);
const PARTY_QUERIES = Object.freeze([
  ['parties', `WITH ids AS (
    SELECT party_id AS id FROM mindcrm.legal_client_profiles WHERE tenant_id=$1
    UNION SELECT party_id FROM mindcrm.legal_cases WHERE tenant_id=$1 AND party_id IS NOT NULL
    UNION SELECT party_id FROM mindcrm.legal_matters WHERE tenant_id=$1 AND party_id IS NOT NULL
    UNION SELECT party_id FROM mindcrm.legal_paper_files WHERE tenant_id=$1 AND party_id IS NOT NULL
    UNION SELECT party_id FROM mindcrm.legal_documents WHERE tenant_id=$1 AND party_id IS NOT NULL
    UNION SELECT party_id FROM mindcrm.legal_client_portal_links WHERE tenant_id=$1
  ) SELECT to_jsonb(p) AS row FROM mindcrm.parties p JOIN ids ON ids.id=p.id WHERE p.tenant_id=$1 ORDER BY p.id`],
  ['party_addresses', `SELECT to_jsonb(a) AS row FROM mindcrm.party_addresses a WHERE a.tenant_id=$1
    AND a.party_id IN (SELECT party_id FROM mindcrm.legal_client_profiles WHERE tenant_id=$1) ORDER BY a.id`],
  ['contacts', `SELECT to_jsonb(c) AS row FROM mindcrm.contacts c WHERE c.tenant_id=$1
    AND c.party_id IN (SELECT party_id FROM mindcrm.legal_client_profiles WHERE tenant_id=$1) ORDER BY c.id`],
  ['contact_channels', `SELECT to_jsonb(ch) AS row FROM mindcrm.contact_channels ch WHERE ch.tenant_id=$1
    AND ch.contact_id IN (SELECT c.id FROM mindcrm.contacts c WHERE c.tenant_id=$1
      AND c.party_id IN (SELECT party_id FROM mindcrm.legal_client_profiles WHERE tenant_id=$1)) ORDER BY ch.id`],
]);
const TENANT_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function collectChamberExport(client, { tenantId, includeFees = false, now = () => new Date() }) {
  if (!TENANT_RE.test(String(tenantId || ''))) throw new Error('A valid tenant UUID is required');
  await client.query('BEGIN READ ONLY');
  try {
    await client.query("SELECT set_config('mindcrm.tenant_id',$1,true)", [tenantId]);
    const records = {};
    for (const [name, statement] of [...TABLE_QUERIES, ...PARTY_QUERIES]) {
      if (name === 'legal_case_billing' && !includeFees) continue;
      if (name.startsWith('linked_') && !includeFees) continue;
      const sql = typeof statement === 'function' ? statement(includeFees) : statement;
      const result = await client.query(sql, [tenantId]);
      records[name] = result.rows.map(row => row.row);
    }
    await client.query('COMMIT');
    return {
      format: 'mindcrm-legal-export-v1',
      exported_at: now().toISOString(),
      tenant_id: tenantId,
      include_fees: Boolean(includeFees),
      withheld: includeFees ? [] : ['case fee fields', 'linked billing documents and payments', 'billing rollup view'],
      excluded: ['portal token_hash values', 'attachment binary content; attachment references remain in legal_documents'],
      records,
    };
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch { /* preserve original error */ }
    throw error;
  }
}
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--include-fees' || arg === '--confirm-owner-authorization') { args[arg.slice(2)] = true; continue; }
    if (!arg.startsWith('--') || !argv[i + 1]) throw new Error(`Invalid argument: ${arg}`);
    args[arg.slice(2)] = argv[++i];
  }
  return args;
}
async function runCli(argv, deps = {}) {
  const args = parseArgs(argv);
  if (args.help) return 'Usage: DATABASE_URL=… node export-chamber.cjs --tenant-id UUID --out FILE.json --confirm-owner-authorization [--include-fees]';
  if (!args['confirm-owner-authorization']) throw new Error('Owner authorization confirmation is required');
  if (!args['tenant-id'] || !args.out) throw new Error('--tenant-id and --out are required');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const outputPath = path.resolve(args.out);
  const Client = deps.Client || require('pg').Client;
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const data = await collectChamberExport(client, { tenantId: args['tenant-id'], includeFees: Boolean(args['include-fees']) });
    const counts = Object.fromEntries(Object.entries(data.records).map(([key, rows]) => [key, rows.length]));
    fs.writeFileSync(outputPath, `${JSON.stringify(data, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
    process.stdout.write(`Read-only export created; datasets=${Object.keys(counts).length}; fees=${data.include_fees}; output permissions requested 0600.\n`);
    return { counts, outputPath };
  } finally { await client.end(); }
}
if (require.main === module) runCli(process.argv.slice(2)).catch(error => { console.error(`Export failed: ${error.message}`); process.exitCode = 1; });
module.exports = { TABLE_QUERIES, PARTY_QUERIES, TENANT_RE, collectChamberExport, parseArgs, runCli };
