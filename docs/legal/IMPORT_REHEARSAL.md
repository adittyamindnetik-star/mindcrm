# Import execution rehearsal

The standalone `legal-import-rehearsal.js` runs a mapping plan against an in-memory store. It has no network, database or live delete path. Call `planBackupImport`, then `simulateImport(plan, store)`. The mapper orders dependencies. The rehearsal resolves returned IDs and uses each collection/local ID as an idempotency key. Replaying a changed payload for the same key stops with a conflict.

`rollback(report, store)` removes only records created by that run, in reverse order. It refuses to remove records referenced by other simulated records. Replayed records are never removed by the later run. State and signatures are held in memory and are discarded on process exit. Do not use real client data in a shared environment.

This behavior is a simulation. The legal create routes do not thereby gain server-side idempotency or deletion support. A production importer needs durable workspace-scoped keys, an authorized reconciliation ledger, server-enforced idempotency and a reviewed compensating-action policy. Never retry an uncertain live create or delete records automatically.

Run `node --test backend/tests/legal-import-rehearsal.test.cjs`. Live writes and rollback remain unverified and are outside this prototype.
