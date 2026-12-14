# PWA v2 integration and privacy design

Standalone files only. This manifest and worker are not linked or registered
from `legal.html`; test from a local static server before any integration.

## Cache/update strategy

- Pre-cache only the shell HTML, the reviewed stylesheet, manifest, and icon.
- Use network-first for `legal.html` with the cached shell as an offline
  fallback; use stale-while-revalidate for the allowlisted static assets.
- Cache only exact same-origin allowlist URLs. API, auth, client data,
  attachments, and POST/PUT/PATCH/DELETE requests are never cached.
- Release with a new cache version. On activation, remove prior
  `mindcrm-legal-shell-*` caches and claim clients; test open tabs across an
  update and provide a human-visible refresh notice before production wiring.
- A service worker cache is not a backup. Clear caches at logout if future
  work adds private shell state, and do not place confidential records in URLs.

## Offline queue design (not implemented)

There is no background replay queue in this phase. If one is later approved,
queue only unsent, non-sensitive drafts with an explicit local pending label;
never queue payments, billing mutations, portal-link actions, notification
sends, or irreversible case state changes. Require the user to review changes
and reconcile server version conflicts after reconnection. Do not claim browser
storage encryption without a reviewed key lifecycle; clear local drafts on
logout and expose a delete-local-data action.

## Push payload proposal (not implemented)

Use a minimal generic payload: `{ "kind":"hearing", "eventId":"opaque-id",
"locale":"en|bn", "url":"/legal.html#today" }`. Exclude party names,
case numbers, fee figures, hearing purpose, and message bodies from lock-screen
payloads. Fetch details only after authenticated app navigation. A future
provider must use VAPID, explicit user consent, revocation, deduplication by
opaque event ID, and timezone-aware evening scheduling; no VAPID key, push
subscription, or send code is included here.

## Icon/install notes

The SVG is the scalable source mark. Before a public install prompt, render and
review 192px and 512px PNG variants, monochrome maskable safe area, favicon, and
screenshots. Show install instructions only when `beforeinstallprompt` is
available; keep a manual browser-menu path and do not block app use when install
is unavailable. No prompt script is wired in this phase.
