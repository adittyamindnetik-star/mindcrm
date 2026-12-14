# Hosted data sync and backup import

## Direction
The existing trial stores a `mindlegal` localStorage object. Hosted reads/writes should use the legal API client and server-side workspace authorization; browser storage is not the hosted system of record. Treat existing browser state as an exportable backup and import only after an owner reviews the preview.

## Collection mapping
- `clients` → `POST /v1/legal/clients`.
- `cases`, `matters`, `orders`, `diary`, `files` (paper-files), `docs` (documents) → generic legal register writes using the API's supported resource names.
- `notifications` → notification API only after consent, recipient/channel validation and owner review. Do not imply that queued notices were delivered.
- `tasks`, `holidays`, `team` are reported as local-only because no verified write route exists in the current API. Preserve them in the source export for separate/manual migration.

Mapping is deliberately conservative. API-specific payload validators must be consulted for field names, required UUID relations, dates, status enums, fees and document metadata. The preview preserves source fields; it does not certify a row as semantically valid.

## Conflict handling
The preview flags exact normalized client-name+phone and case court/type/number/year fingerprints, missing required fields, malformed rows and duplicates in the backup. A match is a review signal, not proof of identity. Never merge clients by name alone. The operator should choose create/skip/link/replace and document the decision; linking requires a verified server ID mapping. Do not overwrite remote rows automatically.

## CLI
`node backend/scripts/import-legal-backup.cjs backup.json preview.json` is preview-only and writes a new preview file without overwriting an existing file. The library module requires `confirm:true` and an API adapter before it will write. A failed write stops the sequence; it does not retry. Since the API does not promise atomic multi-row imports or rollback, review partial results and resume deliberately.

Dry-run summary is not a guarantee that writes will succeed. Backup the source and workspace before import, import one reviewed batch at a time, reconcile counts, then retain the preview and import log under the chamber's approved retention policy. Do not include session tokens in export files.
