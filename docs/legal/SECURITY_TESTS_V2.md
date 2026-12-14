# Executable security review specs v2

Run static/source-backed and helper-backed checks with:

```sh
node --test backend/tests/security/legal-security.spec.cjs
```

Coverage checks tenant RLS declarations and tenant-bound chamber queries; fee
field stripping and `legal:fees`; portal token hashing, expiry and revocation;
the existing UI escape primitive with an XSS-shaped name; formula-like CSV
values; export omission of portal token hashes; and the configured 429 response.

These are fast regression specifications, not a penetration test or live
database proof. Before a pilot, run separate staging tests with two tenants
(cross-tenant read/write and import), owner/junior fee permissions, expired and
revoked portal links, adversarial HTML/quotes/Unicode in names and notes, CSV
opened in the target spreadsheet apps, and rate-limit behavior behind the
chosen proxy and across multiple processes. The current limiter is in-memory
per process; distributed rate limits and proxy trust need a deployment review.
Record evidence and app/database versions; never use client data in fixtures.
