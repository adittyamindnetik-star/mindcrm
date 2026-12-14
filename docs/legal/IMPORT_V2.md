# Register import v2

The four files under `backend/scripts/templates/` are UTF-8 CSV header maps
that open in Excel: client and case registers, each with English and Bangla
headers. Fictional sample rows are under `backend/scripts/samples/`.

```sh
node backend/scripts/import-register-v2.cjs --type cases --input register.csv --existing current-register.json --out preview.json
```

The wrapper uses the existing bilingual header normalizer, Bengali digit/date
normalization, duplicate keys, formula-like value warnings, and validation.
If the optional `xlsx` package is installed in the host environment, pass an
`.xlsx` file; otherwise export a UTF-8 CSV from Excel first. PDF is not parsed.
The report is preview-only; a human must resolve client identities and
duplicates. No database write is available through this command. Never include
live client records in the sample files.
