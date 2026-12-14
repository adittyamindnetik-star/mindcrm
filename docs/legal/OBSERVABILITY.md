# Legal edition observability and operations

`backend/src/observability.ts` is a standalone helper module. It is **not wired**
to the protected HTTP entry point, route handlers, provider clients, or a metrics
endpoint. Adopt it only through a reviewed integration that preserves the
redaction and access boundaries below.

## Structured logging contract

Each record has an ISO timestamp, severity, bounded event name, and only
allow-listed low-risk context fields: component, operation, error category/code,
HTTP status, duration, attempt, outcome, provider, count and request ID. The
logger discards arbitrary keys such as names, phone/email, case identifiers,
notes, tokens and fee amounts. It does not serialize error messages or stack
traces. Do not pass secrets or personal information in event names or allowed
string fields. Store logs with restricted operator access and an approved
retention period.

`createRequestId` accepts only a short safe character set for inbound
correlation IDs; invalid values are replaced. If integrated into an HTTP layer,
return the generated ID in a response header and include it in logs for that
request. Request IDs are correlation values, not authentication credentials.

The error taxonomy uses stable codes for database, authentication, validation,
provider, upstream and rate-limit faults. Unrecognized errors map to
`unknown/UNCLASSIFIED`; operators should diagnose via bounded telemetry and
protected tracing, not by adding raw request bodies or client data to logs.

## Aggregate counters

The registry currently exposes only `cause_list_runs`, `notifications`, and
`billing_events`. It has no tenant, client, case, provider-recipient or fee
labels. Integrators must define exactly which terminal events increment each
counter and avoid counting retry attempts as additional completed work. No
Prometheus/OpenTelemetry exporter or persistence is included.

## Initial alert proposals — unverified

These are starting thresholds for discussion, not measured service-level
objectives. Tune against pilot volume and acceptable delay:

| Signal | Proposed alert | Severity | Verification |
|---|---|---|---|
| Cause-list run failures | 3 failures in 15 minutes | Warning | Unverified; no production baseline |
| Notification provider failures | 5 failures in 5 minutes | Warning | Unverified; provider not wired |
| Billing persistence failure | Any failure | Critical | Unverified; requires tested billing telemetry |
| Health/readiness failures | 3 consecutive failed checks | Critical | Proposed; host health check is not workflow validation |

Do not alert using client identifiers or fee amounts. An alert should include
an event type, time window and request ID when available, not record content.

## Incident playbook

1. **Triage:** acknowledge the alert, record time, release/commit, request IDs,
   affected system and error category. Exclude client names, case facts, contact
   information and fees from the incident channel.
2. **Contain:** for suspected disclosure, wrong-recipient notification or
   cross-tenant access, stop the implicated workflow/provider and restrict
   access. Do not bulk-delete evidence or retry notifications.
3. **Verify:** compare aggregate counters and protected platform logs; reproduce
   with fictional data or an isolated test workspace. Check tenant boundaries,
   `legal:fees`, and whether dry-run mode remained enabled.
4. **Recover:** use the deployment rollback procedure for code-only changes. For
   database changes, take a protected snapshot and obtain database-owner review;
   do not apply a universal reverse migration.
5. **Communicate:** notify the chamber owner through its approved channel. Follow
   the organization's counsel/privacy escalation process for any suspected
   disclosure; no statutory notification timeframe is asserted here.
6. **Close:** record the cause, impact, corrective owner, verification evidence
   and remaining unknowns. Remove temporary diagnostic exports under the
   approved retention policy.

Before pilot, assign alert ownership, on-call path, log retention, backup
restoration evidence, provider incident contacts and escalation authority.
