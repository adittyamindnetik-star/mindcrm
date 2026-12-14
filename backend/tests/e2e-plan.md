# Legal edition E2E plan

## Scope and current boundary

`tests/e2e/legal-chamber.spec.cjs` is a Playwright smoke spec for a **disposable
demo/local UI**. It covers role selection, One View, a case drawer, checklist,
take charge, notification composition, diary, reports and CSV import preview.
It deliberately never clicks a WhatsApp/email/SMS send link and cancels the
import preview before confirmation.

The current sign-in and role chips in `backend/trial/legal.html` are demo UI
state, not proof of server authentication or authorization. The local demo
persists a fixture-like workspace in browser storage. Do not run this spec
against production or a chamber containing real data. The chamber API supports
some flows not currently wired to this static UI; API assertions are in
`docs/legal/SECURITY_TESTS.md` and must use disposable tenants.

## Running the UI smoke

Playwright is not a backend dependency in this phase. In a temporary test
environment, install/use `@playwright/test` and Chromium, serve the legal trial
page, then run from `backend/`:

```sh
MINDCRM_LEGAL_E2E_URL=http://127.0.0.1:4173/legal.html npx playwright test -c tests/e2e/playwright.config.cjs
```

`MINDCRM_LEGAL_E2E_URL` must point to the page itself. Use a new browser
context for each run; no credentials are needed. The spec uses fictional
`.invalid` accounts and sends no messages. This run was not executed here
because the Playwright package/browser and a served test page were unavailable.

## Scenario matrix

| Area | Steps | Expected |
|---|---|---|
| Login roles | Select Owner, Junior and Clerk chip; use synthetic `.invalid` email and a test-only password; sign out between roles. | The demo workspace opens and shows the selected role. This is UI behavior only; API authorization must be tested separately. |
| One View | Open One View and inspect the dashboard content. | Overview appears and is navigable. |
| Case drawer | Open Cases and activate the first fixture row. | Drawer opens with case identity, checklist and handler control. Keyboard activation should be tested separately because the current table row may only have a click handler. |
| Checklist | Toggle one existing checkbox and observe the updated row/activity. | The demo state changes; server persistence must be verified through the chamber checklist API in a test tenant. |
| Take charge | Accept the handover prompt with a second fictional team member. | Drawer shows the new handler and activity entry. Verify API audit actor, from/to handler, reason and tenant in the integrated workflow. |
| Notifications | Open the client notification composer. Do not follow external links. | Template text and channel options display; no delivery is claimed by this smoke test. Verify outbox `draft`/`queued` state and permission-gated payment content at API level. |
| Diary | Open Diary and inspect day-list controls. | Date controls and print-day action appear. Verify actual `Asia/Dhaka` date range and API results separately. |
| Reports | Open Reports. | Builder, filters, print and CSV controls appear. Test data scope, fee filtering and spreadsheet formula safety separately. |
| Register import | Load fictional CSV via file chooser; inspect preview; cancel. | Preview opens and remains uncommitted. The protected base UI currently says unknown clients are created automatically and defaults unknown court values; this is a known mismatch with the safer Phase 10 CLI preview. Do not confirm this legacy import in the smoke run. |

## Integration data required for API/security suite

Prepare two disposable tenant UUIDs, owner and non-fee-member tokens for each,
one client/case per tenant, a revoked/active portal-link fixture, and a
uniquely named XSS test record. Keep all fixture names fictional and use
`example.invalid`/`training.invalid` contacts. Never copy real case files or
client phone numbers into a test fixture. Reset the database between mutation
tests and retain only the test audit results needed for debugging.

Test: register import API does not exist as part of this phase; Phase 10 is a
standalone CLI preview, not a commit importer. The report builder CSV test
should be run against a disposable database with formula-like values after the
known export safety gap documented in `SECURITY_TESTS.md` is fixed.
