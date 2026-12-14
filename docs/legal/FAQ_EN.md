# MindCRM Legal — advocate FAQ (English)

### Does MindCRM provide legal advice or guarantee an outcome?

No. It records chamber information and helps organize work. Verify facts, court orders, procedure and deadlines with the responsible advocate and official records.

### Are the legal chamber routes all live?

Not yet according to the `CHAMBER_OPS.md` handoff: board, checklist, notification, handler, handover and timeline routes still require registration in `backend/src/main.ts`. Check the target release before training or entering real client information.

### Are the names and cases shown in a trial workspace real?

They are fictional fixture data. Do not contact them or treat those dates, fees, benches or outcomes as real. The seed generator uses `.invalid` email addresses, non-deliverable placeholder phone strings and draft-only messages.

### Does a cause-list match prove that the court has made an order?

No. It is information parsed from a published list. Listings can change and may contain errors. Check the official list and order sheet. Fuzzy matches require a human decision.

### Will hearing, payment or document reminders be sent automatically?

No automatic provider is documented. The chamber module creates an outbox record and a WhatsApp/email/SMS deep link for a staff member to review and send manually. A draft or queued record is not proof of delivery.

### Can every chamber user see fees?

The legal API uses `legal:fees` to gate fee figures. However, a payment-notification privacy review remains open in the chamber module. Until that is fixed and tested in the actual build, restrict payment reminder creation to fee-authorized users and verify the body before sending.

### Can I print a filing-ready legal notice or vakalatnama?

Templates in `backend/templates/legal/` are bilingual drafting aids, not prescribed court forms. Replace placeholders and have an advocate check current law, facts, recipient, service method, dates and court requirements. The vakalatnama file is a checklist, not a vakalatnama.

### Can I import my register from Excel or PDF?

There is no documented legal register importer. Use an approved manual/API process, reconcile the source and destination counts, and do not infer missing case information.

### Does `GET /v1/legal/fees` produce an accounting statement?

No. It reports current operational totals. The data model lacks a payment/receipt ledger and a fee due date; reconcile with the chamber's accounting records.

### What happens when a handler is absent?

The planned handover operation changes the responsible member, records an audit event and can prepare a client notification draft. Confirm route wiring, permissions, next action and draft status. It does not send automatically.

### How do I handle a paper file?

Record the chamber's file number, physical room/cabinet/shelf/locker and status. Confirm the paper folder is physically returned before marking it in place.

### How long should client data be retained?

Follow the chamber's approved legal and organizational retention rules. This project does not set a universal retention period; ask the responsible privacy/legal owner.
