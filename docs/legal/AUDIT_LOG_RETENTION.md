# Audit-log retention and privacy controls — draft

Retention duration is **not set** here. Obtain chamber-owner and counsel review
against applicable professional, evidentiary, privacy, tax and contract duties.
This file does not assert a statutory period.

- Restrict `mindcrm.audit_events` readers to named security/admin operators and
  the chamber's approved roles. Log access to the audit store itself where the
  platform supports it.
- Preserve required legal event history; distinguish operational logs from
  legal audit rows and from public cause-list source data.
- Existing audit rows may include `before_data`/`after_data` JSON. Treat them as
  confidential case data. Avoid copying secrets, raw portal tokens, full
  notification bodies or unnecessary fee details into future audit changes.
- Define a policy schedule by event category with start point, hold behavior,
  deletion/anonymization process, backup expiry and approval owner. Set period
  values only after counsel review.
- Prevent application members from editing/deleting audit events. Test grants,
  RLS, backup and restore in the target database.
- On authorized erasure, preserve only the minimum audit evidence required to
  show the request and disposition; counsel must decide whether that record may
  identify the client.
- Review access quarterly or at the chamber-selected cadence; report exceptions
  and suspected tampering through the incident process.

**Unverified:** production audit access matrix, backup retention, immutability,
retention enforcement and deletion behavior have not been validated here.
