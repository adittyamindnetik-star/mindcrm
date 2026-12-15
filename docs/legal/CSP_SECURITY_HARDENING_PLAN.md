# Legal UI CSP and security hardening plan

## Baseline

The current server configures Helmet with script-src 'self' and style-src 'self' plus the Google Fonts stylesheet origin. The legal HTML contains two inline script blocks, inline event attributes and inline styles. If served with these headers, the browser can block those constructs. Verify the actual response headers on the target host and check whether the page is served by that host. No browser CSP enforcement was tested here.

## Preview extraction

The standalone script copies classic inline script bodies into ordered external files and produces a preview HTML file. It never edits the input. It supports the current simple script tags and rejects unsupported inline script types or attributes for manual review. JSON data blocks and existing external scripts are preserved.

From the repository root, inspect with `node backend/scripts/preview-legal-csp.cjs`. To generate a preview use `node backend/scripts/preview-legal-csp.cjs --out /path/to/new-preview-directory`. The output directory must not exist. The default input is backend/trial/legal.html. Use `--input` to inspect a reviewed copy. Serve the preview with the required relative assets in an isolated test host. Do not publish it automatically.

The extractor is intended for the reviewed HTML shape and is not a general HTML parser. Check script order, globals, relative URLs, currentScript usage, load timing and generated markup. It does not remove inline handlers or styles. Run its unit tests with `node --test backend/tests/preview-legal-csp.test.cjs`.

## Migration plan

1. Inventory static and dynamically generated inline handlers, styles, scripts and external dependencies. Include dialog content, print windows, login, theme and language switching.
2. Replace event attributes with explicit listeners or delegated actions using an allowlisted action map. Pass IDs as data, validate them, and avoid eval or dynamic code compilation. Preserve keyboard behavior, focus and existing action semantics.
3. Move static styles to a stylesheet. Review dynamic style attributes and CSSOM updates individually. Preserve light/dark, responsive and print behavior. Review font, icon, worker and connection origins.
4. Test a report-only policy in an isolated environment with sanitized reports. Do not collect tokens, query strings or case content. Fix violations before enforcement. Consider a narrowly scoped style policy during migration with a documented removal plan.
5. Enforce script-src 'self' and script-src-attr 'none' after tests pass. Review default-src, connect-src, worker-src, object-src 'none', base-uri 'self' and frame-ancestors 'none'. Avoid adding unsafe-eval or broad wildcard sources. Configure HTTPS and verified database TLS independently.
6. Test login, workspace selection, all pages, dialogs, keyboard navigation, printing, PWA cache updates and API requests under actual headers. Check XSS-shaped names and notes. Roll back the release if critical flows fail, using the approved release process.

## Verification boundaries

The preview tool does not make the page CSP-compliant. The existing inline handlers need refactoring and style behavior needs review. No protected HTML or server files are modified by this plan. Browser enforcement, deployed headers and functional parity remain unverified.
