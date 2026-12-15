# Legal v1.1 release execution plan

Draft release plan for owner approval. No release date, production deployment or quality score is committed. The [roadmap](ROADMAP_V1_1_CLIENT_REQUIREMENTS.md) defines proposed scope. Pin the exact integrated revision before measuring readiness.

## Scope and gates

| Gate | Owner | Evidence |
| --- | --- | --- |
| Baseline | Release owner | Record SHA, migration inventory, environment and feature flags |
| Security | Security reviewer | Two-tenant and matter access tests, fee privacy, portal revocation, CSP and invitation review |
| Core UI | Product reviewer | One View, Cases, Diary and Clients acceptance on authenticated staging with EN/BN and keyboard checks |
| Operations | Database and operations owners | Isolated backup restore, migration rehearsal, rollback decision and smoke results |
| Optional integrations | Provider and privacy owners | Separate sandbox, consent and reconciliation evidence for each enabled channel or gateway |
| Pilot | Chamber sponsor | Training sign-off, agreed metrics, issues and go/revise/stop decision |

Matter-level authorization, gateway callbacks and automated notifications require separate implementation and review. Standalone prototypes do not establish production readiness. Keep unapproved features disabled.

## Sequence

1. Freeze a candidate SHA and record included changes, open defects and owners. Review protected-file integration with Muse.
2. Run the backend build and test suite in a clean environment. Run the standalone preview and webhook tests. Review any skipped checks.
3. Rehearse migrations on an isolated restored database. Verify runtime grants, RLS and effective permissions. Record backup checksums and recovery evidence.
4. Run authorized staging smoke checks and browser acceptance. Exercise restricted roles, revoked sessions, failed requests and sensitive exports. Record redacted evidence.
5. Obtain explicit security, operations and chamber sign-off. Block release for unauthorized disclosure, failed recovery or unresolved critical defects.
6. After separate deployment authorization, follow the approved release runbook. Monitor health, errors, queue age and support reports. Record the outcome.

## Rollback

Stop promotion when a gate fails. If the schema remains compatible, use the approved prior application revision. For incompatible changes, pause writes, preserve a backup and rehearse isolated recovery. Reconcile intervening writes before any approved cutover. Verify access controls and pending jobs after recovery.

## Decision record

Candidate {{sha}} · Evidence {{restricted_reference}} · Reviewer {{owner}} · Decision {{go_revise_stop}} · Open issues {{issues}}

No deployment, migration, provider activation or live pilot was performed for this plan.
