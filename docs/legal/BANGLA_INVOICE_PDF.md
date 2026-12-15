# Bangla invoice PDF research and prototype

The standalone `legal-invoice-bn.html` accepts a locally supplied font and invoice JSON. Build preview, inspect the output, then use Print / save as PDF. The page does not upload the font or invoice. The document uses A4 print CSS and escapes supplied text. It requires a font for Bangla text.

## Font and rendering research

- [Noto Bengali](https://github.com/notofonts/bengali) provides source and QA material under the SIL Open Font License. [Noto Sans Bengali metadata](https://github.com/google/fonts/blob/main/ofl/notosansbengali/METADATA.pb) identifies the family and release source. Obtain a suitable font from a trusted release and retain its license when distributing font files.
- [Noto Sans Bengali specimen](https://github.com/notofonts/noto-docs/blob/main/docs/specimen/NotoSansBengali.md) describes the script coverage and shaping requirement. Test conjuncts, vowel signs, mixed Latin/Bangla text and numerals in the actual renderer.
- [SIL OFL FAQ](https://openfontlicense.org/ofl-faq/) discusses embedding fonts in documents. Check the specific font's license and embedding permissions.
- [FontFaceSet.ready](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/ready) describes waiting for font loading and layout. The preview explicitly loads the supplied face before enabling print.
- [Playwright Page.pdf](https://playwright.dev/docs/api/class-page#page-pdf) uses print CSS. The optional local renderer uses Chromium and waits for the font.

## Local rendering

Open `backend/trial/legal-invoice-bn.html` on localhost. Select a licensed TTF, OTF or WOFF2 file, then review the fictional sample or replace the JSON with an authorized invoice. The preview does not reconcile totals or issue an invoice.

For an optional local CLI, install Playwright and its Chromium in a separate development environment. Run `node backend/scripts/render-legal-invoice.cjs input.json font.ttf output.pdf bn`. The output path must not already exist. The renderer blocks network requests. Input shape follows the billing preview with `chamber`, `client.name`, optional `case_ref` and `invoice` fields.

No font binary is bundled. Font signature checks do not prove licensing, glyph coverage or safe rendering. Verify actual embedding, visual shaping, page breaks and copy/paste in a PDF viewer. Browser and CLI rendering remain unverified in this environment.
