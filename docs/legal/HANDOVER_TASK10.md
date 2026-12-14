# Task 10 handover — `legal/deep-build-10`

Base: `legal/mvp-tonight` commit `0e7e2689f03b27776e6e272df11a04498cf28a23`.
No merge or deployment was performed. Protected files were not edited.

## Phase record

| Phase | Commit | Verification | Unverified / open |
|---|---|---|---|
| 55 | `2c6778ec029b705bede357d90b7c301f25c8caee` | Static patch/spec; selected WCAG contrast ratios calculated and documented. | Not linked; no browser, assistive-tech, zoom or computed-state audit. |
| 56 | `78ebb1e12a156330b75ba7226ce3681a62f6153b` | 50 tests passed; 48 documented OpenAPI operations exercised through fake fetch. | Base spec has 48, not requested 64; fake-fetch contract harness is not live server or API-client integration. |
| 57 | `c948a29007d4ce9772ef8836459789f42b37e17a` | 4 tests passed; checksum, tamper detection, preview behavior. | No database export/restore rehearsal. |
| 58 | `2098e5c0315959102375ac1ab9afb74c78f461e9` | 4 tests passed; deterministic fictional seed, 30 clients/80 cases, BDT billing fixtures, varied deadlines/checklist. | No SQL import or verified production billing schema mapping. |
| 59 | `eeb2420db60f90c0091d06008840e73fdcc5cb61` | 6 tests passed; EN/BN opt-out, consent transitions and Asia/Dhaka quiet hours. | Not wired to APIs/providers; counsel/provider review required. |
| 60 | `823063b6008c992a02c04bc208955bf0b008905b` | 4 tests passed; CSV parsing, score rubric and roadmap draft. | Weights and horizon labels need team calibration; no real feedback data used. |
| 61 | `a05ccb78051c81b439220b90ddd958d44596173b` | 3 tests passed; eight EN/BN print templates and placeholder parity. | Counsel must approve final content, statutory requirements, facts, forms and dates. |
| 62 | `37b43250361776103f0db026225853182fc4c31d` | 3 tests passed; JSON validity, 64 districts, taxonomy labels, source fields. | Court vacations/closures and district court-unit mapping remain unverified; taxonomy terms need review. |
| 63 | `c89c05cec721cfcfe67d1e672691944cd660f248` | 4 tests passed with EN/BN samples; duplicate preview checks. | XLSX path depends on optional package; PDF not parsed; no writes. |
| 64 | `e711cc01273a809e2ce341f062d16cd547ee24d9` | 5 tests passed for aging, handler rate, cause-list hit rate and collection efficiency. | Pure functions only; business definitions/queries not wired or chamber-approved. |
| 65 | `d8e2452a7ff42893b0273d711481dfece407d9cc` | 7 source-backed security specs passed. | Not a live penetration test. Two pre-existing TODOs remain: Bangla conflict normalization in protected `legal.ts`, and `legal:fees` before payment notification fee rendering in protected `chamber.ts`. |
| 66 | `25ea060dd54ff4febefd0a0fa7279a3b088714a4` | 3 tests passed; manifest parses and worker syntax/cache policy checked. | Not wired/registered; offline queue/push are design only; PNG icon sizes not rendered. |
| 67 | `2654fb84f27c6831179f48cfc9e3a43e897c226f` | 3 tests passed; 445 EN/BN entries and placeholder parity. | Native Bangla and advocate review required; not wired into UI. |
| 68 | `e08eca35b894387b018ec675ed9da4cace333702` | 3 tests passed; ten new EN/BN help articles linked. | Guides not validated against a live deployed build. |
| 69 | `66d9b99dad1d56084dcf561ea5fb44b06bc5f672` | 3 tests passed; public URLs and date-stamped snapshot present. | LexFlow prices/features are volatile; MindCRM pilot price/scope still needs team confirmation. |
| 70 | `ba3ecab52c898254b77002cd39643b90e0739498` | 3 tests passed; four runbooks and bilingual status templates. | Add owner contacts, provider incident links and chamber-specific escalation steps. |
| 71 | `daf6e1f6642fcefb3c3199a46de4cc632c875b09` | 7 tests passed for BD phone shape, case number, date, amount, payment methods. | Format validation does not prove the underlying value is true or settled. |
| 72 | This handover commit | Full backend test suite and handover artifact checks recorded below. | No merge, deployment, live DB rehearsal or protected-file modification. |

## Regression run

From the `backend/` directory:

```text
node --test tests/*.test.cjs tests/security/*.spec.cjs
tests 192 · pass 190 · fail 0 · todo 2
```

The two TODOs are existing protected-code gaps:

1. Bengali combining-mark conflict normalization requires a fix in `legal.ts`.
2. Payment notification rendering must require `legal:fees` in `chamber.ts`.

The suite passed from `backend/`. Running it from the repository root first
produced path errors for tests that expect the backend working directory; the
correct backend-root rerun passed.

## Handoff risks

See [`KNOWN_LIMITATIONS.md`](./KNOWN_LIMITATIONS.md) for details. In particular,
reconcile the 48-operation OpenAPI spec against the requested 64 routes, review
the two TODOs with Muse, confirm 2027 court closures, and keep every unwired
proposal clearly marked until integration and live testing are approved.
