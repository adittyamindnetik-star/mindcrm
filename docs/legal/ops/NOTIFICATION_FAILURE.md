# Incident runbook: notification delivery failed

1. Pause automated retries and record provider, channel, template ID, event ID, status code and timestamp. Redact message content, recipient and credentials from diagnostic logs.
2. Confirm the event was approved, consent is granted for that channel, the opt-out list is current, and the recipient was verified. Check quiet hours and the provider's current status page.
3. Check idempotency/delivery status before retrying. Do not send a duplicate hearing or payment reminder simply because a dashboard timed out.
4. Offer the chamber's approved manual contact process only after checking consent and recipient identity. Never include fee detail in a general reminder.
5. Escalate template rejection, account suspension, webhook signature failure or repeated provider errors to the owner. No secret or live-send test belongs in a public channel.
6. Reconcile provider delivery receipts with the event log when service returns, document whether clients need a correction, and close the incident with owner approval.
