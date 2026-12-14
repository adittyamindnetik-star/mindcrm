# MindCRM Legal — chamber user guide

## Availability note

The legal register API and migrations are documented in `backend/LEGAL.md`; cause-list ingest/API is documented in `backend/CAUSE_LIST.md`. The chamber operations module and schema are documented in `backend/CHAMBER_OPS.md`. That handoff explicitly says the chamber routes are not yet registered in `backend/src/main.ts`; the route list below describes the intended interface, not a promise that those URLs are live. Confirm route wiring and permissions in the target build before using live client information. The current trial HTML keeps a local `mindlegal` browser store and is not an authenticated production client.

## Owner / supervising advocate

1. **Set up the workspace.** Have an administrator provision named team members and least-privilege roles. Grant `legal:read` and `legal:write` only to team members who need them. Keep `legal:fees` restricted to the owner or an explicitly approved finance role.
2. **Review the case board.** The planned chamber board is `GET /v1/legal/board`; its data model brings together client, handler, next hearing, paper-file location, checklist counts, next action and fee figures. Fee columns are permission-gated in the API module. Do not treat this endpoint as available until registered in the API controller.
3. **Assign responsibility.** Set the case handler (`responsible_id`) when opening or reviewing a file. Set a concrete `next_action` and `next_action_due`; unassigned or overdue work should be reviewed in the daily chamber meeting.
4. **Take charge / hand over.** The planned `POST /v1/legal/cases/:id/handover` records the prior and new handler, reason, and audit event. It creates a client message as a draft; it does not send automatically. Verify the returned handler, next action and client-notification draft before closing the old task.
5. **Review fees and reports.** `GET /v1/legal/fees` is restricted to `legal:fees`. Amounts are current operational totals, not a trust ledger or accrual statement; aging is based on case creation because the model has no fee-due date. The current docs do not define a dedicated legal report-generation endpoint. Reconcile amounts against the chamber's accounting records before sharing any report.
6. **Review security and retention.** Revoke portal links when no longer needed, review audit access, and make retention decisions with counsel and client obligations. A portal URL is a bearer secret: anyone holding an active URL can view that client's limited portal record until revocation or expiry.

## Junior advocate

1. Open the case register and verify court system, case type, case number/year, party names, client, side represented, handler, bench and next date against the source file.
2. Review the case timeline before action. The planned timeline endpoint combines audit events, notifications, diary entries and checklist changes; it depends on chamber routes being wired. Do not infer that an event is a court order unless the signed order or official record is in the file.
3. Keep the checklist current. The default checklist is Vakalatnama, pleading/petition copy, client identity document, supporting annexures, court-fee receipt and previous order. Add case-specific items, mark received only after checking the item, and link it to a document record where available.
4. Enter a next action and due date after every material review. Use the court's exact purpose wording where known. Cause-list matches can be exact, connected or fuzzy; fuzzy items require human confirmation, and every listed date must be checked against the official publication and order sheet.
5. Draft a client update only from verified facts. Keep privileged analysis in the chamber's approved private record. Do not put sensitive details in a general notification or a public portal link.

## Clerk / chamber assistant

1. **Diary.** Enter hearing dates, times and purpose only from a court notice, cause list or order sheet. Mark manual entries as manual. A date in a cause list can change; confirm on the day and keep the source URL/reference in the file.
2. **Paper files.** Use the chamber's own numbering convention for `file_no`; record the physical place (room, cabinet, shelf or locker) and status (`in_place`, `out`, `missing`). A digital label is not proof that the paper file was returned.
3. **Documents.** Add title, document type, case/client and paper location or approved document link. Use the private-document setting for owner-only materials. Uploading and retention of legal documents is not a feature guaranteed by the legal register alone.
4. **Notifications.** Review client contact preference and recipient before preparing a hearing, payment or document message. The chamber module creates a draft/outbox row and a WhatsApp, email or SMS deep link. Staff must review the wording, open the correct app and send it themselves; the current handoff does not include automatic provider delivery.
5. **Payment reminders.** Do not send an amount unless the owner confirms the figure and the message flow has been approved for fee privacy. Payment records in the current model are maintained totals, not a receipt ledger.
6. **Handover.** When a handler is absent, ask an authorized advocate to reassign the case. Record the reason, next action and due date. Do not send the client handover draft until the advocate approves it.

## Current legal APIs referenced

The register endpoints documented in `backend/LEGAL.md` include clients, matters, cases, diary, orders, paper files, documents, conflicts, pull list, fees, portal links and portal reads. Cause-list endpoints documented in `backend/CAUSE_LIST.md` include the fuzzy confirm queue, confirm/reject, listed-today and an Admin-only ingest run. Chamber board, checklist, notifications, handover and timeline routes are listed in `backend/CHAMBER_OPS.md` as an integration step; verify they are registered before calling them.

## Court-date and client-communication cautions

- The 2026 reference calendar is not a limitation calculator. Confirm the specific court/bench calendar and latest notice.
- The chamber reminders endpoint covers hearings, orders, missing documents, payments and next actions according to the backend handoff. Only hearing reminders have a documented idempotent queue helper. Verify what is actually wired before scheduling.
- No result, judgment, deadline or client-facing status is guaranteed by a reminder or cause-list match. Verify source documents.
- Training data is fictional. Never send sample notification bodies or load fictional names as real client history.
