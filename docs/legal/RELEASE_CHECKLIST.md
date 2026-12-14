# Legal edition release checklist

## Scope and code review

- [ ] Confirm target branch, exact commit, release owner and change summary.
- [ ] Review protected integration boundaries and verify no unrelated UI/API
      contract changes are included.
- [ ] Generate and manually redact the changelog; ensure it contains no client
      names, secrets or internal incident details.
- [ ] Review OpenAPI route/schema differences against registered routes and
      bilingual examples.
- [ ] Record known limitations and unverified items in release notes.

## Data and security

- [ ] Review migration order; migrations 036/037 remain excluded unless
      individually approved, staged and verified.
- [ ] Take a pre-release backup and record a successful isolated restore.
- [ ] Test tenant isolation, fee privacy, roles, portal revocation, audit access,
      export/deletion procedure and attachment access on the release candidate.
- [ ] Confirm outbound notifications are dry-run unless provider/security/legal
      reviewers explicitly approved real delivery; verify consent and templates.
- [ ] Confirm retention, incident contacts, credential rotation and support
      access are documented.

## Quality and operations

- [ ] Run backend build and test suite on the exact release commit.
- [ ] Run approved E2E, keyboard/accessibility, responsive/print, and API smoke
      checks; attach sanitized evidence.
- [ ] Review query plans and capacity evidence before any 037 index approval.
- [ ] Confirm health check, logs/request IDs, alerts and rollback owner.
- [ ] Set release window/timezone, communications owner and stop/go approvers.
- [ ] Deploy only through the separately approved release workflow.

## Post-deploy

- [ ] Run `deploy/scripts/smoke-test.sh` against the intended target.
- [ ] Check authenticated legal routes with a short-lived test account; verify
      no unexpected fee fields or cross-tenant rows.
- [ ] Confirm cause-list worker status and notification dry-run/live mode.
- [ ] Monitor error rates, response times, database saturation and user reports
      for the agreed observation window.
- [ ] If a critical defect occurs, stop promotion and follow rollback runbook;
      do not reverse schema changes without a migration-specific recovery plan.
- [ ] Record evidence, incidents, decision and follow-up owner.
