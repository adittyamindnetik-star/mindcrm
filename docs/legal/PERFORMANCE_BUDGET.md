# Legal page and API performance budget

**Scope:** static byte counts from the base f200c13 page and linked CSS/API client; proposed targets only. No deployed page, production database, low-end phone or Bangladesh mobile network was available for runtime measurements.

## Current file-size snapshot

Measurements are UTF-8 source bytes from the checked-in files. KiB uses 1,024 bytes.

| Resource | Current size | Loading note |
|---|---:|---|
| backend/trial/legal.html | 200,104 bytes / 195.4 KiB | Main HTML response; contains 10,755 bytes of inline CSS and 185,565 bytes across two inline script blocks. Remaining markup is 3,784 bytes. |
| backend/trial/legal-ui.css | 25,042 bytes / 24.5 KiB | One linked stylesheet, loaded with the page. |
| Initial HTML + CSS, uncompressed | 225,146 bytes / 220.0 KiB | Does not include manifest or icon fetches. |
| backend/trial/legal-api.js | 6,384 bytes / 6.2 KiB | Standalone module; legal.html does not currently load/import it. |
| External scripts / image tags in legal.html | 0 / 0 | No external JavaScript or inline image tags were found in the source snapshot. |

The page source is close to 200 KiB before its linked CSS. The two inline script blocks make the HTML response large and prevent browser caching of script code separately from page markup. Gzip/Brotli transfer size, parse/compile time and duplicate selector impact were not measured.

## Proposed budgets

These are engineering targets for a later hosted wiring and should be checked against pilot devices and real traffic before treating them as service commitments.

| Area | Target |
|---|---|
| Initial HTML + linked CSS transfer | At most 80 KiB gzip (measure on the deployed server); retain HTML at or below 200 KiB raw. |
| JavaScript parsed on initial route | At most 150 KiB raw; current inline script content is 181.2 KiB. Load API client and non-initial views only when needed. |
| CSS | At most 40 KiB raw across inline + linked styles; current total is 35.0 KiB. Keep print styles available without adding a separate dependency. |
| Core Web Vitals | At the 75th percentile, segmented by mobile and desktop: LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1. These are the published “good” thresholds in web.dev guidance; recheck the source before launch because metric guidance can evolve. Source: https://web.dev/articles/vitals |
| Initial board/diary API view | At most 3 API requests for the visible page, p95 server response ≤1.0 s, and ≤200 KiB uncompressed JSON per paginated response. Proposed targets, not measured. |
| Case drawer / client history | Fetch timeline, checklist, billing and history only when opened; p95 per request ≤1.0 s. Do not issue one request per row. |
| Standard report query | p95 ≤2.0 s for a normal date range; enforce a documented maximum range and pagination/export strategy before accepting larger requests. |
| Responsiveness | No long main-thread task over 50 ms during common search, filter, drawer and diary interactions on a representative mid-range mobile device. Verify with traces; this is a proposed goal. |

The legal API docs specify list pagination (default 50, maximum 100); keep paginated reads rather than loading an entire chamber register into the browser. For billing and client data, avoid public/shared caching. Preserve request IDs and workspace isolation while optimizing.

## Optimization sequence

1. Measure a production-like baseline: Lighthouse/DevTools trace on a representative mobile device, cold and warm cache, constrained network; record LCP/INP/CLS, transfer bytes, script parse/evaluation and memory.
2. Move the inline CSS and the two inline script blocks into versioned, cacheable resources. Preserve existing IDs, localStorage names and action hooks; use a build check to prevent accidental changes to protected behavior.
3. Split page-specific rendering and the standalone API client into lazy modules. Load reports, detailed timelines, billing details and print-only helpers only when the relevant action is chosen.
4. Remove development-only/demo seed payloads from the hosted bundle through an explicit production build configuration; keep a separate fixture for local preview and tests.
5. Keep board/diary queries server-paginated and request only visible columns. Fetch drawer-only records on demand. Avoid N+1 requests and duplicate list refreshes after a single mutation.
6. For database routes, review query plans on realistic tenant sizes, preserve/verify the indexes in migrations, aggregate reports server-side, and track p50/p95 latency and rows scanned without logging client names or fees.
7. Enable host-level gzip or Brotli for HTML/CSS/JS/JSON, cache fingerprinted static assets with immutable headers, and keep authenticated legal API responses private. Do not cache private case or fee responses in a shared CDN.
8. Re-run browser and API measurements after each optimization, then collect field metrics at p75 separately for mobile and desktop. Keep a rollback point and compare same route/data volumes.

## Verification status

Static source sizes above were measured from the repository at f200c13. API latency, compressed transfer, device rendering, cache headers, database query plans, concurrent chamber load, and field Core Web Vitals are unverified because no hosted URL or production-like dataset was provided.
