# Workspace backup import preview

The standalone `backend/trial/legal-import-mapper.js` reads the version 1 workspace backup envelope (`db`), a raw collection object or a `mindlegal` object. It performs no network requests or storage writes.

Call `planBackupImport(backup)` to inspect items, issues, unsupported collections and dependency references. Review each item before any separate import operation. The plan orders clients, matters, cases, orders, files, documents and diary entries. A reference such as `clients:c1` needs a verified server UUID. Supply an explicit `existingIds` mapping for records already matched in the target workspace. After a separately authorized create, record the returned UUID before materializing dependent payloads with `materialize(item, resolvedIds)`.

The mapper flags duplicate local IDs, likely duplicate clients/cases, missing required fields and unresolved references. It cannot establish whether a target record is a match, verify tenant membership, guarantee full server validation or reconcile concurrent changes. Confirm matches in the target workspace and validate payloads against the current API. Fee fields are excluded unless `includeFees:true` is explicitly supplied and the operator has fee permission.

Tasks, activity, notifications, checklists, team assignments, settings and other unmapped data require separate review. Notification history is never turned into a send request. Document links, handler identities, case locker labels and unrecognized fields need manual reconciliation. Keep the original backup securely until reconciliation is complete. This preview has no rollback or apply function.

Run `node --test backend/tests/legal-import-mapper.test.cjs` from the repository root. Live import and server-side validation remain unverified.
