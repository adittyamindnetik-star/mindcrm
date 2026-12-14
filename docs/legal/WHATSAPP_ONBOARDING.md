# WhatsApp Business onboarding guide for a chamber

**Research snapshot:** 14 December 2026. This checklist is not confirmation that an account, provider approval, consent basis or live integration exists. The repository notification adapter defaults to dry-run. Keep that default until the chamber and system owner pass each gate below.

## 1. Choose account and number

1. Decide whether the chamber will use Meta WhatsApp Business Platform Cloud API directly or a disclosed Business Solution Provider. Compare support, account ownership, message cost, setup charges, number migration, data terms and portability.
2. Use a number the chamber controls long term. Confirm it can receive the verification method Meta offers. Keep the legal chamber/business name and public display name consistent with the chamber's identity.
3. A number already used in WhatsApp or WhatsApp Business App may need migration or a supported coexistence flow. Do not delete/re-register it until the account owner confirms the current official process and effect on history.
4. Keep the Meta Business Portfolio, WhatsApp Business Account, app and phone-number ID under chamber-controlled administrators. Add named staff with least privilege; enable MFA and recovery contacts.
5. Store tokens only server-side in a secret store. Never put tokens in browser code, Git, client records, screenshots or logs. Rotate/revoke on departure or suspected compromise.

## 2. Create and approve message templates

Use WhatsApp Manager or the approved API flow to create named templates. Meta decides approval, availability and category. Submit English and Bangla variants separately where supported and correctly selected.

| Purpose | Example variable-safe intent | Local mapping |
|---|---|---|
| Hearing reminder | “Reminder from {{1}}: your appointment is scheduled for {{2}}. Please contact our office if you need assistance.” | hearing + en_US / bn |
| Payment reminder | “A private account update is available from {{1}}. Please contact the office through your usual channel.” | payment + en_US / bn |
| Document request | “Please contact {{1}} about documents requested for your file. Do not send confidential originals in this chat.” | document + en_US / bn |
| General update | “There is an update from {{1}}. Please contact the office to discuss it.” | general + en_US / bn |
| Handover | “Your chamber contact has changed. Please contact {{1}} for assistance.” | handover + en_US / bn |

Keep templates neutral: no allegations, opposing-party names, case strategy, fee balance, privileged material or document links. The examples are not represented as approved. Have an advocate fluent in Bangla review spelling, honorifics, dialect and legal meaning.

For each template record owner, exact approved text, language code, category/status, approval date, provider template name, placeholder order, audience, purpose, opt-in evidence, version and retirement date. Send only for the approved use and intended recipient. Maintain channel preference/consent and an opt-out/suppression path; counsel must confirm legal basis and local obligations.

## 3. Webhook and delivery events

This guide does not enable a backend route. Configure a public HTTPS callback only after an owner implements and tests it:

- Complete Meta's verification challenge using a private verify token; retain it server-side.
- Validate the request signature against the exact raw body with the app secret; reject invalid signatures before parsing.
- Subscribe only to WhatsApp Business Account events needed for statuses and inbound messages.
- Acknowledge promptly, then process asynchronously. Deduplicate event IDs, tolerate repeated/out-of-order statuses, and map provider IDs to one tenant-scoped outbox row.
- Do not log message bodies, phone numbers, tokens, case information or raw payloads. Store minimum status, timestamp, provider reference and failure code needed for reconciliation.
- Add replay/timestamp controls where supported, rate limits, alerting and a dead-letter path. Test forged signatures, duplicate events, unknown message IDs and late delivery events.
- Use a dedicated test account/number and synthetic contacts. Test opt-out, wrong recipient, template rejection and token expiry. No real client messaging during tests.

## 4. Price model and budgeting

Meta pricing depends on recipient market, category and current account/rate-card terms. Read the current official rate card for recipient country, message category and billing currency immediately before approval. Do not rely on an old screenshot or third-party blog.

Budget separately for:

1. Meta charges according to the current applicable rate card and billing rules.
2. A BSP platform/message markup, monthly minimum, onboarding or support fee.
3. Infrastructure, webhook traffic, logs and retention.
4. Currency conversion, bank charges and applicable tax, confirmed with the provider and chamber accountant.

Estimate: expected messages by recipient country/category × current official unit rate + BSP fees + infrastructure + tax/FX. Model low/expected/high volume, cap volume, alert on spend and reconcile invoices with delivery statuses. Bangladesh unit rates and the chamber's tax treatment are **not verified here**.

## 5. Safe enablement gate

Keep MINDCRM_NOTIFICATION_DRY_RUN true until all are checked:

- [ ] Business/WABA/number ownership and recovery contacts are documented.
- [ ] Business verification, permissions and account review are complete.
- [ ] EN and BN template approval/mapping are confirmed in the account.
- [ ] Consent, contact preference, retention and opt-out flow have owner/counsel approval.
- [ ] Fee privacy and sensitive-content review passes.
- [ ] Webhook signature, replay, tenant-scoped reconciliation and idempotency tests pass.
- [ ] Provider-specific retry behavior and duplicate-delivery risk are accepted.
- [ ] Budget ceiling, spend alerts and live-send approver are recorded.
- [ ] Pilot starts with internal recipients and explicit owner sign-off.

## Sources checked

- Meta WhatsApp Business Platform: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- Meta template reference: https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/
- Meta webhook setup: https://developers.facebook.com/docs/graph-api/webhooks/getting-started
- Repository adapter/dry-run limits: docs/legal/NOTIFICATION_PROVIDERS.md

**Unverified:** chamber/WABA existence, number eligibility, coexistence/migration availability, template approval and locale codes, current Bangladesh rate card, BSP charges, consent/legal requirements, webhook route availability and production credentials. Recheck provider docs at activation.