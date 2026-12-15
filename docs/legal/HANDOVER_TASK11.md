# Legal preview handover · Task 11

Base `135b0f559aeb685527f55764b17cc59702093d0e` · Branch `legal/deep-build-11`

No merge or deployment was performed. Muse should review the branch before merging. The original legal page and backend API files remain unchanged.

| Phase | Commit | Files and verification | Unverified |
| --- | --- | --- | --- |
| 73 | `3a576cd72ced9b9fdbe98434d583a292bea15ae4` | `legal-next.html`, preview PWA registration, worker, manifest, PWA test and `PREVIEW_PWA.md`. Four tests pass, including inline script parsing. | Browser installation, update, offline navigation and assistive technology. |
| 74 | `6a9ae9abc6a44a5625a5aa15dd5b60de0a3b0b9d` | Preview HTML and worker updated, `legal-next-api-ui.js`, fake-fetch tests and `PREVIEW_API_UI.md`. Four UI tests pass. | Real Supabase session, workspace access, browser wiring and live pagination. |
| 75 | `6e49823b253a253aaf889a8216a0f37ae94faa0b` | `legal-import-mapper.js`, relation tests and `PREVIEW_IMPORT.md`. Four tests pass. | Live schema validation, matching and reconciliation. |
| 76 | `fea92da20b16b24b9692b937533c6ff10a80669e` | Standalone cause-review HTML/JS, controller tests and `CAUSE_REVIEW_PREVIEW.md`. Three tests pass. | Live permissions, concurrent decisions and diary effects. |
| 77 | `e956f2d9c761762b5cb1b8959dad4b4bc6acfd10` | Billing PDF HTML/JS, UI script, PDF tests and `BILLING_PDF_PREVIEW.md`. Four tests pass. `pdfinfo` recognized an A4 PDF 1.4 sample. | Browser print, visual PDF review and Bangla font shaping. |
| 78 | This handover commit | `HANDOVER_TASK11.md` and `KNOWN_LIMITATIONS.md` updated. Combined local Node test run passed 26 tests. | Full application suite, live integration and deployment. |

## Review and verification

Serve `backend/trial` over localhost or HTTPS. Open `legal-next.html` for the preview. The host must configure the authenticated session and workspace as described in `PREVIEW_API_UI.md`. The copied page retains local workspace behavior outside the two API views.

Open `legal-cause-review.html` for the fictional in-memory queue. Live mode requires explicit host configuration and confirmation can change server records. Open `legal-billing-pdf.html` for local fictional PDF examples. Review all output before sharing.

Run the local checks from the repository root.

```sh
node --test backend/tests/legal-next-pwa.test.cjs backend/tests/legal-next-api-ui.test.cjs backend/tests/legal-import-mapper.test.cjs backend/tests/legal-cause-review.test.cjs backend/tests/legal-billing-pdf.test.cjs
```

The local combined run also included the existing Legal API client tests, for 26 passing tests in total. A browser smoke attempt could not launch because the installed Chromium wrapper points to a missing executable. Review the previews in a working browser and test both themes, keyboard navigation and mobile layouts.

## Outstanding decisions

- Confirm the hosting path and worker scope. The preview worker caches only its static allowlist and does not queue writes.
- Review the legacy local sign-in and local data controls before any production use. The API preview requires a host-established session.
- Review import mappings, existing-record matches, missing dependencies and fee authorization with the chamber. No import writes or rollback are implemented.
- Exercise cause-list decisions in an isolated workspace and verify the resulting diary entries.
- Review PDF output, fee permissions, numbering and accounting requirements. The built-in writer supports ASCII; browser printing is the Unicode fallback.
