# Chamber data retention policy — draft for counsel and owner review

**Status: proposed operational policy, not legal advice.** No statutory
retention period is asserted here. The chamber owner and Bangladesh counsel
must determine applicable professional, court, privacy, tax, limitation,
contract and evidence obligations for the actual matter types and hosting
arrangement before setting retention durations.

## Principles

- Keep only information needed for chamber work and approved recordkeeping.
- Set a retention schedule by data class, record status, client instructions,
  matter type and any legal hold. Record the approved duration and owner in the
  chamber's policy register; do not use an undocumented default.
- A legal hold suspends routine deletion for the scoped records until authorized
  release. Restrict hold details to approved personnel.
- Deletion covers application rows, file storage, exports, previews, local
  devices and backups. Backup copies may persist until the documented rotation
  expires; report this limitation instead of promising immediate erasure.
- Keep deletion evidence minimal: request/reference, authorization, scope,
  systems checked, completion/exception and date. Avoid copying deleted client
  content into the audit entry.

## Data classes and policy owner

| Class | Examples | Proposed handling (duration must be approved) |
|---|---|---|
| Client identity/contact | Party, profile, addresses, contact channels | Retain while an active chamber relationship or approved record duty exists; owner/counsel set period. |
| Matter and case records | Parties, pleadings references, hearing diary, orders, notes | Retain per chamber/counsel-approved matter schedule and legal holds. |
| Financial records | Quotations, invoices, partial payments, receipts | Fee data remains restricted; counsel/accounting owner sets separate period and access. Supported payment methods are cash, bank and cheque. |
| Documents and attachments | Metadata, external links, physical file references, stored objects | Apply per-document classification; include object storage, replicas and backup copies. |
| Notifications and consent | Draft/outbox, recipient, delivery status, consent record | Keep only what is needed to evidence instructions/delivery and resolve disputes; define short operational retention plus approved evidence period. |
| Audit events | Actor, action, entity, before/after JSON, timestamps | Restrict access; set a period with counsel and security owner; avoid logging secrets. Existing before/after payloads can contain personal data. |
| Exports and previews | CSV/JSON extracts | Keep encrypted and access-limited only through reconciliation; delete temporary copies after the documented review window. |
| Backups | Database and object storage | Set rotation, encryption, restore-test and expiry; include expiry in deletion response. |

## Review cadence and exceptions

Review this schedule at pilot onboarding, after a data incident, when a new
provider/storage path is enabled, and at the interval chosen by counsel. Record
policy version, approver and review date. If a client request conflicts with a
hold or chamber duty, pause deletion and obtain counsel's direction.
