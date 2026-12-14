# Chamber register photo-to-CSV workflow

Proposed human-controlled SOP for paper client, case and diary registers. Photo/OCR is an unverified transcription, not an authoritative case record. Keep the original paper register as the source until the chamber reconciles the batch and approves its retention/disposal policy.

## Roles

- **Capture clerk:** assigns batch ID, records register/page range and captures images.
- **Transcriber:** enters/OCRs fields into staging; cannot approve their own high-risk rows.
- **Reviewer:** compares critical fields against source and signs the batch report.
- **Chamber owner:** approves import, duplicate merges and retention/deletion.

Use fictional or consented data in training. Never upload client register photos to an unapproved public OCR/AI service. Confirm storage location, encryption, access and deletion before external tools.

## Capture and batch steps

1. Create a manifest with chamber, register type, date range, page number(s), capture operator/date, source location and batch ID. Do not put full client names in filenames.
2. Lay each page flat; capture one page per image using even light, no shadows/cropping, readable resolution and consistent orientation. Do not alter content; keep an untouched original and a working copy.
3. Check all page numbers are present and legible. Reshoot blur, skew, glare, folds over text, cropped columns and mixed-page images.
4. Redact unnecessary identity details from working images only if approved; retain sealed originals under chamber access/retention rules.
5. Transcribe one row per record. Preserve original wording in source-text columns and normalized values separately. Keep Bengali and English names as written; do not silently translate or infer missing letters.
6. Mark uncertainty as blank plus a note; use “illegible/source absent” rather than guessing. Convert Bangla digits only in a normalized numeric field and retain the source form.
7. Save staging CSV as UTF-8 with one header row, quoted commas/newlines and no formulas. Use the current import map in backend/data/register-import-maps.json and the preview-only import script. A preview is not approval to import.
8. Review preview/errors; resolve invalid dates, missing required fields, repeated case numbers and possible client matches against the register and owner instruction.
9. Reviewer signs reconciliation report with page/row coverage, corrections, duplicate decisions and unresolved values. Owner authorizes import only after review.
10. Retain source images, CSV, preview, approval and receipt under chamber policy. Dispose of temporary copies only using the approved secure method and record completion.

## CSV controls

- Do not include passwords, portal tokens, bank credentials, ID scans or confidential narrative unless an explicitly approved field requires it.
- Treat cells as text on export; neutralize spreadsheet formula prefixes (=, +, -, @, tab and carriage return) so review cannot execute CSV content.
- Never auto-match on name alone. Compare normalized name plus court/case number/year and a second independent field; send ambiguous matches to an authorized reviewer.
- Duplicate detection reports exact and near matches; it must not silently merge. Bengali combining marks, transliteration variants, initials and punctuation can cause false matches.
- Preserve batch_id, source_page, source_row, captured_at, transcribed_by and reviewed_by.
- Keep fee fields out of general imports unless operator has fee permission and a reviewed template supports them.

## Proposed QA sampling and acceptance

This is a chamber proposal, not an external standard or statistically validated plan.

- First pilot batch: independently compare **100% of rows and all populated fields** with paper source.
- After three consecutive accepted batches, owner may permit sampling only for low-risk optional fields. Continue 100% verification of case number, year, court, party/client association, filing/status dates, hearing date, amount/fee data and source-page link.
- For optional notes or low-risk contact metadata, review at least 10 rows or 10% of the batch, whichever is larger, capped at full review. If fewer than 10 rows, review all.
- Any critical error, unexplained duplicate, missing source page or wrong-party association pauses the batch. Correct transcription and repeat full critical-field review. Two optional-field errors in a sample trigger full optional-field review for the batch.
- Record denominator, selected rows, errors by field, correction, reviewer and decision. Do not call data verified without a report.

Sampling rates and thresholds must be agreed by the chamber owner. Use full review whenever uncertainty could affect a hearing, deadline, identity or fee.

## Pilot metrics

Track pages captured, readable-page rate, rows transcribed, critical-field errors, duplicate candidates, illegible values, review time, rejected rows and post-import corrections. Do not report “accuracy” without denominator and recheck method.

## Unverified / limitations

Paper formats vary by chamber. Bangla handwriting/carbon-copy OCR accuracy is not established; no OCR tool is selected or tested. Confirm import script behavior against the exact release and isolated database. Local policy, counsel, consent, data-processing terms, physical-register storage and secure destruction remain chamber decisions.