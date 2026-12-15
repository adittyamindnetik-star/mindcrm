# Cause-list confirm queue

Open `backend/trial/legal-cause-review.html` over a local HTTP server to view the in-memory fictional example. It makes no API requests in this mode. The page is standalone and is not linked from the existing legal page.

## Review flow

1. Refresh the pending queue and inspect the chamber case, listed case, date, courtroom, reason and source link.
2. Open the official source when available. Check party names and the actual listing before deciding.
3. Confirm or reject explicitly. The live confirm endpoint may create a diary entry. Check the diary after confirmation.
4. Refresh after a conflict or uncertain response. Check the server record before retrying a decision.

The live host may inject `window.MINDCRM_CAUSE_REVIEW = {api}` before the script loads, where `api.request` is the authenticated Legal API client. Server authorization controls reads and decisions. This prototype has not been tested against a live workspace. The server determines the matching result and diary behavior.

Run `node --test backend/tests/legal-cause-review.test.cjs` from the repository root. Keyboard and screen-reader behavior require browser testing.
