# Environment variable reference

This file documents the deployment pack variables. Empty values in `.env.example`
are placeholders; copy it to an ignored local `.env` and provide values through
an approved secret store in hosted environments. Do not place secrets in source,
images, shell history or logs. The notification provider remains dry-run by
 default. Provider adapters are not wired to live delivery by this pack.

## Application

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL URL. Production runtime must use the least-privilege `mindcrm_runtime` role; migration owner uses a separate URL. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Yes | Auth integration configuration read by the existing app. |
| `PORT` | No | HTTP listener; default 3000. |
| `NODE_ENV` | No | Runtime mode. |
| `SUPABASE_SERVICE_ROLE_KEY` | Conditional secret | Privileged Supabase integration if configured; never expose to browser clients. |
| `PG_CA_CERT` | Conditional | CA material for the app's PostgreSQL TLS configuration, if used by the existing app. |
| `MINDCRM_APP_URL` | Conditional | Public application URL used for generated links. |
| `MINDCRM_ATTACHMENT_MODE` | Conditional | Attachment storage behavior selector. Confirm accepted values in current app code before setting. |
| `MINDCRM_DEFAULT_WORKSPACE` | Conditional | Workspace default/configuration selector. |
| `MINDCRM_INVITES_ENABLED` | Conditional | Invitation feature flag. |
| `MINDCRM_MFA_POLICY` | Conditional | MFA policy selector; allowed values must be confirmed in the target deployment. |
| `MINDCRM_RATE_LIMIT_PER_MINUTE` | Conditional | API rate limit; existing code accepts its documented range. |
| `MINDCRM_OBJECT_STORAGE` | Conditional | Object storage mode selector. |
| `MINDCRM_S3_ACCESS_KEY`, `MINDCRM_S3_SECRET_KEY` | Conditional secrets | Object-store credentials. |
| `MINDCRM_S3_BUCKET`, `MINDCRM_S3_ENDPOINT`, `MINDCRM_S3_REGION` | Conditional | Object-store target. |
| `CLAMAV_SOCKET` | Conditional | ClamAV socket for configured file scanning. |
| `MINDCRM_AUTOMATION_WORKER` | Conditional | Worker feature selector. |
| `MINDCRM_WORKER_TENANT`, `MINDCRM_WORKER_MEMBER`, `MINDCRM_WORKER_KIND` | Conditional | Worker identity/context values. |
| `MINDCRM_GATEWAY_URL`, `MINDCRM_GATEWAY_SECRET` | Conditional secret | Configured external gateway connection. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Conditional secret/config | Optional AI integration. Avoid sending confidential case data unless approved and contractually configured. |
| `MINDCRM_PLATFORM_ENABLED` | Conditional | Platform service flag. |
| `PLATFORM_DATABASE_URL` | Conditional secret | Separate platform database URL. |
| `MINDCRM_PLATFORM_OPERATORS` | Conditional | Operator identity list/config. |
| `MINDCRM_PLATFORM_PORT` | Conditional | Platform listener port. |
| `MINDCRM_AD_COURT_IDS`, `MINDCRM_HCD_COURT_IDS` | Conditional | Court IDs for cause-list routing; verify current court identifiers before use. |

## Notification adapter configuration

| Variable | Purpose |
|---|---|
| `MINDCRM_NOTIFICATION_DRY_RUN` | Defaults to `true`; prevents delivery in the standalone provider adapter. Do not change until security/provider review. |
| `WHATSAPP_API_VERSION`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET` | WhatsApp Business Cloud adapter configuration/secrets. |
| `WHATSAPP_TEMPLATE_{HEARING,PAYMENT,DOCUMENT,GENERAL,HANDOVER}_{EN,BN}` | Provider-approved template names by purpose and language. |
| `SMS_GATEWAY_URL`, `SMS_GATEWAY_TOKEN`, `SMS_SENDER_ID` | Generic SMS adapter values; gateway-specific contract remains unverified. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | SMTP adapter values. Credentials are secrets. |

## Local Compose and operator utilities

| Variable | Purpose |
|---|---|
| `POSTGRES_PASSWORD` | Local Postgres superuser password for disposable development only. |
| `MINDCRM_RUNTIME_PASSWORD` | Local runtime role password. |
| `APP_PORT` | Local host port mapped to the container. |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSFILE`, `PGSSLMODE`, `PGSSLROOTCERT` | `pg_dump`/`pg_restore` connection parameters for operator scripts when not using `DATABASE_URL`. |
| `BACKUP_DIR`, `RETENTION_DAYS` | Backup destination and local retention period. Retention is not an offsite backup policy. |
| `MINDCRM_RESTORE_CONFIRM` | Must equal the explicit confirmation string documented in `scripts/restore.sh`; restore refuses otherwise. |

The variables above are gathered from the current repository sources and the
standalone notification adapter. Some flags are not read by the legal edition
or may be legacy/conditional. Validate each conditional setting against the
exact deployed commit before enabling it.
