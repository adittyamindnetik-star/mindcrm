# Fictional chamber seed v2

Run `node backend/scripts/seed-chamber-v2.cjs --seed pilot-01 --asOf 2027-01-04 --out /restricted/path/fixture.json`.
The generator is deterministic for the seed and date and defaults to 30
fictional clients and 80 fictional matters/cases. It adds retainer schedules,
invoice balances, cash/bank/cheque payments, deadlines, checklist variation,
and derived health counts. No real people or contact details are included.

This is JSON fixture data, not a migration or production seeder. Its billing
records are descriptive fixture objects; the deployed billing schema and a
tenant-specific import mapping must be reviewed before any database load.
Never send generated notifications or treat fixture amounts/deadlines as real.
