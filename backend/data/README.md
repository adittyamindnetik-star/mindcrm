# Bangladesh chamber reference data

These reference files are starter data, not a court docket or a legal deadline engine. Names and labels are supplied for search/entry convenience. Court-specific nomenclature, translations, jurisdiction, procedure and holiday observance must be confirmed by the chamber against current official material.

## Files

- `court-calendar-2026.json` — scheduled national government holidays, court notices located during research, weekly holiday note and explicitly unverified vacation date ranges. Moon-dependent dates are flagged. Government holidays do not automatically establish closure for every forum.
- `case-types.json` — starter case-type names grouped by the four MindCRM court-system IDs and party-side labels. The API stores free-text case type; these IDs are not a restrictive enum. Types tagged `starter_unverified` need review by an advocate familiar with the forum.
- `districts.json` — 64 districts grouped under the eight divisions, with English and Bangla names.
- `hearing-purposes.json` — chamber entry labels only, not official cause-list codes.

## Sources checked 14 December 2026

1. Supreme Court of Bangladesh, Calendar of the Court, 2026 (calendar legend says blue = court vacation, green = government holidays; Friday and Saturday are weekly holidays): <https://www.supremecourt.gov.bd/web/index.php/rules/web/?lang=b&menu=00&page=calendar.php>. The color-coded vacation dates were not transcribed into date ranges; the JSON marks them unverified.
2. Bangladesh Government Press, Extraordinary Gazette, Ministry of Public Administration notification on 2026 government holidays (published 12 November 2025): <https://www.dpp.gov.bd/bgpress/index.php/document/get_extraordinary/59216>. Cross-reference listing: <https://www.mopa.gov.bd/>. Religious observances are subject to the notification's moon-sighting caveat.
3. Supreme Court of Bangladesh, Subordinate Courts Circulars (notice list includes 03/2026 civil court vacation notice, notice 05/2026 additional 18 March closure, notice 09/2026 election-area closure, notice 17/2026 Durga Puja closure and 17 October working day): <https://www.supremecourt.gov.bd/web/?menu=11&notice_type=4&page=notices_all.php>. The notice PDFs were not independently reviewed here; exact scope/date records keep a verification warning.
4. Supreme Court of Bangladesh, general notices (notice 448/2026 describes closure of both divisions 20–22 October and office work on 17 October): <https://www.supremecourt.gov.bd/web/?menu=11&notice_type=3&page=notices_all.php>.
5. Bangladesh National Portal, District List (8 divisions / 64 districts and Bengali names): <https://bangladesh.gov.bd/views/district-list/District-List/>.
6. `case-types.json` observed labels are consistent with aliases in `backend/src/cause-list.ts` and the cause-list records documented in `backend/CAUSE_LIST.md`; this is not a complete official taxonomy. Source list pages: <https://www.supremecourt.gov.bd/web/cause_list_print_app.php> and <https://supremecourt.gov.bd/cl/cause_list.php>.

## Calendar safety

Do not use these data to calculate limitation periods, filing deadlines, service dates or whether a particular bench will sit. Check the current official calendar and case-specific notice, including vacation bench, supplementary list, local district order and later amendments. Replace `unverified` dates only after a person checks the source document.
