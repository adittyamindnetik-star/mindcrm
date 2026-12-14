# Bangla UI dictionary and terminology review

`backend/data/i18n-bn.json` is a draft English → Bangla (`bn-BD`) string
dictionary for the Legal chamber UI. It covers sign-in, navigation, One View,
case register/details, matters/conflict check, diary, work queues, clients,
physical files, checklist, notifications, court-list matching, reports,
forms, print labels, empty states and accessibility labels. Entries preserve
interpolation names such as `{count}` and `{date}`.

The data file is not wired into `legal.html` in this phase. The UI stays as it
was. Integration must use a keyed lookup with English fallback, not global
string replacement, and must preserve element IDs, API names, stored values,
keyboard shortcuts, ARIA labels and print semantics. Do not translate case
types or party roles in stored/API data by applying this display dictionary.

## Advocate review

The JSON glossary flags terminology requiring review, including “Cause list,”
“Bench,” “Matter,” “Take charge,” “Respondent,” “Opposite party,” “Disposed”
and “Vakalatnama.” `প্রতিবাদী` is a draft for “Respondent”; confirm the
chamber's and relevant court form's preferred term. Confirm role labels by
court system and proceeding. This dictionary does not make legal content,
forms or notices authoritative.

## Direction, digits and dates

Bangla is written left-to-right. Keep `dir="ltr"`; use `lang="bn-BD"` on a
Bangla interface region and preserve the English language fallback for mixed
case references. The dictionary sets `text_direction` to `ltr` deliberately.

Use `Intl.NumberFormat('bn-BD')` for ordinary UI counts when Bangla is chosen.
Keep case numbers, case years, IDs, phone numbers and official references in
ASCII by default so they remain searchable and match court publications. If a
court notice uses Bengali numerals, show the source text as published and keep
an ASCII-normalized value separately for search; never silently alter the
source record.

Store dates as ISO date-only strings. Format with locale `bn-BD` and timezone
`Asia/Dhaka`; constructing a date-only value as local midnight can shift its
display for users in another timezone. A tested integration should preserve
`YYYY-MM-DD` through the API and use a date formatter that pins the intended
timezone. Money remains permission-gated by `legal:fees`; localization must
not expose fee fields or totals that the server omitted.

## Accessibility and implementation notes

- Localize visible text and accessible names together; do not remove English
  context from a keyboard shortcut or icon-only action.
- Preserve the original placeholder tokens exactly, and escape dynamic values
  as text before rendering.
- Test Bangla font fallback, line-height, wrapping, focus order, table
  overflow, contrast in both themes and screen-reader pronunciation with
  advocates and Bangla-speaking keyboard users.
- Review plural/count phrasing in context instead of concatenating translated
  fragments. For example, use a complete localized pattern with `{count}`.
- This dictionary was reviewed for placeholder pairing and JSON validity, not
  by a Bangla-speaking advocate or screen-reader user. Translation accuracy,
  court terminology and screen behavior remain unverified.
