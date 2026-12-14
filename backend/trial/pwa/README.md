# MindCRM Legal PWA pack

Standalone PWA assets for the Legal trial. This pack does **not** modify
`backend/trial/legal.html` and is not active until the integrating owner adds
the manifest link and service-worker registration to the page/server.

## Pack contents

- `manifest.webmanifest` — app identity, standalone display and relative URLs
  for the sibling `legal.html` and app scope.
- `service-worker.js` — versioned shell cache for `legal.html`,
  `legal-ui.css`, manifest and icon.
- `icons/mindcrm-legal.svg` — original vector monogram in a maskable-safe
  rounded square. No external brand artwork is embedded.
- `PUSH-DESIGN.md` — proposed VAPID subscription and hearing-alert flow; not
  implemented or connected.

## Host integration notes

The worker is inside `/trial/pwa/` while `legal.html` is in `/trial/`. The
default worker scope would be only `/trial/pwa/`. If the host wants it to
control the sibling page, serve `service-worker.js` with
`Service-Worker-Allowed: /trial/` and register it with scope `/trial/`.
Confirm the deployed path before setting the header. An alternative is to
copy/serve the worker from `/trial/`, but that is outside this pack.

Add to the page head during integration:

```html
<link rel="manifest" href="pwa/manifest.webmanifest">
```

Register after page load, with a guarded unsupported/insecure-origin path:

```js
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('/trial/pwa/service-worker.js', { scope: '/trial/' });
}
```

Service workers require a secure context (localhost is normally treated as
secure for development). Do not register the worker until the response header
permits `/trial/` scope. Keep the app on a stable same-origin path; `SHELL`
uses URLs relative to the worker file.

## Cache and updates

The install event pre-caches the four declared shell assets. Navigation to
`legal.html` uses network-first and falls back to the cached page; CSS,
manifest and icon use stale-while-revalidate. APIs, non-GET requests, tokens,
portal URLs, case data and notification payloads are never placed in Cache
Storage. Local-storage behavior in the existing page is unchanged; this
service worker does not make that browser storage encrypted or safe on shared
devices.

On a reviewed shell update, increment `CACHE_NAME` (`v1` → `v2`). Activation
removes only prior `mindcrm-legal-shell-*` caches and claims the worker clients.
Browser lifecycle still controls when an installed worker activates; show a
user-facing refresh prompt if the current client is controlled by a waiting
update, rather than silently discarding unsaved work. Offline support covers
the shell only, not live API workflows.

## Install prompt notes

Installability depends on secure hosting, a valid manifest, suitable icons,
and browser policy. The page is not changed here, so no prompt is captured or
shown. During integration, listen for `beforeinstallprompt`, call
`preventDefault()`, retain the event only in page memory, and offer a clearly
labeled “Install MindCRM Legal” action. Invoke `prompt()` only after a user
gesture; handle accepted/dismissed outcomes, clear the retained event, and
provide browser-specific manual-install instructions when the event is absent.
Do not repeatedly prompt or imply every browser supports installation.

## Icon specification

The supplied icon is a 512×512 SVG with a solid navy rounded-square field,
white MindCRM-style M monogram and violet accent, with essential marks inside
the central 80% safe zone. It is an original generic product mark, not the
MindNetik corporate logo. Before broad install support, rasterize and review
192×192 and 512×512 PNGs (including a maskable variant with safe-zone padding)
and add them as manifest entries; PNG variants were not generated here.

## Verification limits

Manifest JSON and service-worker syntax can be checked locally, but actual
installation, scope header behavior, offline navigation, cache update UX,
browser icon rendering and push delivery need an HTTPS staging host and
browser test. Push is a design only; no VAPID keys, subscription endpoints,
service worker push listener or notification sender are included.
