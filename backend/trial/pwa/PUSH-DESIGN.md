# Push notification design — proposal only

This note describes a future hearing-alert flow. It is not implemented by the
PWA pack: no subscription API, VAPID keypair, push worker, scheduler or send
provider is configured here.

## Subscription and key handling

1. A signed-in user chooses to enable hearing alerts; the UI states the
   supported alert scope and explains how to revoke permission.
2. The browser requests notification permission only after that user action,
   registers the service worker, and calls `PushManager.subscribe()` with the
   public VAPID key.
3. The authenticated API stores the subscription endpoint, public key and
   auth secret encrypted or otherwise access-controlled, keyed to tenant and
   member. Do not store subscription material in local storage or logs.
4. A user can list/revoke their subscriptions. On provider `404`/`410`, remove
   the dead subscription. Enforce tenant isolation and per-member ownership.
5. Keep the VAPID private key in the server secret manager, never in the
   manifest, browser bundle, database seed or logs. Rotate using a migration
   plan that allows old subscriptions to be re-established.

## Evening hearing alert flow

1. A scheduled job in `Asia/Dhaka` queries tomorrow's hearing reminders for
   tenant-scoped, authorized cases. Only send to opted-in members/clients whose
   communication settings allow this alert; `tell_client` and consent rules
   need explicit product/legal review before client delivery.
2. Deduplicate by tenant + case + hearing date + recipient + channel. Confirm
   the cause-list match is exact or staff-confirmed; never push a fuzzy
   unconfirmed match as a court listing.
3. Minimize the push body: generic “A chamber reminder is ready” with a
   protected app deep link. Avoid party names, case details, fees and sensitive
   matter text on a locked screen.
4. Queue the notification; enforce tenant and recipient rate limits. Record
   queued/sent/failed and provider reference with an audit event. Retry only
   transient errors with bounded backoff and idempotent claims.
5. The worker displays a generic notification on `push`, handles click by
   opening the authenticated app route, and handles revocation/expiration.
   A push is a reminder only; the official court list and order sheet remain
   the source of hearing truth.

## Decisions required before implementation

- Whether alerts go to chamber staff, clients, or both; consent and opt-out
  controls for each recipient class.
- Which cases qualify, how `tell_client`, cause-list confirmation and manual
  diary dates interact, and what “evening” means per tenant.
- Key ownership/rotation, storage encryption, event retention, retry and
  dead-letter policy, tenant-level quotas, and delivery audit fields.
- Privacy review for lock-screen content and cross-device/account behavior.

No subscription or delivery behavior has been verified; push support varies
by browser, OS and permission state.
