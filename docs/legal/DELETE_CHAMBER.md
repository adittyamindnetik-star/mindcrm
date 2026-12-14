# Chamber deletion/offboarding specification — counsel review required

This is a controlled offboarding plan, not an executable deletion command and
not a claim that deletion satisfies a particular legal duty. The application
has tenant-scoped foreign keys, audit records, legal documents and possible
external object storage; cascade behavior must be reviewed before any database
operation.

## Approval gates

- Authenticate a chamber owner and confirm authority to request offboarding.
- Identify tenant UUID, requested effective date, scope (close access, export,
  delete, or transfer) and recipient.
- Ask counsel/accounting owner to check legal holds, open matters, court records,
  client instructions, unpaid invoices and applicable recordkeeping duties.
- Approve a retention schedule, export plan, backup expiry and any exceptions.
- Obtain a second-person review of the final scope and irreversible action.

## Ordered workflow

1. **Freeze new use:** stop invitations and new member access; announce a
   controlled cutoff; preserve required records. Do not disable the tenant before
   the approved export completes.
2. **Queue and links:** stop reminder/cause-list jobs for the tenant, pause
   outbound delivery, revoke portal links and record the result without logging
   raw bearer tokens.
3. **Export:** use the approved export procedure, separately authorize fee data,
   and verify the encrypted recipient copy. Include file-store metadata and
   source references; transfer binaries separately if approved.
4. **Review dependencies:** map tenant-owned legal tables, shared `parties`,
   commercial documents/payments referenced by legal billing, audit events,
   attachments/object versions, search indexes, caches and support exports.
   Do not delete shared rows that remain referenced by non-legal records.
5. **Apply disposition:** retain, transfer, anonymize or delete per counsel's
   signed instruction and the approved retention schedule. Use a tested,
   tenant-scoped method with backup and a transaction plan. No generic `DELETE
   FROM tenants` or cascade is approved by this document.
6. **Backups and replicas:** record backup snapshots and expiry dates; delete or
   age out copies according to the approved policy. State clearly that backup
   expiry may delay final physical erasure.
7. **Verify:** query scoped row counts, confirm portal tokens revoked, check
   attachments/replicas, inspect cross-tenant references and test that access is
   unavailable. A second operator signs the evidence.
8. **Close:** deliver a completion/exception summary, retain a minimal deletion
   audit record and destroy temporary exports when the retention window ends.

## Required evidence

Maintain request ID, authorizer, reviewer, tenant scope, decision, legal-hold
outcome, export checksum/recipient, systems checked, counts before/after,
backup expiry, exceptions, execution time and sign-off. Do not retain client
content in the deletion ticket. Counsel must approve language sent to clients
or counterparties.

No deletion script or schema cascade is included. Test any future implementation
against a restored copy of the exact production schema before approval.
