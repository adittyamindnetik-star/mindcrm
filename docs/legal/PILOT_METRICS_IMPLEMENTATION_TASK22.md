# Pilot metrics implementation specification

Status: proposed instrumentation and reporting. No telemetry is enabled. Agree the pilot window, eligible workspaces and target values with the chamber sponsor before collection.

## Definitions

| Metric | Numerator | Denominator | Source and exclusions |
| --- | --- | --- | --- |
| Case coverage | Active pilot cases with counsel and next action recorded | Active pilot cases | Snapshot of case board at window end; exclude disposed cases |
| Checklist completion | Required checklist items marked received | Required items excluding approved N/A | Case checklist; track excluded N/A separately |
| Hearing review | Listed hearings reviewed by staff before hearing | Listed hearings in window | Confirm queue and review audit; exclude cancelled listings with reason |
| Reminder delivery | Consented reminders with provider-confirmed delivery | Consented reminders submitted to provider | Notification events; count unique message IDs, report failures and pending separately |
| Collection efficiency | Verified receipts allocated to invoices due in window | Invoiced amount due in window | Finance-approved allocations in BDT; report cash/bank/cheque and adjustments separately |
| Staff adoption | Active trained staff with at least one meaningful action | Trained staff eligible during window | Audit action categories; exclude automated actions and suspended members |

Define the window as [start, end) in the workspace timezone. Freeze a snapshot timestamp and record source freshness. A zero denominator produces “not available” with the denominator shown. Never present missing events as zero activity. Capture late corrections with a new snapshot revision.

## Implementation

1. Define a versioned event schema with workspace ID, opaque entity ID, event ID, event type, occurred_at and source. Validate against server-side authorization. Deduplicate by workspace and event ID.
2. Aggregate within each workspace in a scheduled read-only job. Use tenant-scoped queries and existing fee permissions. Record the query version, window, source watermark, exclusions and counts. Do not include names, messages, phone numbers or case notes.
3. Restrict finance metrics to legal:fees users. Suppress small-group staff breakdowns where individuals could be identified. Document the suppression threshold with the sponsor. No cross-workspace comparisons without explicit authorization.
4. Publish aggregate snapshots to an owner-only pilot dashboard. Recompute safely on retry using a unique workspace/window/version key. Alert on stale sources and failed jobs. Retain snapshots for the agreed period and support deletion.
5. Validate against manually counted fictional fixtures and a restricted pilot sample. Review discrepancies with staff before using metrics for a go/revise/stop decision.

## Acceptance

Check timezone boundaries, duplicate events, zero denominators, late events, cancelled hearings, revoked consent, fee privacy and tenant isolation. Display coverage and freshness alongside every rate. Targets and baselines remain unset until the sponsor approves them. Metrics measure the pilot process and do not establish legal accuracy or guaranteed savings.
