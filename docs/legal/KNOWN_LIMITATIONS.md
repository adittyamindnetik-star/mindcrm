# Task 10 known limitations and open risks

- **64-route contract target:** the `0e7e268` OpenAPI file documents 48 legal
  operations. Contract tests cover all 48 documented entries but do not invent
  the missing 16. Reconcile the spec with source decorators before claiming 64.
- **Accessibility:** `legal-a11y.css` is standalone and not wired. Ratios are
  calculations for selected authored color pairs; alpha states, computed
  contrast, browser zoom, keyboard order, touch targets and assistive
  technology still need manual testing.
- **Backup:** checksum is unkeyed integrity detection. No live export, actual
  database restore, cross-version migration or external backup destination was
  rehearsed. Validate exclusions and owner authorization.
- **Seed:** v2 is fictional JSON fixture data; billing items are descriptive
  and are not asserted to match a production billing schema or import path.
- **Consent:** helper is not wired to notification routes/providers; consent
  language, opt-out keywords and quiet hours need counsel and provider review.
- **Templates:** all are drafts. Counsel must approve applicable facts, court
  forms, notice requirements, dates/service method, fee terms and accounting
  treatment before use.
- **Court reference:** 2027 government holiday dates were transcribed from the
  cited Gazette. Court-specific closures/vacations and all 64 district-court
  unit mappings remain unverified; moon-sighting changes may apply. Taxonomy
  and Bangla terms require advocate review.
- **Import:** XLSX requires the optional `xlsx` package; PDF is not parsed.
  V2 remains preview-only and does not write to a database.
- **Reports:** metrics are pure functions and not connected to routes or data
  queries. Confirm bucket definitions, denominators, currencies and access
  controls with the chamber.
- **Security:** regression checks inspect source/migrations and helper behavior;
  they are not a penetration test or live tenant-isolation proof. The current
  rate limiter is process-local. Two existing TODO security checks require
  changes to protected `legal.ts` and `chamber.ts`.
- **PWA:** files are not registered; there is no offline write queue or push
  delivery. SVG is included; 192px/512px PNG icon outputs have not been
  rendered or reviewed.
- **Bangla:** 445 entries pass completeness/placeholder checks but all new
  terminology remains subject to native-speaker/advocate review.
- **Sales/hosting:** LexFlow public package data is a dated snapshot and can
  change. MindCRM pilot prices, commitments, and comparative performance are
  not claimed.
- **Operations:** incident steps need owner contacts, provider URLs, escalation
  responsibility, and chamber-specific manual procedures before adoption.
- **Data quality:** accepted shapes do not prove contact ownership, case
  validity, deadline correctness, balance correctness, or payment clearance.

The protected UI/API files were not edited. Muse should review branch diffs and
the two TODO cases before deciding whether any follow-up needs protected-file
changes.
