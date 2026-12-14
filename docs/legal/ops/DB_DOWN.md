# Incident runbook: database unavailable

1. Record start time in Asia/Dhaka, reporter, environment and correlation/request ID. Do not paste credentials or client data into chat.
2. Check the application health endpoint and the managed database status page from an authorized owner account. Distinguish an API cold start from database connection failure.
3. Pause imports, billing edits and any retry loops. Tell staff to use the chamber-approved paper/temporary log and reconcile it later; do not create a second database.
4. The owner checks connection limits, DNS/network status, provider incident notices, recent migrations and backup age. Do not run a migration or restore against production as a first response.
5. If a restore is required, obtain explicit owner approval, snapshot the current state if available, and rehearse against staging first. Preserve logs and audit evidence.
6. After service returns, verify health, workspace access, fee permission boundaries, one read, and a controlled write/rollback in the approved test workspace. Reconcile interim paper entries.
7. Post a status update, record cause, duration, data-integrity checks and follow-up owner. Counsel/owner decides any client notification.
