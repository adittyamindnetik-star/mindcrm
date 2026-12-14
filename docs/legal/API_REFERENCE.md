# Legal API reference

`openapi.yaml` describes the legal routes registered under `/v1` in the
reviewed base `fadece45`. Sources: `backend/LEGAL.md`,
`backend/CHAMBER_OPS.md`, `backend/CAUSE_LIST.md`,
`backend/LEGAL_BILLING.md`, `backend/LEGAL_REPORTS.md`, and route decorators in
`backend/src/main.ts`. No API code or contract was changed for this reference.

## Authentication and common behavior

Most operations require `Authorization: Bearer …` and `x-workspace: <tenant
UUID>`. The client portal read uses a revocable bearer token in its path and no
workspace header. Route-specific permission extensions identify the
permissions stated in the source docs; they are not a substitute for a live
permission test. Money is represented as a decimal string and dates use
`YYYY-MM-DD`. List pagination is generally `limit` 1–100 (default 50) and
`offset`; updates may use `{version, changes}` or flat partial bodies. Stale
versions and business constraints can return 409.

The spec uses flexible response schemas where the source modules return
multiple resource-specific row shapes. It does not infer every SQL column as a
public API field. Resource-specific field validation remains in the server.
Examples for notification drafts show both English and Bangla and use fictional
values. A draft/queued status does not mean a message was delivered. Payment
methods documented here are limited to cash, bank and cheque.

## Route groups

- Legal core: today, needs-date, conflicts, fees, pull-list, clients, generic
  register resources, matter filing and case disposal.
- Portal/privacy: client portal-link creation/list/revocation and public portal
  view.
- Cause list: confirmation queue/decision, date list and Admin-only ingest run.
- Chamber operations: case/client boards, reminders, handler load, next action,
  handover, timeline, checklist and notifications.
- Reports: diary, client history, report generation, file register and parity.
- Billing: quotation, invoice, partial payment, billing summaries and receipt.
- Operations: legal health snapshot.

## Known verification limits

This is a static reference assembled from docs and registered route decorators;
HTTP response schemas and status codes have not been exhaustively checked
against a running server. The health handler's permission comment and handler
implementation should be reconciled by the API owner before production. Review
all operations against the exact deployed commit before publishing externally.
