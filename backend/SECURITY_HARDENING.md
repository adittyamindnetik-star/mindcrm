# Security Hardening — MindCRM Legal (2026-12-15, pre-showcase)

Low-risk pass only; sign-in/showcase flow unchanged.

## Done / verified in code
- [x] Helmet explicit: HSTS 1y+subdomains+preload, nosniff, frameguard deny
      (+ CSP frame-ancestors none), Referrer-Policy no-referrer,
      Cross-Origin-Opener/Resource-Policy same-origin, x-powered-by disabled.
- [x] Permissions-Policy: camera self only (Face/webcam), microphone,
      geolocation, payment, usb, interest-cohort disabled.
- [x] CSP locked except trial-UI inline: default/object/base/form/frame/
      worker/manifest self/none; connect self + Supabase origin only;
      img self+data; fonts Google only.
- [x] CSP `unsafe-inline` (script/style/attr) kept ONLY because legal.html
      is a single-file inline UI — documented TODO in main.ts.
- [x] Rate limit: /v1 per-IP (env, default 300/min); auth/login/invite/
      portal/mfa paths stricter bucket 30/min per IP. 429 + Retry-After.
- [x] CORS: not enabled — same-origin only (hosted UI + API same service).
- [x] Error filter: HttpException passthrough, DB constraint codes -> 409
      generic, everything else 500 generic; no stack/SQL/secrets in body,
      server log keeps code/name only.
- [x] Body parser JSON limit 800kb. DB runtime role enforced
      mindcrm_runtime non-super/no-BYPASSRLS; RLS forced on legal tables.
- [x] legal.html XSS: user-entered client/case/member/message fields render
      through esc() (332 esc/innerHTML sites audited, templates escaped at
      render); toast uses textContent.
- [x] Session: password never stored in session object; only lock-screen
      hash in sessionStorage. Auto-lock 15 min idle ON by default.
- [x] Member invite tokens: crypto.getRandomValues 18 bytes hex
      (was Math.random).
- [x] Gateway clearly labeled "Gateway demo — no real money moves" in
      checkout, receipt, payment records and activity log.
- [x] Backup export: confidential-data warning in Data safety card + toast.

## Remaining (post-showcase, in priority order)
- [ ] Rotate weak/demo passwords (admin email-as-password, Client/Junior/
      Clerk demo passwords, prefilled demo1234) before real chamber data.
- [ ] Extract inline JS/CSS from legal.html to external files; drop CSP
      unsafe-inline; add SRI/nonce if any inline remains.
- [ ] Wire UI to API with Supabase JWT; server-enforce RBAC (UI RBAC is
      presentation only until then); enable MFA for Owner/Admin.
- [ ] Make GitHub repo private before real client data anywhere near it.
- [ ] Real payment gateway (SSLCommerz/bKash): server-side initiation,
      webhook HMAC verification, idempotent reconciliation; never trust
      browser payment success.
- [ ] Verified DB TLS (PG_CA_CERT) — remove rejectUnauthorized fallback.
- [ ] Portal link expiry mandatory (no null expiry), single-use invites
      with expiry + revocation server-side.
- [ ] Backup encryption at rest + tested restore; audit-log export.
- [ ] Dependency audit (npm audit) + pin; security headers test in CI;
      pen-test before commercial launch.
