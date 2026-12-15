# MindCRM Legal handover index

Branch `legal/deep-build-17` · Documentation inventory at `1afd7b5f37596266d571a93492287d21fa0f2561`, before this index was added. No merge or deployment was performed.

## Start here

- [v1.1 requirements and acceptance gates](ROADMAP_V1_1_CLIENT_REQUIREMENTS.md)
- [Hosted release notes](RELEASE_NOTES_V1_0_HOSTED_EN_BN.md) and [deployment runbook](HOSTED_DEPLOYMENT_RUNBOOK_V2.md)
- [SQL and RLS verification](LEGAL_SQL_RLS_VERIFICATION.md), [portal security tests](CLIENT_DASHBOARD_SECURITY_TEST_SPEC.md) and [backup/restore](HOSTED_BACKUP_RESTORE_RUNBOOK.md)
- [Showcase talk track](SHOWCASE_TALK_TRACK_10_MIN_EN_BN.md), [hosted data entry](CHAMBER_DATA_ENTRY_HOSTED_SOP_V2.md) and [pilot training](CHAMBER_PILOT_TRAINING_DAY_1_7_EN_BN.md)
- [Client FAQ](CLIENT_PORTAL_FAQ_EN_BN.md), [pricing proposal](PRICING_PROPOSAL_TEMPLATE_EN_BN.md) and [public comparison](sales/COMPETITOR_SHEET.md)

## Task 17 handover

| Phase | Commit | Review |
| --- | --- | --- |
| 109 | `fde3266ad291b672c1fbb4e93e0a50634af38a12` | Bilingual ten-minute presentation |
| 110 | `8e8e8637051c67f5d31bd7c82dcfa362ddeb6086` | Hosted entry and independent verification |
| 111 | `9a8590fbcf9c5329be29061f13502434ec79dfa3` | Portal FAQ |
| 112 | `77d6fb9c7c64d631654cbacb2275756f124e3495` | Pricing proposal placeholders |
| 113 | `1afd7b5f37596266d571a93492287d21fa0f2561` | Public competitor comparison |
| 114 | This commit | Handover index |

## Review gates

Muse should review the exact release SHA, protected-file diff, staging smoke evidence, tenant isolation, fee privacy, portal revocation, TLS and backup restoration before any release. The expanded HR, gateway, calendar, expense and AI designs require separate implementation and approval. No live integrations were tested for this handover. Pricing and support terms remain unapproved until agreed.

## Document inventory

The inventory below lists repository Markdown documents and legal JSON/YAML reference files observed in the base tree and subsequent changes. It excludes this index itself. Historical handovers and draft specifications may describe older states. Verify the current code and release evidence before relying on them.

### (repository root)

- [README.md](../../README.md)

### backend

- [AFTERNOON_TRIAL_CHECKLIST.md](../../backend/AFTERNOON_TRIAL_CHECKLIST.md)
- [ARCHITECTURE.md](../../backend/ARCHITECTURE.md)
- [AUTOMATION.md](../../backend/AUTOMATION.md)
- [CASE_BRIEF.md](../../backend/CASE_BRIEF.md)
- [CAUSE_LIST.md](../../backend/CAUSE_LIST.md)
- [CHAMBER_OPS.md](../../backend/CHAMBER_OPS.md)
- [DEVELOPMENT_STATUS.md](../../backend/DEVELOPMENT_STATUS.md)
- [FREE_HOSTING.md](../../backend/FREE_HOSTING.md)
- [LEGAL.md](../../backend/LEGAL.md)
- [LEGAL_BILLING.md](../../backend/LEGAL_BILLING.md)
- [LEGAL_LOGIC.md](../../backend/LEGAL_LOGIC.md)
- [LEGAL_REPORTS.md](../../backend/LEGAL_REPORTS.md)
- [OBJECT_STORAGE.md](../../backend/OBJECT_STORAGE.md)
- [OPTIONAL_SERVICES.md](../../backend/OPTIONAL_SERVICES.md)
- [PLATFORM_ADMIN.md](../../backend/PLATFORM_ADMIN.md)
- [SUBSCRIPTION.md](../../backend/SUBSCRIPTION.md)
- [TEST_PLAN.md](../../backend/TEST_PLAN.md)
- [TRIAL_SETUP.md](../../backend/TRIAL_SETUP.md)
- [V10_RELEASE_NOTES.md](../../backend/V10_RELEASE_NOTES.md)
- [V7_RELEASE_NOTES.md](../../backend/V7_RELEASE_NOTES.md)
- [V8_RELEASE_NOTES.md](../../backend/V8_RELEASE_NOTES.md)
- [V9_RELEASE_NOTES.md](../../backend/V9_RELEASE_NOTES.md)

### backend/data

- [COURT_REFERENCE_V2.md](../../backend/data/COURT_REFERENCE_V2.md)
- [README.md](../../backend/data/README.md)

### backend/scripts

- [REGISTER_IMPORT.md](../../backend/scripts/REGISTER_IMPORT.md)
- [SEED_CHAMBER.md](../../backend/scripts/SEED_CHAMBER.md)
- [SEED_CHAMBER_V2.md](../../backend/scripts/SEED_CHAMBER_V2.md)
- [SMOKE_LEGAL_API.md](../../backend/scripts/SMOKE_LEGAL_API.md)

### backend/templates/legal

- [README.md](../../backend/templates/legal/README.md)

### backend/templates/legal/v2

- [README.md](../../backend/templates/legal/v2/README.md)

### backend/tests

- [e2e-plan.md](../../backend/tests/e2e-plan.md)

### backend/trial/pwa-v2

- [PWA_V2.md](../../backend/trial/pwa-v2/PWA_V2.md)

### backend/trial/pwa

- [PUSH-DESIGN.md](../../backend/trial/pwa/PUSH-DESIGN.md)
- [README.md](../../backend/trial/pwa/README.md)

### deploy

- [ENVIRONMENT.md](../../deploy/ENVIRONMENT.md)
- [ROLLBACK.md](../../deploy/ROLLBACK.md)

### docs/legal

- [A11Y_PATCH_SPEC.md](A11Y_PATCH_SPEC.md)
- [ACCESSIBILITY_AUDIT.md](ACCESSIBILITY_AUDIT.md)
- [AI_FILE_SUMMARY_DESIGN.md](AI_FILE_SUMMARY_DESIGN.md)
- [AI_FILE_SUMMARY_TEMPLATES_EN_BN.md](AI_FILE_SUMMARY_TEMPLATES_EN_BN.md)
- [AI_SUMMARY_EVALUATION.md](AI_SUMMARY_EVALUATION.md)
- [API_CLIENT.md](API_CLIENT.md)
- [API_CONTRACT_TESTS.md](API_CONTRACT_TESTS.md)
- [API_REFERENCE.md](API_REFERENCE.md)
- [APPOINTMENTS_CALENDAR_SYNC.md](APPOINTMENTS_CALENDAR_SYNC.md)
- [APPOINTMENT_REMINDERS_EN_BN.md](APPOINTMENT_REMINDERS_EN_BN.md)
- [ARCHIVE_RETENTION_DIGITIZATION.md](ARCHIVE_RETENTION_DIGITIZATION.md)
- [ARCHIVE_SEARCH_INDEX_DESIGN.md](ARCHIVE_SEARCH_INDEX_DESIGN.md)
- [AUDIT.md](AUDIT.md)
- [AUDIT_LOG_RETENTION.md](AUDIT_LOG_RETENTION.md)
- [AUTH_SESSION_ADAPTER.md](AUTH_SESSION_ADAPTER.md)
- [BACKUP_REHEARSAL.md](BACKUP_REHEARSAL.md)
- [BANGLA_INVOICE_PDF.md](BANGLA_INVOICE_PDF.md)
- [BANGLA_TERMINOLOGY_REVIEW.md](BANGLA_TERMINOLOGY_REVIEW.md)
- [BD_PAYROLL_LEAVE_RESEARCH.md](BD_PAYROLL_LEAVE_RESEARCH.md)
- [BENCH_LABEL_REFRESH.md](BENCH_LABEL_REFRESH.md)
- [BILLING_PDF_PREVIEW.md](BILLING_PDF_PREVIEW.md)
- [CAUSE_ACTION_REHEARSAL.md](CAUSE_ACTION_REHEARSAL.md)
- [CAUSE_LIST_COMPLIANCE.md](CAUSE_LIST_COMPLIANCE.md)
- [CAUSE_REVIEW_PREVIEW.md](CAUSE_REVIEW_PREVIEW.md)
- [CHAMBER_DATA_ENTRY_HOSTED_SOP_V2.md](CHAMBER_DATA_ENTRY_HOSTED_SOP_V2.md)
- [CHAMBER_PILOT_TRAINING_DAY_1_7_EN_BN.md](CHAMBER_PILOT_TRAINING_DAY_1_7_EN_BN.md)
- [CHANGELOG_DRAFT_TASK10.md](CHANGELOG_DRAFT_TASK10.md)
- [CLICK_DETAIL_AUDIT.md](CLICK_DETAIL_AUDIT.md)
- [CLIENT_DASHBOARD_ONBOARDING_EN_BN.md](CLIENT_DASHBOARD_ONBOARDING_EN_BN.md)
- [CLIENT_DASHBOARD_SECURITY_TEST_SPEC.md](CLIENT_DASHBOARD_SECURITY_TEST_SPEC.md)
- [CLIENT_EXPENSE_HR_MODELS.md](CLIENT_EXPENSE_HR_MODELS.md)
- [CLIENT_PORTAL_FAQ_EN_BN.md](CLIENT_PORTAL_FAQ_EN_BN.md)
- [CLIENT_PORTAL_GATEWAY_DESIGN.md](CLIENT_PORTAL_GATEWAY_DESIGN.md)
- [COMPETITOR_WATCH_LEXFLOW.md](COMPETITOR_WATCH_LEXFLOW.md)
- [CONSENT_TEMPLATES.md](CONSENT_TEMPLATES.md)
- [COUNSEL_EXPENSE_REPORTING_EN_BN.md](COUNSEL_EXPENSE_REPORTING_EN_BN.md)
- [COUNSEL_TERMINOLOGY_SWEEP.md](COUNSEL_TERMINOLOGY_SWEEP.md)
- [DATA_QUALITY_RULES.md](DATA_QUALITY_RULES.md)
- [DATA_RETENTION.md](DATA_RETENTION.md)
- [DELETE_CHAMBER.md](DELETE_CHAMBER.md)
- [DEMO_DAY_CHECKLIST.md](DEMO_DAY_CHECKLIST.md)
- [DEPLOYMENT_RUNBOOK.md](DEPLOYMENT_RUNBOOK.md)
- [EDITION_SYSTEM.md](EDITION_SYSTEM.md)
- [EXPORT_MY_DATA.md](EXPORT_MY_DATA.md)
- [FAQ_BN.md](FAQ_BN.md)
- [FAQ_EN.md](FAQ_EN.md)
- [FEATURE_FLAGS.md](FEATURE_FLAGS.md)
- [FEEDBACK_TRIAGE.md](FEEDBACK_TRIAGE.md)
- [FREE_TIER_SECURITY_CHECKLIST.md](FREE_TIER_SECURITY_CHECKLIST.md)
- [GATEWAY_PAYMENT_FAQ_EN_BN.md](GATEWAY_PAYMENT_FAQ_EN_BN.md)
- [GATEWAY_SANDBOX_INTEGRATION_PLAN.md](GATEWAY_SANDBOX_INTEGRATION_PLAN.md)
- [HANDOVER_TASK10.md](HANDOVER_TASK10.md)
- [HANDOVER_TASK11.md](HANDOVER_TASK11.md)
- [HOSTED_AUTH_UI.md](HOSTED_AUTH_UI.md)
- [HOSTED_BACKUP_RESTORE_RUNBOOK.md](HOSTED_BACKUP_RESTORE_RUNBOOK.md)
- [HOSTED_DATA_SYNC.md](HOSTED_DATA_SYNC.md)
- [HOSTED_DEPLOYMENT_RUNBOOK_V2.md](HOSTED_DEPLOYMENT_RUNBOOK_V2.md)
- [HOSTED_SMOKE_TEST_SPEC.md](HOSTED_SMOKE_TEST_SPEC.md)
- [HOSTED_USER_MANUAL_EN_BN.md](HOSTED_USER_MANUAL_EN_BN.md)
- [HOSTING_DECISION.md](HOSTING_DECISION.md)
- [HR_USER_MANUAL_EN_BN.md](HR_USER_MANUAL_EN_BN.md)
- [I18N_BN.md](I18N_BN.md)
- [I18N_BN_V2_REVIEW.md](I18N_BN_V2_REVIEW.md)
- [IMPORT_REHEARSAL.md](IMPORT_REHEARSAL.md)
- [IMPORT_V2.md](IMPORT_V2.md)
- [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md)
- [LEAVE_POLICY_TEMPLATES_EN_BN.md](LEAVE_POLICY_TEMPLATES_EN_BN.md)
- [LEGAL_SQL_RLS_VERIFICATION.md](LEGAL_SQL_RLS_VERIFICATION.md)
- [LOGIN_UI_VISUAL_QA_SPEC.md](LOGIN_UI_VISUAL_QA_SPEC.md)
- [MEETINGS_DEADLINES_ARCHIVE_EN_BN.md](MEETINGS_DEADLINES_ARCHIVE_EN_BN.md)
- [MIGRATION.md](MIGRATION.md)
- [MONITORING_HOSTED.md](MONITORING_HOSTED.md)
- [NEON_RENDER_FREE_TIER_RUNBOOK.md](NEON_RENDER_FREE_TIER_RUNBOOK.md)
- [NOTIFICATION_CONSENT_V2.md](NOTIFICATION_CONSENT_V2.md)
- [NOTIFICATION_PROVIDERS.md](NOTIFICATION_PROVIDERS.md)
- [OBSERVABILITY.md](OBSERVABILITY.md)
- [PAYMENT_GATEWAY_RESEARCH_BD.md](PAYMENT_GATEWAY_RESEARCH_BD.md)
- [PERFORMANCE.md](PERFORMANCE.md)
- [PERFORMANCE_BUDGET.md](PERFORMANCE_BUDGET.md)
- [PILOT_AGREEMENT_EN_BN.md](PILOT_AGREEMENT_EN_BN.md)
- [PILOT_ONBOARDING.md](PILOT_ONBOARDING.md)
- [PILOT_PROPOSAL_V2_EN_BN.md](PILOT_PROPOSAL_V2_EN_BN.md)
- [POST_PILOT_30_60_90.md](POST_PILOT_30_60_90.md)
- [PREVIEW_API_UI.md](PREVIEW_API_UI.md)
- [PREVIEW_DIRECTORY.md](PREVIEW_DIRECTORY.md)
- [PREVIEW_IMPORT.md](PREVIEW_IMPORT.md)
- [PREVIEW_PWA.md](PREVIEW_PWA.md)
- [PRICING_PAGE_COPY.md](PRICING_PAGE_COPY.md)
- [PRICING_PROPOSAL_TEMPLATE_EN_BN.md](PRICING_PROPOSAL_TEMPLATE_EN_BN.md)
- [PROVISION_CHAMBER.md](PROVISION_CHAMBER.md)
- [REGISTER_PHOTO_TO_CSV.md](REGISTER_PHOTO_TO_CSV.md)
- [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md)
- [RELEASE_ENGINEERING.md](RELEASE_ENGINEERING.md)
- [RELEASE_NOTES_V1_0_HOSTED_EN_BN.md](RELEASE_NOTES_V1_0_HOSTED_EN_BN.md)
- [RELEASE_NOTES_V1_LEGAL_EN_BN.md](RELEASE_NOTES_V1_LEGAL_EN_BN.md)
- [REPORT_METRICS_V2.md](REPORT_METRICS_V2.md)
- [ROADMAP_2027.md](ROADMAP_2027.md)
- [ROADMAP_V1_1_CLIENT_REQUIREMENTS.md](ROADMAP_V1_1_CLIENT_REQUIREMENTS.md)
- [SCHEDULING.md](SCHEDULING.md)
- [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md)
- [SECURITY_TESTS.md](SECURITY_TESTS.md)
- [SECURITY_TESTS_V2.md](SECURITY_TESTS_V2.md)
- [SHOWCASE_DATA_ENTRY_SOP.md](SHOWCASE_DATA_ENTRY_SOP.md)
- [SHOWCASE_FEEDBACK_TEMPLATE.md](SHOWCASE_FEEDBACK_TEMPLATE.md)
- [SHOWCASE_FEEDBACK_V2_EN_BN.md](SHOWCASE_FEEDBACK_V2_EN_BN.md)
- [SHOWCASE_TALK_TRACK_10_MIN_EN_BN.md](SHOWCASE_TALK_TRACK_10_MIN_EN_BN.md)
- [SUPPORT_PLAYBOOK.md](SUPPORT_PLAYBOOK.md)
- [SUPPORT_SLA_ESCALATION_TEMPLATES.md](SUPPORT_SLA_ESCALATION_TEMPLATES.md)
- [UI_TO_API_WIRING_PLAN.md](UI_TO_API_WIRING_PLAN.md)
- [USER_MANUAL.md](USER_MANUAL.md)
- [WHATSAPP_ONBOARDING.md](WHATSAPP_ONBOARDING.md)
- [WHATSAPP_TEMPLATE_PACK.md](WHATSAPP_TEMPLATE_PACK.md)
- [ai-summary-evaluation-v1.json](ai-summary-evaluation-v1.json)
- [counsel-terminology-inventory.json](counsel-terminology-inventory.json)
- [openapi.yaml](openapi.yaml)

### docs/legal/help

- [01-getting-started.md](help/01-getting-started.md)
- [02-one-view.md](help/02-one-view.md)
- [03-case-register.md](help/03-case-register.md)
- [04-diary.md](help/04-diary.md)
- [05-conflict-check.md](help/05-conflict-check.md)
- [06-billing.md](help/06-billing.md)
- [07-notifications.md](help/07-notifications.md)
- [08-take-charge.md](help/08-take-charge.md)
- [09-reports.md](help/09-reports.md)
- [10-import.md](help/10-import.md)
- [11-roles-privacy.md](help/11-roles-privacy.md)
- [12-cause-list.md](help/12-cause-list.md)
- [13-client-page.md](help/13-client-page.md)
- [14-files-checklist.md](help/14-files-checklist.md)
- [15-troubleshooting.md](help/15-troubleshooting.md)
- [16-retainers.md](help/16-retainers.md)
- [17-partial-payment-reconciliation.md](help/17-partial-payment-reconciliation.md)
- [18-bank-and-cheque-records.md](help/18-bank-and-cheque-records.md)
- [19-cause-list-matches.md](help/19-cause-list-matches.md)
- [20-backup-rehearsal.md](help/20-backup-rehearsal.md)
- [21-paper-locker.md](help/21-paper-locker.md)
- [22-theme-and-accessibility.md](help/22-theme-and-accessibility.md)
- [23-consent-and-opt-out.md](help/23-consent-and-opt-out.md)
- [24-import-duplicates.md](help/24-import-duplicates.md)
- [25-offline-and-local-data.md](help/25-offline-and-local-data.md)
- [README.md](help/README.md)

### docs/legal/onboarding

- [DATA_ENTRY_QA.md](onboarding/DATA_ENTRY_QA.md)
- [FIRST_WEEK_CHECKLIST.md](onboarding/FIRST_WEEK_CHECKLIST.md)
- [LOCKER_LABELING.md](onboarding/LOCKER_LABELING.md)
- [README.md](onboarding/README.md)
- [REGISTER_DIGITIZATION_SOP.md](onboarding/REGISTER_DIGITIZATION_SOP.md)
- [STAFF_TRAINING_DECK.md](onboarding/STAFF_TRAINING_DECK.md)

### docs/legal/ops

- [CAUSE_LIST_FAILURE.md](ops/CAUSE_LIST_FAILURE.md)
- [COLD_START.md](ops/COLD_START.md)
- [DB_DOWN.md](ops/DB_DOWN.md)
- [NOTIFICATION_FAILURE.md](ops/NOTIFICATION_FAILURE.md)
- [STATUS_TEMPLATES.md](ops/STATUS_TEMPLATES.md)

### docs/legal/pilot

- [DEMO_SCRIPT.md](pilot/DEMO_SCRIPT.md)
- [OBJECTIONS.md](pilot/OBJECTIONS.md)
- [ONBOARDING_WEEK_BY_WEEK.md](pilot/ONBOARDING_WEEK_BY_WEEK.md)
- [PILOT_AGREEMENT_OUTLINE.md](pilot/PILOT_AGREEMENT_OUTLINE.md)
- [PRICING_OPTIONS.md](pilot/PRICING_OPTIONS.md)
- [PRODUCT_SHEET_BN.md](pilot/PRODUCT_SHEET_BN.md)
- [PRODUCT_SHEET_EN.md](pilot/PRODUCT_SHEET_EN.md)

### docs/legal/sales

- [COMPETITOR_SHEET.md](sales/COMPETITOR_SHEET.md)
- [OBJECTIONS.md](sales/OBJECTIONS.md)
- [PILOT_PROPOSAL_TEMPLATE.md](sales/PILOT_PROPOSAL_TEMPLATE.md)

### docs/legal/training-videos

- [VIDEO_SCRIPTS_EN_BN.md](training-videos/VIDEO_SCRIPTS_EN_BN.md)
