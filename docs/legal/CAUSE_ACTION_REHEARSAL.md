# Cause-list action rehearsal

The standalone `legal-cause-review.html` defaults to an in-memory fake API. Expand Diary preview to inspect the proposed listed date, court, purpose and note. Confirm and reject require an explicit action. The fake API records decisions and prevents a second decision on the same match.

The preview follows the fields used by the current server's diary insertion. A linked diary entry prevents another simulated insertion. The real server also applies permissions, transaction locking, audit logging and conditional case next-date updates. The preview is advisory and cannot guarantee a live result.

Live mode still requires an explicitly injected authenticated API client. Check the server response and diary after confirmation. An uncertain response requires a refresh and reconciliation before retrying.

Run `node --test backend/tests/legal-cause-rehearsal.test.cjs`. Live authorization, concurrency and browser interactions remain unverified.
