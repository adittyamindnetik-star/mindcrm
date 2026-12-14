# Static UI and print audit — MindCRM Legal

**Scope:** static review only of `backend/trial/legal.html` at base commit `e06a407c94de3310a24470ba5fee6a258d8f0c28` (blob `0237b77be737f011f2348f6ae98e7a63963e0694`). The file was not edited. No browser, assistive-technology, screen-reader, print-driver or live API test was performed. Line numbers below refer to that exact revision.

## Findings

### A-01 — High: default workspace presents invented chamber records as live data

**Evidence:** `seed()` installs named clients, case references, fees, orders, tasks and an activity history without a visible fixture banner (lines 87–120); the app uses that data when local storage is empty (line 123). Several records use real-looking local mobile numbers and emails.

**Risk:** A pilot user can mistake fictional parties, dates, legal references or fees for client records, or open a message composer against them.

**Exact fix:** Add a persistent, high-contrast “FICTIONAL TRAINING DATA” banner and test-only environment gate; use reserved, non-deliverable phone/email values; prevent message actions while fixture mode is active. Do not silently seed these rows in a live workspace.

### A-02 — High: live register data is cached unencrypted in browser local storage

**Evidence:** `DB` loads from `localStorage` under `mindlegal` (line 123); `save()` serializes the full DB back to the same origin storage (line 132). `connectApi()` replaces client/case/matter/order arrays with API results and then calls `save()` (lines 302–315). This can persist names, contact information, case parties and local fee fields beyond the active session; there is no user-bound cache purge in this file.

**Risk:** Any later user of the same browser profile/origin can inspect the records through the app or developer tools. Browser storage is not protected by the API's request-time permission check.

**Exact fix:** Keep live case data server-backed and avoid persisting it in `localStorage`; if offline caching is a product requirement, define encryption, device/session ownership, expiry, explicit logout clearing, shared-device behavior and recovery before enabling it. Never persist access tokens or portal bearer links.

### A-03 — High: conflict-check “no match” is incomplete and can be misread as clearance

**Evidence:** `conflict()` searches only `DB.clients`, case party strings and matter opposite-party strings (lines 273–278). It does not call the documented `GET /v1/legal/conflicts?q=` endpoint, which also checks other parties and opposite advocates. `connectApi()` fetches only clients, cases, matters and orders (lines 302–315), and requests a single `limit=100` page.

**Risk:** A “No matches found” result can be a false negative because the local cache is incomplete, paginated, stale or missing a source category. It must not be treated as a conflict clearance.

**Exact fix:** Call the server conflict endpoint, display its searched-source scope and risk level, paginate the underlying data as required, and show an explicit unavailable/error state when the server check fails. Keep a human conflict review before intake; label results as a name-based screen, not identity proof.

### A-04 — High: fee values are rendered without an authorization check in the page

**Evidence:** The case register shows “Due” for every row (lines 155–160); reports calculate and display fee totals for all locally loaded cases and clients (lines 260–267); the case drawer prints agreed, received and due amounts (lines 371–372). These render paths contain no capability check. The label “owner-private” is informational only.

**Risk:** Local/demo data or a cached API response may reveal fees to a person who lacks `legal:fees`. CSS or a label cannot enforce authorization.

**Exact fix:** Add a server-derived fee capability to the authenticated view model and omit fee DOM, totals, notification content and exports when false. Verify that the API strips fields before any client cache. Do not accept a client-side role flag as authorization.

### A-05 — High: import invents client contact data and defaults unknown courts

**Evidence:** CSV preview silently maps any unknown `court` value to `judge_court` and fills missing fields with generic case values (lines 420–426). `confirmImport()` creates an unrecognized client with `nasrin@example.com` and a WhatsApp preference (line 435), then imports cases without duplicate or date validation (lines 433–439).

**Risk:** A bad or incomplete CSV can become a misclassified case with a fabricated contact address, later used by reminders. Duplicate cases can be created without a clear reconciliation report.

**Exact fix:** Preserve unknown court values as blocking validation errors; require explicit field mapping and client resolution; leave absent phone/email/contact preference null; check duplicate register keys; validate dates, status and required party fields; show row-level errors and a final accepted/rejected count before commit.

### A-06 — High: board, checklist, handover, activity and reminder actions are local-only

**Evidence:** `connectApi()` loads only four legal resources and does not fetch the chamber board, checklist, paper files, notifications or timeline (lines 302–315). The handler, checklist and next-action helpers mutate `DB` and log to the browser store (lines 441–456); notification activity is likewise appended locally (lines 476–480). The case board is populated from `seed()` or local storage.

**Risk:** Users may see apparent “one view,” “take charge,” checklist or activity changes that other team members and the server never receive. This is especially risky for a handover or filing task.

**Exact fix:** Wire the UI to the verified chamber API routes, use server responses as the source of truth, show unsaved/error/conflict state, and refresh timeline data after writes. Until the routes are integrated, label these controls as local prototype behavior and prohibit operational use.

### A-07 — High: activity log records “sent” when the user only opens a messaging app

**Evidence:** The WhatsApp, email and SMS links call `logNotify()` on click (lines 471–474); `logNotify()` writes a notification and activity action beginning “Sent” immediately (lines 476–480). The page itself says the link opens the user's app, so it cannot know whether a send occurred.

**Risk:** A client file can claim a reminder was sent when the user cancelled, edited or failed to send it. This can mislead staff reviewing the timeline.

**Exact fix:** Log the action as “message link opened” at click time. Add an explicit “Mark sent” step after staff confirms sending, or rely on a provider delivery callback where one exists. Store delivery state, actor, time and provider reference separately; never equate link-open with delivery.

### A-08 — Medium: date calculations mix UTC and the browser's local timezone

**Evidence:** `todayISO()` reads the UTC date (line 81), while `addDays()`, `fmt()` and `isWeekend()` construct browser-local dates (lines 82–83 and 320). The intended chamber timezone is `Asia/Dhaka`.

**Risk:** Around midnight or when a user travels/uses a browser configured outside Bangladesh, “today,” reminder windows, weekend warnings and displayed dates can disagree.

**Exact fix:** Use a single `Asia/Dhaka` date-only helper for “today,” and perform date arithmetic on ISO calendar components or UTC date-only objects. Format date-only values explicitly in the same timezone; test boundaries near 00:00 Dhaka and Friday/Saturday in a different browser timezone.

### A-09 — Medium: interactive rows and overlay drawer lack accessible interaction semantics

**Evidence:** Case rows use `onclick` on `<tr>` without a focus target or keyboard handler (line 155). The navigation buttons and icon-only bell/theme controls have no `aria-current`/accessible labels (lines 65–72 and 153). The case drawer is an `<aside>` inside a visible overlay rather than a labelled modal dialog with focus containment/restoration (line 77; opened at lines 353–354). CSS removes native outlines from fields and substitutes focus effects only on some controls (lines 22 and 44).

**Risk:** Keyboard-only and screen-reader users may not discover, open or close records reliably, and focus may move behind the drawer. Icon-only controls may be announced ambiguously.

**Exact fix:** Make the case identifier a real link/button or add keyboard-operable semantics to the row; add accessible names, `aria-current="page"` and pressed states; expose the drawer as a labelled modal with `aria-modal`, focus trap, Escape handling and focus restoration; apply a consistent high-contrast `:focus-visible` indicator and test both themes.

### A-10 — Medium: print rules do not define A4 or printable document boundaries

**Evidence:** The only print rule hides the sidebar, buttons, search, tabs and drawer, and removes main padding (line 61). There is no `@page` size/margin, print-only letterhead, repeated table header, page-break handling or selection of a named print sheet. The client summary exists only inside the drawer, which print hides (lines 353–379).

**Risk:** Case registers and diary/pull-list pages rely on browser defaults and can split rows or include unrelated dashboard content. A client summary cannot be printed from the drawer.

**Exact fix:** Add dedicated `.print-sheet` wrappers and print actions for register, diary day list, paper pull list and client summary; use `@page { size: A4; margin: … }`, repeat `<thead>`, avoid row breaks, hide interactive controls and include a chamber letterhead/address placeholder plus generated-on date. Gate fee fields in print output using the same server capability as the screen.

### A-11 — Medium: report and one-view totals are calculated from the local cache

**Evidence:** The “One View” and “Reports” render from `DB` (including fee totals) rather than a dedicated server report response (lines 164 onward and 260–267). `connectApi()` fetches up to 100 rows per four resources only (lines 306–315). The legal backend docs do not define a dedicated legal report builder.

**Risk:** Counts and totals can be stale, incomplete or based on fixture data, despite appearing authoritative.

**Exact fix:** Use paginated server query/report endpoints with a visible as-of time and source scope; distinguish current operational fee totals from accounting statements; handle permission errors and truncated results. Add a legal report API only through the authorized integration owner.

### A-12 — Medium: cause-list and vacation warnings are disconnected from verified sources

**Evidence:** The page has a locally editable `DB.holidays` list (lines 320–324) but no Court Lists route in `PAGES` (line 135) and no cause-list endpoint call in `connectApi()` (lines 302–315). The warning therefore cannot show current official matches or automatically reflect the sourced calendar data.

**Risk:** Users may mistake a manually added holiday or local diary date for an official listing/closure.

**Exact fix:** Add the cause-list confirm/listed-today UI only after API integration; show match tier, fetched timestamp, official source link and the disclaimer in `CAUSE_LIST.md`. Keep holidays marked as manual/unverified until court-specific source confirmation; never compute limitation dates from them.

## A4 print recommendations by output

| Output | Recommended print content and behavior |
|---|---|
| Case register | A4 landscape when all columns are required; chamber name/address/contact placeholder, filter/as-of date, page numbers, repeated table header, readable 9–10 pt text, no action buttons, no truncated case/party names, fee columns only for authorized users. Add a footer that identifies the output as an internal register. |
| Diary / day list | A4 portrait per day or short date range; each date as a section with court/bench, exact purpose, source/status, time, client/case reference and a checkbox for attendance/file readiness. Keep each hearing row together across page breaks. Print a reminder to verify the latest official list/order sheet. |
| Paper pull list | A4 portrait, sorted/grouped by physical shelf/locker, with file number, case reference, court, hearing date, current file status and return checkbox. Include “pulled by / returned by / time” blanks and keep each file row together. Exclude client fees and sensitive notes. |
| Client summary | A4 portrait, one client per sheet; client identity/contact, linked case/matter list, handler, next verified date/purpose, approved next action, missing-document checklist and last-updated timestamp. Include only fields the client is permitted to see; omit internal notes, conflict data, staff activity and fee details unless explicitly authorized. Mark source/as-of date and “summary only; court order controls.” |

## Verification status

Static findings were located from source text and line references only. Exact visual contrast, screen-reader announcements, keyboard focus order, mobile overflow, print pagination and interaction behavior remain unverified until tested against the deployed browser build.
