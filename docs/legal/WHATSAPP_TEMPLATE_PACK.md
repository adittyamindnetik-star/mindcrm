# WhatsApp Business template approval pack

This pack contains eight draft Meta message-template payloads: hearing, payment, document-request and general service update, each in English and Bangla. They have not been submitted, approved or sent. Every template is marked as a candidate UTILITY classification; Meta assigns/reviews category and status. The general-message copy is especially subject to classification review. Remove or rewrite any copy Meta does not accept rather than relabeling promotional content as utility.

## Submission shape and review
The JSON uses Meta's name, language, category and components fields; each BODY includes positional {{1}} variables and a synthetic example.body_text row. Template names use lowercase letters and underscores. The language values en and bn are candidates; verify the exact locale available for this WABA, especially Bengali, before submitting. Template creation requires the business's Meta account and permission; this repository contains no credentials and does not call Meta.

Sources: Meta for Developers, WhatsApp Business Account message-template API reference (request fields, template components, examples, category/status): https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/ ; WhatsApp Business Messaging Policy (contact only where the person supplied a number/username and granted permission for subsequent messages): https://whatsappbusiness.com/policy/ . Recheck the current documentation and policy before submission.

## Consent and confidentiality
- Obtain and record clear permission to receive the relevant matter updates on WhatsApp; keep the date, source, wording/purpose, recipient number, language and withdrawal status. Do not infer future-message permission from the person merely contacting the chamber.
- Respect opt-outs and do not resume without new valid permission. The pack does not implement a STOP handler or determine consent validity under Bangladesh law; counsel review is required.
- Use the least detail needed. Avoid fee balances, case facts, allegations, attachments and sensitive document descriptions in message previews. Verify the recipient and client preferred channel before sending.
- Confirm data protection, professional-conduct, confidentiality and cross-border processor requirements with Bangladesh counsel and the chamber's data policy.
- Template approval is not client consent and is not proof of delivery. Check returned template status and maintain a per-language approval record in the WABA.

Examples use generic synthetic labels only. Bengali copy and terminology need advocate/editor review. Candidate categories, locale codes, approval, account eligibility and live delivery remain unverified.
