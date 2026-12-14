# Register import preview tool

`import-register.cjs` converts a client or case register CSV/XLSX workbook
into a validation and duplicate-review report. It is a **preview only**: it
does not connect to Postgres/API, create clients, assign case handlers, or
write to the case register. Do not treat `ready_for_review` as imported or
approved data.

## Command

From `backend/`:

```sh
node scripts/import-register.cjs --type clients --input scripts/samples/register-clients-en.csv --out /tmp/clients-preview.json
node scripts/import-register.cjs --type cases --input scripts/samples/register-cases-bn.csv --existing /path/to/review-export.json --out /tmp/cases-preview.json
node scripts/import-register.cjs --type cases --input ./case-register.xlsx --sheet Cases --out /tmp/cases-preview.json
```

The optional `--existing` file is a JSON array or an object with `clients` /
`cases` arrays. Supply a reviewed export with equivalent normalized fields;
do not use this feature to upload cross-tenant data. XLSX input uses the
optional `xlsx` Node package if installed by the host; this project does not
add it as a dependency. If absent, save the workbook as UTF-8 CSV or provide
an approved dependency through the deployment process. Only the selected
first sheet or explicit `--sheet` is read.

The generated JSON report contains a field mapping, row-level errors and
warnings, duplicate keys, and counts for `ready_for_review`,
`duplicate_review` and `rejected`. Default output is
`register-import-preview.json` in the current directory with owner-only mode
where supported. Preview files may contain client data: store them securely,
delete after reconciliation, and do not commit them.

## Mapping templates

`backend/data/register-import-maps.json` is the machine-readable template for
English and Bangla column headings. CSV and Excel use the same first-row
header map. Column headers match case/punctuation-insensitively; Bangla Unicode
letters are preserved. Unknown columns are ignored and required headings that
are missing reject every row. Customize mappings only by reviewable template
changes; there is no free-form mapping UI in this phase.

Sample files under `scripts/samples/` are fictional training data with
reserved `.invalid` email domains and clearly fictional client names. They
contain no real client/person records.

## Validation and duplicate review

- Client name is required. Phone/email are optional; the parser never invents
  contact values. Email and phone formats receive basic shape validation, not
  deliverability verification. `client_type` accepts individual/company/other;
  contact preference accepts phone/email/WhatsApp and the listed Bangla values.
- Case requires client name, case number/year, one recognized court system,
  case type and Party A. No unknown court is silently mapped. Client name is
  not linked to a database record; a human must resolve it before import.
- Dates accept strict `YYYY-MM-DD` or Bangladesh-style `DD/MM/YYYY`; ambiguous
  date formats, invalid calendar dates and Excel locale strings are rejected.
  Case year must be four digits; status, when supplied, must be running or
  disposed.
- A duplicate case key is normalized court system + case type + number + year.
  Client rows are flagged for review when normalized name, email or phone
  matches existing or earlier input rows. Same-name people can be different
  clients, so the tool flags rather than merges them.
- Spreadsheet formula-like values beginning with `=`, `+`, `-` or `@` are treated
  as plain input and warned for human review; nothing is evaluated. Preview
  output is JSON, not a CSV export.

Before a future import endpoint is added, require explicit tenant/handler
context, conflict checking, a duplicate resolution UI, row-level audit,
optimistic version checks and a dry-run-to-commit confirmation. This script
does not create SQL or define an API contract.

## PDF import research and risk note

PDF import is intentionally not implemented. A text PDF can be extracted with
a PDF parser, then mapped; a scanned/image-only file requires OCR. Possible
paths include self-hosted Apache Tika/PDFBox extraction with an OCR engine,
local Tesseract using Bengali (`ben`) and English (`eng`) trained data, or a
managed OCR service such as Google Document AI or Amazon Textract. Tesseract
lists Bengali support; Google Document AI's processor list includes Bengali
for Enterprise Document OCR. Textract supports async multipage PDF/TIFF, but
its documented language support must be checked against Bengali before use.
These facts describe tool capability, not tested accuracy on Bangladesh court
registers.

Risks include handwritten Bangla, old photocopies, skew/stamps, mixed scripts,
case-number confusion, tables, poor OCR reading order, embedded formulas or
malformed PDFs, cloud-region/data-residency and retention concerns, and
privileged/confidential party data leaving the chamber. OCR is an extraction
aid, never an authority to create records. A future pilot should compare
redacted sample pages, document confidence and per-field provenance, require
human page-by-page verification, scan for malware, enforce size/page limits,
avoid public AI endpoints, and delete temporary source files according to a
written retention policy.

Sources checked 14 December 2026:

- [Apache Tika PDF parser documentation](https://tika.apache.org/docs/4.3.x/configuration/parsers/pdf-parser.html) — PDFBox extraction and configurable OCR behavior.
- [Tesseract supported language data](https://tesseract-ocr.github.io/tessdoc/Data-Files-in-different-versions.html) — Bengali language data is listed; actual chamber-form accuracy is unverified.
- [Google Document AI processor list](https://docs.cloud.google.com/document-ai/docs/processors-list) — Enterprise OCR lists Bengali (`bn`, `Beng`).
- [Google Document AI file types](https://docs.cloud.google.com/document-ai/docs/file-types) — input format and scan quality guidance; verify current limits for the selected processor.
- [Amazon Textract asynchronous processing](https://docs.aws.amazon.com/textract/latest/dg/async.html) — async processing for multipage PDF/TIFF; Bengali support/region suitability not verified.

No PDF tool was run on client data and no managed service was invoked.
