# Incident runbook: cause-list retrieval or matching failed

1. Record court/source URL, target date, run ID, last successful fetch and observed error. Store only source metadata and redacted diagnostics.
2. Check whether the official page is reachable and whether its layout or publication time changed. Respect robots/published access terms and use polite, bounded retries.
3. Mark the run as failed or stale; do not convert a failed fetch into “no cases found”. Preserve the chamber diary and perform a manual check against the official list.
4. Compare a small authorized sample to the official list. Require human review for ambiguous name/number matches; do not auto-change a hearing date from an unconfirmed candidate.
5. Escalate parser changes for review. Keep before/after snapshots without client secrets; update the source mapping only after a second reviewer checks it.
6. Once repaired, rerun within rate limits, review changed rows, and reconcile with staff notes. Record any client reminders that need correction.
