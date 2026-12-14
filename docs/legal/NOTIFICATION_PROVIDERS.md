# Notification provider adapter (Phase 8)

`backend/src/notification-provider.ts` defines a transport boundary for the
chamber outbox. The outbox worker is `backend/src/notification-worker.ts`
(CLI `backend/scripts/notify-worker.cjs`, dry-run by default via
`NOTIFY_DRY_RUN`); see `backend/CHAMBER_OPS.md`. No real message was
sent as part of implementation or verification.

## Safety and mode

`MINDCRM_NOTIFICATION_DRY_RUN` defaults to **true**, including when absent or
empty. Values `false`, `0`, or `no` explicitly turn dry-run off. Dry-run returns
only a provider/status result and does not call `fetch` or the injected SMTP
transport. Keep dry-run on in development, demos and initial deployment.
Turning it off is an operational decision and requires valid credentials,
approved provider templates, consent/contact-policy review, rate controls,
monitoring and human acceptance; this module does not perform that rollout.

The adapter never reads credentials from notification rows, logs them, or
returns them in an error. Configure secrets only in the runtime environment or
secret manager. Use an SMTP transport supplied by the host application; this
repository does not add a mail dependency or instantiate a connection.

## Provider interface

Each `NotificationProvider` accepts a typed message and returns `sent` or
`dry_run`, plus an optional provider reference. The channel, kind, language,
recipient, body and subject match the chamber outbox concepts. WhatsApp always
uses an approved template mapping; it never falls back to free-form text.
Template placeholder order is supplied as `templateVariables` and must match
the approved EN/BN template agreed with the WhatsApp account owner. The module
does not invent or submit provider template copy.

| Channel | Configuration | Adapter behavior |
|---|---|---|
| WhatsApp Business Cloud | `WHATSAPP_API_VERSION`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_TEMPLATE_{KIND}_{EN|BN}` | POSTs a template message to the configured Graph API version when explicitly enabled. |
| Generic SMS | `SMS_GATEWAY_URL`, `SMS_GATEWAY_TOKEN`, optional `SMS_SENDER_ID` | POSTs JSON `{to,from,text,language,kind}`. The host must adapt this generic contract to the selected gateway before production. |
| SMTP email | `SMTP_HOST`, `SMTP_PORT`, optional `SMTP_USER` + `SMTP_PASSWORD`, `SMTP_FROM` | Delegates `{from,to,subject,text}` to an injected `SmtpTransport`; credentials and transport construction remain with the host. |

For WhatsApp, set `WHATSAPP_TEMPLATE_HEARING_EN`, `..._HEARING_BN`,
`..._PAYMENT_EN`, `..._PAYMENT_BN`, `..._DOCUMENT_EN`, `..._DOCUMENT_BN`,
`..._GENERAL_EN`, `..._GENERAL_BN`, `..._HANDOVER_EN` and `..._HANDOVER_BN`
to provider-approved names. Missing mappings fail closed. The language codes
are `en_US` and `bn`; confirm the locale/template-language code with the Meta
account before enabling.

## Retries and delivery events

`sendWithRetry` retries only `ProviderError` values marked retryable, up to a
bounded attempt count, with exponential delays capped by `maxMs`. HTTP 408,
429 and 5xx responses are retryable; other HTTP responses stop. The caller
must claim an outbox row once, persist attempt state, and prevent concurrent
workers from sending the same row. A provider may accept a message before a
network timeout, so retrying can duplicate delivery; reconciliation and
provider-specific idempotency must be added by the queue integration.

`parseWhatsAppWebhook` and `parseGenericSmsWebhook` normalize delivery status
payloads. The generic SMS field map must be configured to the selected vendor's
callback format. `parseSmtpDsnEvent` normalizes an already-parsed SMTP delivery
status notification; SMTP acceptance is not proof of inbox delivery.
`verifyHmacSha256` validates a raw-body HMAC-SHA256 signature in constant time.
The future webhook route must verify the signature against the untouched raw
body before parsing, enforce provider-specific timestamp/replay checks, dedupe
provider event IDs and update only the matching tenant-scoped outbox row.
Webhook route, challenge handling, secrets, outbox writes and provider IDs are
not implemented here.

## Verification and limits

Run `node --experimental-strip-types --test tests/notification-provider.test.cjs`
from `backend/`. Tests use fake transports and `.invalid` addresses; they do
not make network calls. Production sending, real vendor payload validation,
provider approvals, consent, delivery callbacks, per-tenant worker claims and
rate limits are unverified. No API contract or protected source file changes
are required for this adapter module itself.
