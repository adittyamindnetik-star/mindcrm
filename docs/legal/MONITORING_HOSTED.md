# Hosted Legal uptime and degraded-health monitoring

## Check script
Run `node backend/scripts/check-legal-health.cjs` with `LEGAL_API_BASE_URL`. It probes `GET /v1/legal/health`, times out after 10 seconds by default, emits one secret-free JSON line and exits 0 only for HTTP success plus application status `ok`. Because the health handler is documented as admin or `legal:read`, supply `LEGAL_HEALTH_ACCESS_TOKEN` and `LEGAL_WORKSPACE_ID` from the monitoring secret store when required. Do not expose these variables in command-line history or logs. An external public probe may instead check a public platform health endpoint, but it cannot verify chamber health.

## Alert design (not wired)
- Page on 3 consecutive unreachable/HTTP failures at 1-minute intervals; clear after 2 consecutive successes.
- Warn on 2 consecutive `degraded` snapshots. Include the returned `reasons`, migration level/expected level, cause-list last-finished time and notification counters, while excluding client, case and fee data.
- Escalate if degraded persists for 15 minutes during a scheduled cause-list run or if a queued notification is reported overdue. Alert thresholds are proposed operational defaults, not measured service guarantees.
- Send alerts to the on-call channel using a provider configured outside this repo. Avoid sending health payloads to client-facing notifications.
- Record incident start, scope, reason, mitigation, recovery time and follow-up. Health counters are workspace-scoped for notifications; cause-list fetch status is shared public-source processing state.

The current health contract marks degraded for migration below expected, cause-list no successful run within 36 hours, latest date failed at every bench, terminal notification failures during 24 hours, or queued notices more than 24 hours overdue. Confirm deployed health route permissions and response shape before wiring an external monitor. No alert provider or endpoint is configured here.
