# Chamber backup rehearsal

The existing `export-chamber.cjs` performs a tenant-scoped, read-only database
export. Feed that filtered export to `backup-rehearsal.cjs` to create a
versioned envelope with a SHA-256 checksum, validate it, and preview dataset
counts. The preview does not perform an import or write to a database.

```sh
node backend/scripts/backup-rehearsal.cjs --mode export --input filtered-export.json --out chamber-backup.json
node backend/scripts/backup-rehearsal.cjs --mode validate --input chamber-backup.json
node backend/scripts/backup-rehearsal.cjs --mode preview --input chamber-backup.json
```

The checksum detects accidental changes; it is not a signature and does not
prove who created the file. Treat backup files as sensitive, keep them in
restricted storage, and do not include a live database URL or secrets. Restore
or import into a disposable staging workspace only after owner authorization,
schema compatibility review, and a separate restore plan. No database restore
was performed in this phase.
