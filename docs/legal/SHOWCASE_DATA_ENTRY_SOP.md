# Chamber showcase-day data entry SOP

Purpose: provide a consistent, reversible demonstration dataset and prevent accidental entry or exposure of real chamber information. This SOP is for a showcase, not an approved production import.

## Roles

| Role | Showcase responsibility | Boundary |
|---|---|---|
| Demo owner / chamber advocate | Approves the fictional scenario, court labels, legal terminology and what is safe to show. | Does not improvise legal claims or put real client details into the demo. |
| Data-entry clerk (one named typist) | Enters prepared synthetic client, case, diary, checklist and file-location records. Uses the approved field sheet. | Does not decide uncertain facts or create case associations from memory. |
| Independent verifier (junior advocate or second clerk) | Checks each critical field against the approved fictional scenario sheet and signs the count/reconciliation sheet. | Must not verify their own entries. |
| Technical operator / backup custodian | Confirms demo mode, access, export/restore, screen privacy and network; manages protected backup copies. | Does not collect credentials or view production client information. |
| Presenter | Uses only verified records and approved route; pauses if anything unexpected appears. | No live notifications, real client lookup or unreviewed screenshots. |

For a small team, the advocate may also verify; the person entering data should still not be the sole approver. Assign each name and backup before the event.

## Before the showcase

1. Confirm that the environment is staging and identify the commit, base URL and workspace. Verify no production database or credentials are connected.
2. Prefer a prepared, synthetic dataset marked with fictional labels and reserved example contacts. Do not use actual case numbers plus real party names, even if a matter is public.
3. If interactive entry is necessary, prepare a paper/CSV scenario sheet with one synthetic client, one case, one matter, one upcoming hearing, one task/next action, one checklist and one file location. Cross-reference the intended IDs.
4. Use neutral test contacts only; no WhatsApp, SMS or email is sent. Keep the notification provider in dry-run/manual mode.
5. Create a baseline backup/export and run a restore/preview check before opening the demo. Confirm the export has only synthetic records and no tokens.
6. Set the screen to the presenter role; close unrelated browser tabs, autofill, downloads and chat; hide fee fields unless deliberately demonstrating an authorized synthetic fee role.
7. Assign a verifier and agree the stop phrase/action for mistaken real data, wrong-client association, or unexpected role access.

## Entry and verification order

1. **Client:** enter fictional display/legal name, type and test contact only if needed. Verify spelling and unique ID.
2. **Matter:** associate the client; enter a short fictional intake label, opposing party as synthetic, and status. Verify the conflict-check demo uses fictional search terms.
3. **Case:** enter court system, case type, number/year, party roles, handler and status from the scenario sheet. Keep date values in ISO format in the staging sheet and confirm the displayed local date.
4. **Next action and diary:** add the next action, due date, hearing date, court and purpose from the approved scenario. The verifier checks both the case association and calendar day.
5. **Documents and file:** add only placeholder checklist items and a fictional paper-file/locker code. Do not upload real files or scans.
6. **Fee/payment demonstration:** if required, use a fictional fee case and test a partial receipt through cash, bank or cheque only. Verify an unauthorized role cannot see fee details.
7. **Reminder:** prepare a draft or dry-run preview with the test contact and safe text. Confirm no external sender is enabled.
8. Compare created record counts with the scenario sheet. The verifier signs completion before the presenter starts.

## Backup cadence for showcase records

- **Before entry:** export/backup a clean known-good synthetic baseline.
- **After initial scenario creation:** save a second versioned copy and confirm a preview/restore is readable.
- **Every 30 minutes during live editing, and after each major demo block:** capture a new version if records changed; note timestamp, operator and record counts.
- **At the end:** export final synthetic state, validate it, record checksum/size, then restore staging to the approved clean baseline if required.
- Keep copies encrypted, access-limited and outside the repository/public download folder. Do not share backup keys in the same folder.
- If this showcase uses the local trial UI, test its workspace export/import flow in advance. A browser localStorage export is not a verified database backup. If connected to an API, use the approved server backup process too; never depend on browser localStorage to recover server writes.

For a real pilot, the chamber must approve the retention period, encrypted storage location, access owner, second-copy location and deletion process before the first record is entered. A showcase cadence does not replace provider backups or a restore drill.

## Stop and recovery

Stop entry and screen share if any real person/case appears, a wrong client is linked, fee data is exposed, a message may send, or the app appears connected to production. Notify demo owner/operator privately. Do not delete evidence or continue using the affected export. Switch to the pre-approved synthetic fallback only after the owner clears it.

After the event, sign out, clear temporary files as policy allows, verify no external messages went out, archive sanitized feedback, restore/reset the demo dataset and log defects with no personal data.

**Unverified:** actual environment separation, export/import behavior, automatic backup schedule, API synchronization, restore result, permissions and staffing. Rehearse this SOP against the selected staging release.