# Pilot success metrics dashboard specification

Proposed dashboard for a time-limited chamber pilot. No metrics have been collected and no targets are assumed. The owner agrees definitions, baseline, review period and thresholds before use.

## Views

| Measure | Definition | Evidence |
| --- | --- | --- |
| Case completeness | Running pilot cases with required fields and a next action / running pilot cases | Verified case register |
| Hearing verification | Reviewed hearing entries / entries due for review in the period | Source-linked review records |
| Checklist completion | Received required items / applicable required items | Case checklist, excluding approved not-applicable items |
| Handover coverage | Handover events with reason and new assignee / handover events | Audit events |
| Training completion | Staff completing agreed exercises / enrolled pilot staff | Training record |
| Issue resolution | Issues resolved in the period / issues opened in the period | Support register, with carry-over shown separately |
| Task time | Median elapsed time for an agreed fictional workflow | Consented timed exercises, with sample size |

Define the pilot workspace, date range, timezone and inclusion rules for every measure. Display numerator, denominator, sample size, freshness and missing data. Show unavailable when the denominator is zero. Distinguish measured results from staff-reported feedback.

## Access and privacy

Limit the dashboard to authorized workspace reviewers. Aggregate counts and avoid names, matter text, fee values and message bodies. Suppress small groups where individuals could be identified. Use separate fee permissions for any future financial metrics. Do not collect unnecessary click telemetry.

## Review

Compare against the agreed baseline and record changes in scope, data quality and sample size. Review weekly or at the agreed cadence. Record owner decisions and follow-up actions. Avoid claiming causation from a small pilot.

## Acceptance

Test calculations on fictional fixtures, zero denominators, date boundaries, duplicate events, revoked access and cross-workspace denial. Verify totals against source records and confirm export permissions. Approve definitions with the chamber owner before enabling collection.

No live dashboard, telemetry pipeline or pilot result is established by this specification.
