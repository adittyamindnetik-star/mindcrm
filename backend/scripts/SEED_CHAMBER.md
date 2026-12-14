# Fictional chamber pilot seed

Use only in a disposable database/workspace that has migrations 001–034 applied and the tenant plus chamber members already provisioned. The generator does not create tenants or users.

```sh
node backend/scripts/seed-chamber.cjs \
  --tenant-id 00000000-0000-4000-8000-000000000001 \
  --member-ids 00000000-0000-4000-8000-000000000002,00000000-0000-4000-8000-000000000003 \
  --seed legal-pilot-v1 \
  --as-of 2026-01-05 \
  --out-dir /tmp/legal-pilot
```

The UUIDs above are syntax examples, not provisioned MindCRM identities. Pass real IDs from the disposable tenant. The command creates `chamber-seed.json` and `chamber-seed.sql`. Inspect the SQL and JSON, then apply the SQL as a role permitted by tenant RLS on that disposable environment. Inserts are deterministic and use `ON CONFLICT DO NOTHING` for reruns with the same seed.

The fixture creates 30 client parties, 80 cases spread across the four court systems, 18 pre-filing matters, manual diary entries, orders, one paper folder per case, six checklist rows per case, 36 draft notifications and 120 audit-style activity entries. All names identify fictional records; phone values contain `X`, email addresses use the reserved `.invalid` domain, notification bodies say not to send, and every notification is `draft`. The generator never sends messages.

The generated SQL assumes the provided member IDs exist in `mindcrm.members`, the tenant exists, the 032/034 schema is installed, and the session can set `mindcrm.tenant_id`. It inserts into existing MindCRM legal tables and `audit_events`; it is not a migration, production importer or database backup. To reset, discard the disposable database rather than deleting fixture rows from a shared tenant.
