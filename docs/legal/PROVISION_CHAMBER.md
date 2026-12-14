# Chamber workspace provisioning

This CLI creates reviewable SQL for one tenant, its Supabase identity link, three chamber roles, legal permissions and owner membership. It uses the existing schema from migrations 001, 031 and 032. It does not create an external Supabase Auth user; the owner must already have an Auth UUID. The issuer is the Supabase auth issuer URL and owner_subject is that user's UUID.

## Input
Provide slug, legal_name, issuer, owner_subject and owner_display_name in a private JSON file. Optional fields: tenant_id, owner_email, base_currency (defaults to BDT), timezone (defaults to Asia/Dhaka). Use a new lowercase slug. Never put passwords, service-role keys or database credentials in this JSON.

## Dry-run and apply
By default, node backend/scripts/provision-chamber.cjs chamber.json prints SQL only. Inspect the generated file and confirm the target database before applying:
DATABASE_URL='…' node backend/scripts/provision-chamber.cjs chamber.json --apply --confirm
Both flags and DATABASE_URL are required; SQL goes to psql on stdin with stop-on-error enabled. The transaction is idempotent for an initial setup; tenant ID/slug mismatch or an existing owner identity with a different role fails closed. The URL is not printed. Use a restricted administrative connection from a trusted shell.

## Grants generated
Owner, Junior and Clerk receive legal:read and legal:write with all-tenant scope to match the existing Member grant pattern; only Owner receives legal:fees. Review these defaults against chamber policy before applying. UI role labels do not enforce permissions. Existing grants are not changed on conflict.

## Checks and limits
- Apply migrations 001, 031 and 032 first, in order. Confirm all migrations required by the deployed API have been applied before onboarding.
- Test sign-in, workspace membership, read/write access and fee-permission boundaries after provisioning.
- This script does not create/invite Auth users, reset passwords, configure edition or provision provider secrets.
- Review SQL and take a database backup before a real apply. No SQL apply was run by this task.
