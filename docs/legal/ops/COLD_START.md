# Incident runbook: slow first response / cold start

1. Note the first request time, route (health or static shell), environment, request ID and response duration. Do not record bearer tokens.
2. Retry the non-mutating health route once after a short wait. Do not repeat writes, payments, imports or notifications to “wake” a service.
3. Check application logs and host status for startup, DNS, database pool or migration errors. A slow response alone does not prove data loss.
4. If a hearing is imminent, use the chamber's verified official court source and offline/paper diary procedure while the service recovers.
5. Escalate persistent latency to the owner with redacted timings. Do not raise resource limits or run migrations without approval.
6. After recovery, confirm the app version and run an approved read-only check. Review failed requests for safe retry before staff resubmit any action.
