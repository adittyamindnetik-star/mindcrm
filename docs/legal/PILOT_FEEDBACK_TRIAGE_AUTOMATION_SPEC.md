# Pilot feedback triage automation specification

Proposed internal workflow. No feedback ingestion, messaging or roadmap updates are enabled by this document.

## Intake

Capture a pseudonymous session ID, date, role, workflow, language, issue type, impact, frequency, evidence reference and follow-up consent. Accept only approved fields. Keep contact details in the restricted contact system. Reject attachments and raw client documents. Route suspected disclosure to the security owner privately.

## Triage

1. Normalize whitespace and language tags while preserving the original approved text. Flag possible duplicates by workflow and issue type. A reviewer confirms merges.
2. Score impact and frequency from 1 to 5 using an agreed rubric. Record confidence separately as low, medium or high. Leave unknown values unset.
3. Calculate a proposed priority as impact multiplied by frequency only when both are known. Security and privacy concerns bypass scoring for immediate private review.
4. Draft a backlog item with problem, evidence count, acceptance criteria, owner and dependencies. Mark the draft as pending review. Never promise delivery or publish automatically.
5. Record the review decision, reason and timestamp. Link duplicates to the approved parent while retaining the restricted source reference.

## Controls

Use workspace-scoped permissions and a retention schedule. Do not include names, case references, fees or raw transcripts in the shared backlog. Log decisions without sensitive content. Deduplicate repeated submissions using an intake idempotency key. Review false matches and scoring bias across roles and languages.

## Acceptance

Test duplicate intake, missing scores, Bangla text, revoked consent, cross-workspace denial and security escalation. Verify that a reviewer can override a score with a reason. Check that no external messages or release commitments are created. Measure reviewer agreement and time to triage during the pilot before setting targets.

See [pilot metrics](PILOT_SUCCESS_METRICS_DASHBOARD_SPEC.md). Live automation and measured outcomes remain unverified.
