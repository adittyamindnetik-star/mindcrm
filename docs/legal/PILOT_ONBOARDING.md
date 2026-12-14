# MindCRM Legal — pilot onboarding checklist

## Before importing or entering cases

- [ ] Name the pilot owner, data controller/organization contact, technical administrator and chamber support contact.
- [ ] Confirm the pilot build, deployment URL, database region, authentication setup, route wiring and backup location. Do not use the trial HTML's local browser store for live client files.
- [ ] Agree which users need register access and which specific users need `legal:fees`; record approvals.
- [ ] Decide a client/case identifier convention, court-system mapping, district spelling, paper-file number scheme, handler list and preferred contact channels.
- [ ] Review data notices, client consent/communications preferences, portal-link process, retention and incident escalation with the chamber's privacy/legal owner.
- [ ] Confirm that the cause-list fetching approach is permitted and explain to users that listings can change and require official confirmation.

## Register preparation / import

- [ ] Export the existing register to a controlled working copy. Restrict it to assigned staff and remove unnecessary personal data from training copies.
- [ ] De-duplicate client names and contact records; preserve source row IDs for reconciliation.
- [ ] Map clients to parties/client profiles, case court systems, party roles, case type, number/year, assigned handler, fee totals, next date, next purpose, next action, file location and status.
- [ ] Keep unknown values blank or mark them for follow-up; do not infer dates, outcomes, legal sections or fee agreements.
- [ ] There is no register CSV/PDF importer in the documented legal layer. Until a reviewed importer exists, use approved API/manual entry procedures and reconcile row counts and totals.
- [ ] Start with a small, non-production sample. Check duplicate case identities and permission-filtered fields before any larger load.
- [ ] Verify every hearing date against the latest court document; identify expired orders and missing documents for manual review.
- [ ] Record import count, rejected rows, corrections, approver and source file location. Remove temporary copies according to the approved retention plan.

## Training

- [ ] Owner: review the board, permissions, fee privacy, handover and report limitations.
- [ ] Junior: maintain handler, next action, checklist and verified case history.
- [ ] Clerk: diary source, physical file checkout/return, document locations and reminder draft/send recording.
- [ ] All users: distinguish a manual diary entry, official cause-list match and fuzzy confirmation; verify against the source and order sheet.
- [ ] Practice a handover, message draft and notification failure with fictional data only. Confirm no message sends automatically.
- [ ] Demonstrate portal-link expiry/revocation and explain bearer-link risk before creating any client link.
- [ ] Test keyboard navigation, mobile screens, A4 register/day list/pull list and client summary output on the deployed build.

## Go-live decision

- [ ] Authentication and membership have been tested for each role.
- [ ] Non-fee users cannot see fees in API results, notifications, client views, printouts or saved exports.
- [ ] Case board, client history, document checklist, file locker, activity timeline and take-charge routes are verified in the actual release; any route still pending is removed from training material.
- [ ] Hearing reminder channels and consent are checked; outbox status matches what was actually sent.
- [ ] Cause-list source notice and disclaimer are visible, and fetch permission/bench configuration have been reviewed.
- [ ] Backup restore drill completed; incident and support contact names confirmed.
- [ ] Pilot owner signs off on remaining limitations, data scope and rollback plan.

## First-week checks

- [ ] Daily: unassigned cases, overdue next actions, missing documents, files marked out/missing, and hearings tomorrow.
- [ ] Daily: validate cause-list matches and inspect failed fetch benches.
- [ ] Weekly: review fees with authorized staff, notification delivery records, portal links, audit events and user access.
- [ ] Capture defects using fictional/redacted references; do not place full case party names or portal tokens in issue reports.
