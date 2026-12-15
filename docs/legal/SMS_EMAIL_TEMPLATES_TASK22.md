# SMS and email drafts

The EN/BN draft pack is in `backend/trial/legal-message-templates-task22.json`. It covers hearing, payment, document and general reminders. Subjects and bodies require chamber and language review before use. No message is sent by this pack.

## Review and delivery

Confirm the client's channel consent, preferred language, recipient and opt-out status. Check the hearing date and court against the current record. Confirm outstanding amounts with an authorized finance user. Use an agreed secure channel for documents. Avoid case allegations, sensitive document names and fee amounts in SMS. Do not interpolate untrusted text into HTML email. Escape it at the rendering boundary.

Check SMS encoding and segment cost with the provider using the final rendered message. Bangla characters may increase segment count. Confirm sender registration, applicable provider rules and local requirements with the provider. Email subjects must reject line breaks. Include the chamber's approved contact and opt-out instructions where required. Respect quiet hours and suppress withdrawn consent before enqueue and again before sending. These drafts have no provider approval or delivery guarantee.

Run `node --test backend/tests/legal-message-templates-task22.test.cjs` to check the pack and placeholders.
