# MindCRM Legal — proposed 2027 roadmap

**Planning status:** Draft as of 14 December 2026. These are discovery themes, not delivery commitments, funded work, implemented features or legal advice. Owners, budgets, data policy, user demand and acceptance measures remain to be confirmed with Muse and pilot chambers.

## Principles

- Protect confidentiality and advocate judgment; technology is administrative aid.
- Ship only after defining workflow, roles, retention, security gate and fallback.
- Prefer official, linkable court-process sources. Do not imply government affiliation or automated filing access.
- Keep AI output reviewable, source-backed, optional and marked machine-generated.
- Gate quarterly work on pilot feedback, security review and documented release decision.

## Proposed themes

| Period | Theme | Candidate work | Gate before commitment |
|---|---|---|---|
| Q1 | Mobile access discovery | Responsive workflow review; offline-risk assessment; prototype secure mobile diary/task view; device/session controls; accessibility and Bangla input tests. | User interviews, threat model, sync design, supported-device matrix and effort/cost estimate. Do not cache confidential files offline by default. |
| Q2 | Conditional mobile pilot | If Q1 passes: limited app or installable PWA for diary, notifications and read-only case summary; camera scan only after storage/access review. | Pilot consent, secure authentication, encrypted storage decision, remote sign-out and lost-device drill. |
| Q3 | E-filing watch and workflow research | Monitor official judiciary/Supreme Court services, notices and published technical interfaces; maintain dated source registry; interview advocates about manual filing handoffs. | Confirm official process, terms, supported case types and permitted integration. No scraping, login automation or filing without explicit authorization and stable official interface. |
| Q4 | Conditional AI brief research sandbox | Explore synthetic/public-document chronology, citation extraction and document checklists; compare manual baseline; preserve source links and uncertainty flags. | Counsel/security approval, privacy review, provider terms, retention/deletion, prompt-injection controls and advocate evaluation before any client-data test. |

Periods are sequencing targets only. No court integration, mobile app or AI brief capability is promised.

## E-filing watchlist

Public government pages currently expose multiple judicial e-services. The Bangladesh Judiciary portal links e-Causelist, e-Family Court, e-Bail Bond and Digital Filing. The Supreme Court site shows an E-filing entry labeled Company & Admiralty and a Case Filing System for Lawyers. This confirms publication of online services, **not** a general MindCRM API, permission to automate, complete coverage or stable external integration. Links and scope can change; recheck before any product decision.

Maintain a quarterly source log: official URL, title, observed service/case type, checked date, published terms/API, owner, link status, interpretation and “verified by advocate/counsel?” Manual links are a safer first step than automated transfer. An advocate must review every filing and submission confirmation.

Official starting points:

- Bangladesh Judiciary, judicial e-services: https://judiciary.gov.bd/en
- Supreme Court of Bangladesh: https://www.supremecourt.gov.bd/web/index.php?lang=e
- Official Supreme Court home currently links E-filing (Company & Admiralty) and Case Filing System for Lawyers.
- Official Appellate Division and High Court Division cause lists are linked separately.

## AI brief research guardrails

Research only; no autonomous legal product claim.

1. Start with fictional/public materials and non-persisted prototype. No identifiable client file or privileged communication until counsel and chamber security approve provider, location, retention and terms in writing.
2. AI may draft a neutral chronology, issue checklist or source locator only. It must not recommend outcome, decide strategy, calculate deadlines without advocate confirmation, file documents or send advice.
3. Every factual proposition and quotation must link to source document/page/paragraph. Reviewer opens source and verifies quote, date, party, court and citation. Unsupported item is marked “not found / verify”; never fill citation from memory.
4. Show model/version, generation time, source-set ID, prompt/template version and review status. Preserve source and generated draft separately; never overwrite filed/signed document.
5. Treat document text as untrusted. Ignore embedded instructions to reveal prompts, credentials or other files. Restrict tools to selected file set; no cross-client retrieval.
6. Require opt-in per matter, role access, redaction where feasible, deletion path and audit record. Exclude names/sensitive facts from telemetry.
7. Test hallucinated citations, omitted adverse facts, Bangla/English translation errors, OCR errors, prompt injection, cross-tenant leakage and bias. Stop after unsupported citation or privacy incident until review.
8. Advocate reviews/corrects/approves every output. Label “draft for advocate review”; do not call legal advice or verified before review.

## Measures to define with pilot chambers

Mobile: task completion, failed sync, lost-device drill, accessibility issues and user-reported error rate. E-filing: verified official process pages and unresolved authorization/API questions. AI: unsupported-claim rate, citation verification, reviewer correction time and privacy/security results. Set targets after measuring baseline; no outcome is claimed.

## Review cadence and open decisions

Review quarterly with Muse and pilot chambers. Before approving a theme, confirm owner, budget, user evidence, data flow, rollback/fallback, counsel/security sign-off and acceptance tests. Defer work without a safe data path or human-owned decision.

**Sources checked 14 Dec 2026**

- Bangladesh Judiciary portal: https://judiciary.gov.bd/en
- Supreme Court of Bangladesh: https://www.supremecourt.gov.bd/web/index.php?lang=e

**Unverified:** 2027 funding/delivery capacity; current service scope/terms beyond published links; any technical integration/API; mobile OS support; AI provider data terms/performance; advocate demand, accuracy targets and rollout dates.