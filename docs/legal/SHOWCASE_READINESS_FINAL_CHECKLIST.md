# Final showcase readiness checklist

Use this gate before a chamber showcase. The owner records evidence for the exact build and environment. An unchecked item remains open. This document does not authorize deployment or use of real client data.

## Build and access

- [ ] Pin release SHA, staging URL and workspace. Confirm no production data is connected.
- [ ] Verify login, session expiry, workspace selection and role changes with separate fictional accounts.
- [ ] Test two-tenant isolation and restricted fee access through direct API requests, reports, notifications and portal responses.
- [ ] Review Admin bypass and actual legal permission grants. Resolve permission provisioning gaps.
- [ ] Verify portal link scope, expiry and revocation. Do not expose private documents or raw links in the presentation.
- [ ] Confirm actual CSP headers and browser behavior for login, scripts, styles and keyboard actions. Resolve blocking violations.

## Demonstration

- [ ] Verify One View, case detail, diary source, conflict review, checklist, handover and report filters on the pinned build.
- [ ] Reconcile fictional billing using cash, bank or cheque. Keep gateway and AI features clearly labeled as proposals.
- [ ] Keep notifications in dry run. Check consent and recipient controls without sending.
- [ ] Test light/dark, EN/BN, mobile and print views. Check focus, errors and long text.
- [ ] Rehearse the [ten-minute talk track](SHOWCASE_TALK_TRACK_10_MIN_EN_BN.md). Prepare redacted offline screenshots and a fallback explanation.

## Operations

- [ ] Run the [hosted smoke checks](HOSTED_SMOKE_TEST_SPEC.md) with an approved test workspace and record skipped checks.
- [ ] Verify backup and isolated restore evidence, rollback owner and support contacts.
- [ ] Confirm provider sandbox status separately. No live payment or message sending is authorized by this checklist.
- [ ] Agree pilot success definitions and review owner using the [metrics specification](PILOT_SUCCESS_METRICS_DASHBOARD_SPEC.md).
- [ ] Record open risks, exceptions and decision. Obtain owner approval for the exact showcase scope.

## Decision record

Release SHA — {{sha}}
Environment — {{environment}}
Reviewer — {{reviewer}}
Evidence location — {{restricted_evidence_ref}}
Decision — {{go_revise_stop}}
Open issues and owner — {{issues}}

Stop if tenant isolation, fee privacy or access revocation fails. If an optional integration is unverified, omit the live demonstration and describe its proposed status accurately. No hosted or browser checks were run by this checklist.
