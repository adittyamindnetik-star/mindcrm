# Appointments and calendar sync

Design proposal for chamber meetings. This is a specification; no calendar connection or reminder delivery is enabled by this document.

## Records and access

Store workspace ID, appointment ID, optional matter/client reference, organizer, assigned Counsel, attendees, location visibility, status, start/end, IANA time zone, version, and timestamps. Store timed instants in UTC and retain the originating zone. Store all-day events as local dates with an exclusive end date. Default display zone to Asia/Dhaka, with an explicit zone on external invitations. Reject end before start and ambiguous local times until resolved. Keep court hearings in their existing diary workflow; link them read-only to calendar exports unless an authorized diary workflow changes them.

Authorize reads and edits per workspace and matter. Invite only approved recipients. A cancelled appointment retains a minimal audit record. Recurrence is out of scope for the first release; later support requires exceptions and occurrence identity.

## Connections

Start with opt-in, one-way export to a user-selected calendar. Use provider OAuth with the narrowest supported scopes, state validation, PKCE where supported, encrypted token storage and revocation. Never put tokens in URLs or logs. Show connection status and disconnect controls. Export only a generic title by default, with no client name, matter details or attachments. Let authorized users explicitly opt in to richer content after a privacy warning.

For iCalendar export use a stable opaque UID, DTSTAMP, DTSTART, DTEND and increment SEQUENCE on changes. Escape text and fold UTF-8 lines according to RFC 5545. Do not expose a public calendar feed containing confidential data.

## Future two-way sync

Persist provider event ID, connection ID, local version, remote revision and last successful cursor per workspace. Use a durable outbox and deduplicate writes by connection and local event version. Refresh tokens server-side. Treat provider cursors as opaque secrets. Google incremental sync requires a full resync when the token becomes invalid. Microsoft calendar-view delta tracking is scoped to its date range. Stage a resync before replacing mappings, so failure cannot erase local appointments.

Use verified provider notifications as hints to fetch changes. Validate subscription/channel identity and expected resource, renew leases, and poll periodically if notifications fail. Restrict outbound requests to approved provider hosts. Retry transient errors with capped backoff and jitter. Surface disconnected and stale states to the organizer.

Compare local and remote revisions against the last synced version. Apply a change automatically only when the other side is unchanged. When both changed, queue a human resolution with a field comparison. External deletion should cancel the external mirror or request review, never delete a matter or court hearing. Disconnect stops sync and revokes credentials where supported.

## Acceptance checks

Test cross-workspace access denial, time zone conversion, duplicate notifications, stale cursors, provider outages, revoked access, cancellation and concurrent edits. Verify exported content contains no confidential fields by default. Verify reminder jobs against the current event version and consent state before sending.

## Sources and review

Official references checked 15 December 2026

- [Google Calendar synchronization](https://developers.google.com/workspace/calendar/api/guides/sync)
- [Microsoft Graph event delta](https://learn.microsoft.com/en-us/graph/delta-query-events)
- [iCalendar RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html)

Provider scopes, webhook setup and actual tenant behavior require integration testing. No provider credentials or live sync were tested.
