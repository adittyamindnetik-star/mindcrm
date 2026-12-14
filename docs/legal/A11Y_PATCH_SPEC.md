# Accessibility patch spec — standalone proposal

Status: review artifact only. `backend/trial/legal-a11y.css` is not linked from
`legal.html`. This document describes CSS-level fixes and static contrast
calculations; a browser and assistive-technology audit is still required.

## Proposed fixes

| Area | Finding from static source review | Severity | Proposed fix |
|---|---|---:|---|
| Keyboard focus | Shared `:focus-visible` uses a violet ring; no guaranteed contrasting halo against every card and sidebar surface. | High | Add a theme-aware 3px outline plus 2px surface halo. Confirm each interactive element has a visible focus state after overlay stacking. |
| Touch target | Several controls use 34–42px minimum heights; mobile nav is 54px high but has eight narrow columns. | Medium | Enforce 44px minimum dimensions for coarse pointers; test the eight-item navigation at 320px and 375px widths. |
| Reduced motion | Existing stylesheet has motion reduction, but HTML and active transitions must be checked together. | Medium | Keep a global reduced-motion override and verify no JS animation remains. |
| Links/status | Status colors may be the only difference between states; link color must remain distinct from body text. | High | Preserve visible labels/icons alongside color and provide underlines for links. |
| Theme contrast | Light and dark theme selectors override the same status and navigation colors in multiple stylesheet layers. | High | Consolidate theme tokens before wiring this layer; remeasure computed colors in the browser. |
| Accessible names | CSS cannot repair icon-only controls without accessible names. | High | Add/verify `aria-label` or visible text in HTML; HTML is intentionally unchanged in this phase. |
| Focus order/dialogs | CSS cannot establish a logical order or focus trap. | High | Verify keyboard order, dialog initial focus, escape handling, and focus restoration in a browser audit. |

## Contrast calculation

WCAG relative luminance contrast was calculated from the authored sRGB hex
colors using the WCAG 2.2 formula. Ratios below are design-token pairs; they do
not prove every computed component state meets a conformance level.

| Text / background | Ratio | Result for normal text |
|---|---:|---|
| Light ink `#182137` / white `#ffffff` | 16.01:1 | Passes 4.5:1 |
| Light muted `#59647c` / white `#ffffff` | 5.94:1 | Passes 4.5:1 |
| Light violet `#6948d7` / white `#ffffff` | 5.98:1 | Passes 4.5:1 |
| Dark ink `#f1f4fc` / card `#151f33` | 14.96:1 | Passes 4.5:1 |
| Dark muted `#b8c2d8` / card `#151f33` | 9.21:1 | Passes 4.5:1 |
| Dark active nav `#ffffff` / `#6444c8` | 6.56:1 | Passes 4.5:1 |
| Dark link `#c8b8ff` / `#151f33` | 9.22:1 | Passes 4.5:1 |

Ratios use opaque colors only. Alpha overlays, inherited HTML styles, hover,
disabled states, and browser rendering were not measured here. Re-run against
computed styles for every state before connecting the patch.
