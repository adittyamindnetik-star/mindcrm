# Chamber data export procedure

The operator script `backend/scripts/export-chamber.cjs` produces a
read-only, tenant-scoped JSON export. It runs a read-only database transaction,
sets `mindcrm.tenant_id`, and issues parameterized queries against a fixed
allowlist. It requires a reviewed role with RLS enforced and `SELECT` access to
the listed tables. Do not run with a superuser or `BYPASSRLS` role. No database
or file write was performed while preparing this specification.

## Authorization and invocation

1. Confirm the requester's authority and identity through the chamber's
   approved process. Define the tenant, data scope, deadline and recipient.
2. Review legal holds, third-party data, confidential documents and fee access
   with the chamber owner/counsel. Export only what the requester is entitled
   to receive.
3. Use a protected host, encrypted volume and owner-only output directory.
4. From `backend/`, run:

```sh
DATABASE_URL="$CHAMBER_EXPORT_DATABASE_URL" node scripts/export-chamber.cjs \
  --tenant-id 00000000-0000-4000-8000-000000000001 \
  --out /secure/export/chamber.json \
  --confirm-owner-authorization
```

Add `--include-fees` only after explicit fee-data authorization. Without it,
case fee fields and linked billing/rollup datasets are omitted. Portal token
hashes are always excluded. Attachment binaries are not exported; legal-document
metadata retains attachment references. External object storage must be
exported separately under its own authorization and verification process.

The destination must not already exist. The script requests mode `0600`, prints
only dataset counts/status (not row data), and refuses a malformed tenant UUID.
Keep the database URL in a secret store or protected environment, never in
shell history. Output contains client identities, contact details, matter/case
facts, notifications and audit details; it is confidential even without fees.
Free-text notes may themselves contain financial data and are not automatically
redacted. Review and encrypt before delivery.

## Verification and closeout

Reconcile record counts against the chamber's request and source systems; inspect
encoding and date values; verify fee omission/inclusion and portal token removal;
check that no unrelated tenant rows appear; record a cryptographic checksum and
recipient acknowledgement where policy requires. Securely remove working copies
under the retention policy. This export is not a file-storage backup or a
complete archive of all commercial MindCRM data.

## Limits

The script has not been run against a database. Confirm all table/column names,
RLS behavior, role grants and legal scope against the exact deployed migrations.
A separate supported export endpoint with authenticated owner authorization
and audit evidence would need a reviewed API change; this task does not wire
one.
