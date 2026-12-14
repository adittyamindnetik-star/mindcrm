# Chamber data migration preview

`backend/scripts/migrate-lexflow.cjs` accepts generic CSV exports from a
chamber spreadsheet or other case-management system. It is deliberately not a
LexFlow-specific connector, does not reproduce any vendor's proprietary
columns or file layout, and never writes to the database. The command requires
`--dry-run`; the result is a private JSON preview for manual reconciliation.

## Public-source check

Sources checked 14 December 2026:

- [LexFlow Bangladesh public website](https://lexflowbd.com/) describes public
  product areas such as case management, diary/cause-list, tasks and billing.
- [LexFlow Bangladesh public About page](https://lexflowbd.com/about.html)
  describes the service at a high level.
- [Public Google Play listing](https://play.google.com/store/apps/details?id=com.techaibd.lexflow)
  identifies a public mobile application.

No public export schema, API specification or sample export format was found
in these sources. This is a bounded search result, not a statement that no
private/export capability exists. Ask the exporting vendor/chamber for a
standard CSV or spreadsheet and written permission to transfer the chamber's
own records. Do not upload proprietary software databases or credentials.

## Supported generic input

CSV is UTF-8, first row is the header, and quoted commas/newlines follow the
common doubled-quote convention. The mapping table is embedded in the script
and supports English and Bangla synonyms for:

- `clients`: name, phone, email, client type, notes;
- `cases`: client label, court system, case type/number/year, party A/B, handler,
  status;
- `diary`: case number, hearing date, purpose, courtroom/bench label and next
  action.

Export `.xlsx` from a spreadsheet or source system to UTF-8 CSV before preview.
No proprietary layout is required. Do not include files, private notes or fee
columns unless the destination has an approved, separately reviewed mapping.

## Run and review

```sh
node backend/scripts/migrate-lexflow.cjs --entity clients --input clients.csv --dry-run
node backend/scripts/migrate-lexflow.cjs --entity cases --input cases.csv --existing current.json --out cases-preview.json --dry-run
node backend/scripts/migrate-lexflow.cjs --entity diary --input diary.csv --dry-run
```

The `--out` path must not already exist; output file mode is owner-only on
POSIX systems. Previews contain confidential client data: store encrypted,
limit access, avoid email/chat, and securely remove after import/reconciliation.

Rows are categorized `ready_for_review`, `duplicate_review` or `rejected`.
Duplicate keys use normalized name/contact for clients, court/type/number/year
for cases, and case/date/purpose for diary. A possible duplicate is flagged,
never merged automatically. Date and email checks are basic format checks.
Unknown court labels are review warnings. Leading spreadsheet formula
characters are flagged; data is never evaluated. Records do not link to a live
client, handler or case identifier automatically.

## Review, apply and rollback boundary

There is no apply mode, SQL writer, network call, or database operation in this
tool. A chamber may discard a preview and re-run from a new export; that is the
only built-in rollback. If a separate approved importer later commits rows,
rollback must be defined for that importer before use: use a pre-import backup,
a unique import batch marker, row-level audit, reviewed duplicate decisions,
and a tested restore or compensating transaction. This script cannot reverse
external writes. Validate count totals, names, dates and handler assignments
with the chamber owner before any future manual import.
