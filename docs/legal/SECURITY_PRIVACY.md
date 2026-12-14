# MindCRM Legal — security and privacy checklist

Use this checklist with the organization's privacy/security owner. Mark each item with owner, evidence and review date before pilot. A blank item is not an assurance.

## Identity and permissions

- [ ] Require verified authentication and workspace membership for every legal route.
- [ ] Test tenant isolation and RLS under `mindcrm_runtime`, not only as schema owner.
- [ ] Grant `legal:read`/`legal:write` by role and scope; keep `legal:fees` restricted. Review it after role changes and departures.
- [ ] MFA policy, recovery, session lifetime and shared-device sign-out are configured and tested.
- [ ] Keep service credentials, database URLs, auth keys and portal tokens out of source control, logs and browser storage.

## Fee privacy

- [ ] Test case/client board API responses for a member without `legal:fees`.
- [ ] Test filters, search, exports, saved reports, email/SMS/WhatsApp message bodies and client portal output for the same member.
- [ ] Verify payment reminders cannot disclose `fee_due` unless the caller is authorized. **Open code-review item at base `e06a407`: the chamber notification template can interpolate `board.fee_due`; the protected `backend/src/chamber.ts` must be reviewed/fixed before allowing non-fee users to create payment notifications.**
- [ ] Check that the local trial UI/demo data is not mistaken for access-controlled live data.

## Client portal and communications

- [ ] Portal tokens are random, hashed at rest, returned once and never included in logs/analytics.
- [ ] Confirm expiry, revocation, rate limiting, generic failure responses and minimum portal fields.
- [ ] Treat every active URL as a bearer credential; provide client instructions and a revocation path.
- [ ] Record channel preference and lawful basis/consent before contact. Review recipient, language and template before sending.
- [ ] Outbox `draft` is not sent; `queued` is not proof of delivery. The documented module provides manual app deep links, not an automated provider.
- [ ] Remove client names and sensitive facts from logs, test fixtures and support tickets.

## Audit, files and retention

- [ ] Verify audit events cover case changes, checklist, handover, notification status and portal-link revocation; restrict log readers.
- [ ] No credentials or raw tokens in `before_data`, `after_data`, `provider_ref` or error strings.
- [ ] Legal documents and paper file locations follow a chamber-approved classification; private docs are limited to owner/Admin as documented.
- [ ] Define backup encryption, access review, tested restore, deletion and retention periods with counsel/organization policy.
- [ ] If external object storage is enabled, test private ACLs, object deletion and backup restore separately from database metadata.
- [ ] Define lost device, compromised portal link, wrong-recipient message and unauthorized disclosure response steps.

## Cause-list source and data quality

- [ ] Review the Supreme Court website's terms and robots policy; obtain written permission if required before commercial automated fetching.
- [ ] Minimize party-name retention in parser caches/logs; restrict cache and job access.
- [ ] Keep source URL, fetched time, raw entry and match tier. Require human review for fuzzy matches.
- [ ] Publish the non-affiliation/change/error disclaimer wherever a match is shown; never present a cause-list entry as an order.
- [ ] Check active vacations, supplementary lists, updated listings and order sheets manually.

## Bangla name matching

- [ ] Verify English transliteration, Bengali spelling variants, punctuation, vowel signs and combining marks with a realistic consented test set.
- [ ] **Open code-review item at base `e06a407`: `normalizeName` uses `\p{L}` and `\p{N}` but does not preserve Unicode combining marks (`\p{M}`), which can alter Bengali spellings and cause conflict-search false negatives.** The implementation file is protected in this task; resolve and add a passing regression test before relying on Bangla conflict search.
