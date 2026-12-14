# Showcase feedback triage

Input CSV columns: `id,issue,language,category,impact,frequency,urgency,confidence,effort`.
JSON arrays with the same field names are also accepted. Text may be English or
Bangla; language is retained as metadata and feedback text is not rewritten.

```sh
node backend/scripts/triage-feedback.cjs --input showcase-feedback.csv --out roadmap-draft.json
```

Priority score is an explicit weighted average on a 1–5 scale: impact 35%,
frequency 30%, urgency 25%, confidence 10%. Effort is displayed but does not
silently outweigh user impact. `candidate-next`, `candidate-later`, and
`needs-review` are sorting aids only; the output is a draft, not a delivery
promise. The team should review duplicates, privacy, staff capacity, and
Bangla-language feedback before publishing a roadmap. Avoid placing client
names, case numbers, or confidential matter details in showcase feedback.
