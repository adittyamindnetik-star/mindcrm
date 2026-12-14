# Neon + Render free-tier runbook

**Checked:** 14 December 2026 (Asia/Dhaka). Provider limits change; confirm the live dashboard and official plan pages before each pilot. This free stack is for fictional-data demonstrations and engineering evaluation only. Render explicitly says its free instances are not for production. Do not put identifiable client records, privileged documents, fee data or real chamber files here.

## Current published limits to plan around

| Component | Free-tier behavior checked 14 Dec 2026 | Operational consequence |
|---|---|---|
| Render free web service | Spins down after 15 minutes without inbound traffic; next request takes about one minute to wake. Free web service has ephemeral local storage, 750 free instance hours/workspace/month, and may restart. | First demo request can show a wait screen; files written to local disk can disappear. Never keep uploads or database files on the web service filesystem. |
| Render free Postgres | 1 GB storage; expires 30 days after creation; 14-day upgrade grace after expiry, then deletion. No backups or managed connection pooling; maintenance/restarts can interrupt service. | It is a temporary sandbox database. Calendar an export before the deadline and do not rely on it for recovery. |
| Neon Free Postgres | Published free allowance: 100 projects; each project includes up to 10 branches, 100 CU-hours, 1 GB storage and 5 GB egress. Compute can autoscale up to 2 CU and scale to zero after 5 minutes idle; the next query resumes it. Published free instant-restore window is 6 hours. | Cold database requests can add latency. A short restore history is not an independent backup; database compute, storage and egress quotas can be reached. |
| Render free filesystem | Ephemeral across restart, redeploy or spin-down. | Put persistent records in PostgreSQL; keep document/object storage private and separate. |

If using Neon with Render's free web app, the app may sleep for 15 minutes while Neon compute independently sleeps after 5 minutes. First access after both have idled can therefore incur two cold paths. Never promise a measured wake time; rehearse from a fresh idle state.

## Safe cold-start mitigation

- Tell demo users the first request may take about a minute on Render Free; load the app before the meeting and keep it open only for the live session.
- Run a warm-up health check shortly before a demo only if provider terms and operational controls allow it. A periodic keep-alive is not a production reliability plan and must not be used to evade plan limits.
- Use the pooled Neon connection string when appropriate for a serverless/short-lived request pattern; test the exact Node/Postgres driver and connection behavior. Do not expose database credentials to the browser.
- Set request and database connection timeouts, show a clear retry state, and avoid repeated rapid retries that amplify wake-up load.
- Do not run production cause-list ingest, email delivery or long jobs from a free web process; free Render web instances lack one-off jobs and persistent disks.
- Keep a pre-recorded demo and a local fictional-data fallback ready. No client information may appear in screenshots or recordings.

## Local backup procedure

Use this procedure for a synthetic demo database. A live chamber database requires approved encrypted storage, access controls, retention schedule, offsite recovery and a witnessed restore plan before collection.

1. On an access-controlled operator computer, install a trusted PostgreSQL client compatible with the server version. Confirm local disk encryption and available free space.
2. Create a private backup folder outside the repository and cloud-synced public folders. Restrict directory/file permissions to the operator.
3. Export a custom-format database dump with a read-only/export role where possible. Supply the connection string through an interactive secret prompt or protected environment, never place it in command history.
4. Encrypt the dump using the chamber-approved encryption tool and key-handling procedure. Keep the key separate from the backup file.
5. Record backup time, source environment, migration version, file size and SHA-256 checksum in a restricted backup log. Do not record credentials or client names.
6. Validate the archive listing, then restore into a newly created isolated local database; run schema, row-count and application smoke checks against synthetic records.
7. Keep at least one separate encrypted copy in an approved second location for a real pilot. A single laptop copy is not disaster recovery.
8. Confirm who can access the backup, when it expires, and how all copies are securely removed. Run a restore rehearsal before upgrade, provider migration or data deletion.

**Example commands for an isolated synthetic database (operator adapts and tests them):**

    pg_dump --format=custom --no-owner --no-acl --file=legal-demo.dump "$DATABASE_URL"
    pg_restore --list legal-demo.dump
    createdb legal_demo_restore_check
    pg_restore --dbname=legal_demo_restore_check --no-owner --no-acl legal-demo.dump

The example leaves encryption, secret entry, file permissions, checksum, version compatibility and cleanup to the operator. Do not paste a real DATABASE_URL into a shell transcript or ticket. Use provider guidance and test restore behavior before relying on this outline.

## Upgrade triggers

Upgrade the database and/or app before the earliest of:

- Any real client/chamber data, legal file, fee record or privileged communication is introduced.
- Render Free Postgres will reach its 30-day expiry; do not wait for the 14-day grace period.
- Render's cold start, restarts, 750-hour quota or limits disrupt a scheduled pilot.
- Neon approaches the 1 GB/project, 100 CU-hour/month or 5 GB egress free allowance, or six-hour restore window is insufficient for the agreed recovery objective.
- Backups, recovery time, support, audit access, private networking, storage or availability requirements exceed the free tier.
- The chamber requires written service commitments, tested restores, staff access controls or production incident response.

Upgrade is a planned migration: export, restore to paid target, validate data and files, rehearse rollback, then switch traffic. A plan upgrade alone does not prove backup restore, confidentiality or legal suitability.

## Pre-demo checklist

- [ ] Synthetic records only; no client names, court facts, documents, fees or real contact details.
- [ ] Render instance awake; app health and Neon query checked from the actual demo network.
- [ ] Local fictional-data fallback opened and screen recording tested.
- [ ] Backup archive validated and restore drill completed; no secrets in shell history.
- [ ] Spend limits, expiry dates and workspace alerts reviewed.
- [ ] Owner understands cold starts, quota exhaustion and temporary database lifetime.

## Sources checked

- Render Free instances and limitations: https://render.com/docs/free
- Render PostgreSQL backups: https://render.com/docs/postgresql-backups
- Neon pricing: https://neon.com/pricing
- Neon scale-to-zero: https://neon.com/docs/introduction/scale-to-zero
- Neon official FAQs (free quotas and restore window): https://neon.com/faqs

**Unverified:** dashboard-specific allowance, exact Neon region/project feature set, present plan prices, restore behavior for this database, Render app/database compatibility, production capacity, local backup toolchain, real-chamber security requirements and any legal data residency obligations. Re-check before pilot.