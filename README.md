# MindCRM V2
Open index.html directly for local demonstration. All records are synthetic. For a static web server use ?demo=1 (demo persistence is local). This is not a production deployment. Backend API contract in upgrade.js is not implemented; do not use for real customer data. Browser print provides PDF output. Approval and finance rules are independent design choices, not verified against the reference system.

## Production backend foundation

- [Architecture and business rules](backend/ARCHITECTURE.md)
- [Initial PostgreSQL schema](backend/db/001_schema.sql)
- [Transactional commands](backend/db/002_commands.sql)
- [Database smoke tests](backend/db/tests/smoke.sql)

These are draft source artifacts, not a running database or deployed API. Test on a disposable PostgreSQL 15+ instance before granting runtime access. No credentials or actual customer data belong in this public repository.

The static demonstration remains at https://adittyamindnetik-star.github.io/mindcrm/?demo=1.
