# MindCRM Legal demo day checklist and fallback

Purpose: run a calm, privacy-safe product showcase using a staging workspace and fictional data. This checklist does not promise uptime or offline operation. Confirm the exact host, release, browser and allowed demo features before inviting attendees.

## Two days before

- [ ] Confirm owner, presenter, technical operator, room/network, meeting link and attendee roles.
- [ ] Confirm deployed commit/release, base URL, health endpoint and service status; test once from outside the developer network.
- [ ] Use a dedicated staging workspace populated only with fictional names, dates, cases and contact details. Search for accidental real data in tables, filenames, browser autofill and notifications.
- [ ] Create a short route: client → case → handler/next action → hearing diary → document checklist/file location → report. Use only verified functions.
- [ ] Test role-specific screens, fee visibility, logout, browser refresh and unsupported navigation.
- [ ] Put notifications in dry-run/manual mode. Do not send WhatsApp, SMS or email during the showcase.
- [ ] Prepare the demo outline, timed transitions, masked screenshots and a recorded walkthrough using the same synthetic data.
- [ ] Save a local fallback bundle: approved screenshots/PDF or video plus a short slide deck. Verify it opens without internet and contains no private data.
- [ ] Prepare a separate local app/data fallback only if it has been built, reviewed, tested offline and contains synthetic data. Do not assume a cloud-connected HTML file will work offline.
- [ ] Check laptop power, charger, external display adapter, browser zoom/captions and accessibility needs.

## One hour before

- [ ] Connect to intended network; test DNS, sign-in and a representative page. Keep an approved mobile hotspot ready where available.
- [ ] Load the app and key routes to warm the free web service; verify a fresh session still works.
- [ ] Check hosting/database dashboard limits, status and recent logs without showing secrets or client records.
- [ ] Confirm seed records reset to known state; close unrelated tabs and password managers.
- [ ] Put backup presentation/video in local storage, not just a cloud drive. Test playback with Wi-Fi off.
- [ ] Tell attendees the demo uses fictional records and that the live system depends on internet/hosting.

## 15-minute preflight

- [ ] Start with health check, sign in as the presenter role and confirm demo data.
- [ ] Verify no notification queue will send automatically.
- [ ] Confirm the fallback file is one click away and local.
- [ ] Record a named go/no-go decision. If security, data quality or service access is questionable, switch to fallback.

## Live demo sequence (10–15 minutes)

1. Explain scope and boundaries; do not claim legal advice, government affiliation, integration, uptime or security certification.
2. Show a fictional client and case lookup; verify court/reference before opening.
3. Show handler, next action and diary entry, then checklist/file-location view.
4. Show one role/privacy check without exposing fees to an unauthorized role.
5. Show reports/export only with synthetic records and explain dry-run messages.
6. Take questions; record asks separately from commitments.

## Failure and fallback playbook

| Failure | Immediate action | Continue with |
|---|---|---|
| Internet unavailable | Stop live login/API retry loops; do not use an unapproved network. | Offline local screenshots/PDF/video/deck. Use verbal flow only if suitable. |
| Host app cold-start or unavailable | State plainly that live access is unavailable; retry once after checking status. Do not spend the session troubleshooting. | Recorded walkthrough or screenshots; note the interruption for the issue log. |
| Database/provider unreachable | Do not switch a production database or paste credentials. | Synthetic screenshots/recording; explain that live data is not being shown. |
| Wrong data/real personal data appears | Stop screen share immediately, close the record, notify the demo owner, preserve minimal incident details and follow privacy incident process. | Resume only with cleared synthetic fallback, if the owner approves. |
| Presenter account/role failure | Stop repeated authentication attempts; call technical operator via private channel. | Switch to pre-cleared presenter recording; do not borrow another user's login. |
| Display/browser failure | Keep credentials hidden; change to tested local playback or PDF. | Continue Q&A and feedback capture. |
| Notification accidentally queued | Stop sender/worker immediately and notify operator; verify provider delivery state before any client communication. | Continue with static mockup; investigate after session. |

Do not show raw logs, admin consoles, database pages, secrets, real contact details or unredacted client data. Do not claim an offline mode unless the exact build and all necessary services have been tested without internet.

## After the session

- [ ] Sign out of all demo roles; clear shared-device downloads and browser artifacts according to policy.
- [ ] Verify demo workspace still contains only fictional data and clear any temporary uploads.
- [ ] Confirm no real messages were sent and clean up any queued draft/notification records as approved.
- [ ] Save sanitized feedback, objections and follow-up owner/date.
- [ ] Log outages, cold starts and defects with timestamp, release and impact; no client data in ticket.
- [ ] Review recording/screenshots before sharing; obtain permission from attendees before publishing.
- [ ] Restore staging to known synthetic baseline.

**Unverified:** actual host status, offline behavior, account recovery, hosting/database capacity, release-specific screens and networking. Run the preflight against the actual demonstration environment; this document is not evidence of a successful rehearsal.