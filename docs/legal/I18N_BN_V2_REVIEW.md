# Bangla dictionary v2 review pack

`backend/data/i18n-bn-v2.json` contains 445 English/Bangla entries, inherited
from the prior dictionary and expanded with case, client, diary, file, billing,
notification, import, report, consent, and court-reference actions. All new
entries are marked for native-language and advocate review. The dictionary is
not wired into the UI.

## Advocate review questions

- Should the chamber retain English terms such as “matter”, “retainer”,
  “bench”, “cause list”, and “locker” alongside Bangla wording?
- Which court-specific Bangla terms should replace generic translations for
  filing, disposal, hearing purpose, and party roles?
- Does “রিটেইনার” need a plain-language explanation in client-facing material?
- Which wording should be used for a client’s consent, reminder opt-out, and
  collection statement so it is clear without implying legal advice?
- Are Bangla numerals appropriate in client-facing amounts, while case numbers,
  IDs, telephone numbers, and checksums remain ASCII?
- Which terminology must remain exactly as printed by a court cause list?

## Formatting notes

Bangla is left-to-right. Keep the current application layout direction; handle
mixed-script punctuation and case identifiers with bidi-safe spans. Format
date-only values using `Asia/Dhaka` and locale `bn-BD`, while storing ISO
`YYYY-MM-DD` to avoid browser timezone shifts. Localize prose counts only when
Bangla is selected; preserve ASCII identifiers, telephone numbers, official
case references, and machine data. Fee strings remain permission-gated and are
not translated. Run `node --test backend/tests/i18n-bn-v2.test.cjs` after edits.
