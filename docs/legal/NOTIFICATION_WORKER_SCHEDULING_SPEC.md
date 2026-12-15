# Notification worker scheduling specification

Proposed worker for WhatsApp, SMS and email. No worker is started by this document. The existing standalone provider defaults to dry run. Enable a channel only after owner, consent and provider approval.

## Schedule and identity

Store an outbox item with workspace, event ID and version, recipient reference, channel, language, template version, consent reference, scheduled UTC instant, attempt count and state. Keep the source timezone for display. Use Asia/Dhaka only when it is the configured workspace zone. Enforce a unique key for workspace, event version, recipient, channel and kind.

Generate hearing reminders from verified diary entries. Compute the requested local delivery window, then convert to UTC. Recheck cancellation, changed dates, quiet hours and opt-out at dispatch. Cancel obsolete versions. If the next allowed window misses the event, skip and flag for staff review.

## Worker lifecycle

1. Claim due items with a bounded lease and transactional locking. Separate workspaces and enforce the sending permission. Do not hold a database transaction open during provider calls.
2. In dry run, record a simulated result without contacting a provider. In live mode, map approved templates and minimal variables to the selected adapter.
3. Record provider reference and accepted status. Authenticate callbacks using the provider-specific contract. Deduplicate events and tolerate out-of-order delivery updates.
4. Retry only confirmed transient failures with capped exponential backoff and jitter. A timeout after submission is an unknown outcome. Reconcile before retrying to prevent duplicate messages.
5. Recover expired leases, bound attempts and move terminal failures to a review queue. Provide cancellation and a workspace kill switch.

## Channel controls

- WhatsApp requires approved templates and current provider messaging rules. Validate language and variable mapping.
- SMS requires a gateway-approved sender and destination format. Review segmentation, opt-out and delivery receipts.
- Email requires approved SMTP TLS configuration, sender authentication and bounce suppression.
- Never log raw tokens, full recipients or message bodies. Restrict operational reports to authorized staff.

## Acceptance and operations

Test duplicate scheduling, simultaneous workers, restart after send, opt-out after scheduling, rescheduling, quiet hours, throttling and forged callbacks. Track queue age, failures, suppressed items and uncertain sends with no client details. Define alert thresholds with the operator before activation.

Review [consent design](NOTIFICATION_CONSENT_V2.md) and [automation plan](NOTIFICATION_AUTOMATION_PLAN.md). Provider delivery, webhook verification and scheduling remain unverified in a live environment.
