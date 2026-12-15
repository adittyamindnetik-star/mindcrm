# Notification automation plan

Proposed workflow for WhatsApp, SMS and email. Keep automated delivery disabled until consent, provider contracts, permissions and operational ownership are approved. The standalone notification provider defaults to dry run. Existing draft links and status fields do not establish delivery.

## Scheduling and consent

1. Generate a candidate from an authorized hearing, document request or other approved event. Bind it to workspace, case/client, event version, channel, language and intended recipient.
2. Check channel-specific consent, opt-out, quiet hours and applicable permissions. Payment messages require fee authorization. Avoid confidential facts in message bodies.
3. Store a durable outbox item with a unique idempotency key for workspace, event version, recipient, channel and kind. Keep the approved template version and consent evidence reference.
4. At dispatch recheck consent, event version, access and quiet hours. Cancel stale or revoked items. If a delay would miss the event, skip and notify staff for review.

## Provider handling

- WhatsApp requires approved templates and the provider's current messaging and consent rules. Map EN/BN variables to the approved template. Confirm template status and sender configuration.
- SMS requires an approved gateway contract, sender ID and opt-out handling. Validate destination format and message segmentation with the chosen provider.
- Email requires an approved SMTP transport with TLS and verified sender configuration. Review bounce handling and suppression.
- Use bounded retries with jitter for transient failures. Record an unknown outcome when a send times out. Query or reconcile with the provider before retrying an uncertain send.
- Authenticate delivery callbacks according to the provider contract. Deduplicate and handle out-of-order events. Do not treat acceptance as delivery. Keep raw tokens and message bodies out of logs.

## Operations and tests

Use a single leased worker per item, recover expired leases and alert on backlog and failures. Record provider references and status transitions without sensitive payloads. Support cancellation and a workspace-level kill switch. Review consent and opt-out evidence before enabling each channel.

Test duplicate jobs, worker restart, opt-out after scheduling, changed dates, quiet hours, provider throttling, forged callbacks, delayed delivery and fee privacy. Dry-run tests must not send messages. Run sandbox tests with approved recipients only after separate authorization.

## References

- [Meta message template reference](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/)
- [Existing consent design](NOTIFICATION_CONSENT_V2.md) and [provider configuration](../../deploy/ENVIRONMENT.md)

Confirm provider-specific webhook and consent requirements before implementation. No messages were sent or delivery guarantees verified.
