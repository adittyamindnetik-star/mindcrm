# Static accessibility audit — Legal trial page

**Scope:** read-only inspection of backend/trial/legal.html at base f200c13. The source file was not changed. This is a static source review, not a browser, screen-reader, keyboard-only or automated WCAG conformance test. Many rows and controls are generated inside JavaScript template strings and require runtime testing.

## Findings

| Severity | Evidence in source | Exact fix specification |
|---|---|---|
| High | Case/client rows and other click targets are rendered as table rows, div.item elements, calendar div.cal-d elements and a clickable table cell with inline onclick. They do not declare button/link semantics, tabindex, or a keyboard handler. | Replace row-wide click targets with a real button or link inside the primary cell and keep other row actions as separate controls. For calendar cells use buttons with an accessible full-date name. If a non-semantic container must remain, add an appropriate role, tabindex=0, Enter/Space handling, visible focus style, and prevent nested controls from triggering the parent. Prefer native controls. |
| High | #drawerwrap is a generic div with a click-to-close handler; openDrawer() only displays it and closeDrawer() only hides it. #drawer is an aside without dialog semantics. No aria-modal, focus containment, initial focus, or focus restoration is declared. | Give the opened drawer dialog semantics (role=dialog, aria-modal=true, and aria-labelledby tied to its case/client heading), move focus into it, contain Tab/Shift+Tab, support Escape, and return focus to the trigger on close. A native dialog is preferable if existing IDs and action hooks can be retained. |
| Medium | CSS suppresses native focus outlines on .search and on input, select, and textarea; :focus adds a translucent violet box-shadow, but there is no :focus-visible rule. The printed source contains no reduced-motion rule. | Remove outline:none or pair it with a solid, high-contrast :focus-visible indicator (for example a 3px outline with offset) for buttons, links, form fields, nav items, calendar controls, table actions and dialog controls. Check the ring against both theme backgrounds. Add prefers-reduced-motion: reduce overrides for transitions and transforms. |
| Medium | Light-theme status chips use 12px text: .pill.ok color #0e8a5f on #e2f4ec measures 3.81:1, .pill.warn #b7791f on #fdf0d8 measures 3.23:1, and .pill.grey #68708a on #eef0f6 measures 4.31:1. Main muted text #68708a on #f2f3f9 measures 4.44:1. These are below 4.5:1 for normal-sized text. | Darken the light-theme status text colors or change their backgrounds until every normal text pair reaches at least 4.5:1. Keep non-color status words/icons so state is not conveyed by color alone. Re-check all actual combinations, including hover, disabled and error states, in both themes. |
| Medium | #toast and #loginerr receive dynamic text, but the source has no aria-live attribute or explicit alert/status role. pickRole() toggles a visual .on class on role buttons without updating aria-pressed. | Mark non-urgent messages as role=status aria-live=polite and validation failures as role=alert (or an appropriately labelled live region). Put role choices in a labelled group and update aria-pressed on each button as the selection changes. |
| Medium | .btn.small uses padding:6px 10px and 13px text, with no minimum target size; many action buttons use this class. A CSS target-size guarantee was not found. | On coarse pointers/mobile, give actionable controls at least a 44×44 CSS-pixel hit area or provide equivalent spacing; use pseudo-element hit-area expansion if the visual size must remain compact. Test at 320 CSS px and with touch emulation. |
| Review | Accessibility names and relationships for content generated inside render templates cannot be fully checked from static HTML. Some icon actions (alerts, language, theme) have aria-label; many visible actions rely on text. | Run the deployed page through axe or an equivalent scanner, inspect every rendered view and drawer with a screen reader, and confirm headings, table captions/header associations, labels, button names and focus order. Fix all concrete findings before claiming conformance. |

## Keyboard and mobile review notes

- Six keydown listeners were found, including navigation/search shortcuts, command search and Escape behavior. They do not make click-only rows or calendar cells keyboard-operable.
- Static source contains 16 non-button/link click-target declarations across row, card, calendar and overlay patterns. Several are generated dynamically.
- The mobile rule found is @media(max-width:820px), which narrows the sidebar and collapses forms. No explicit small-control touch target size is set.
- No aria-live or tabindex attributes were found in the source snapshot; there is one aria-expanded for the navigation group.

## Print notes

The source has two generic @media print blocks and a #printarea, but no @page rule. For register/day-list/paper-pull output, add A4 portrait page sizing, 10–12 mm margins, repeat table headers, avoid row splitting, keep letterhead/contact placeholders clearly marked, and print only the selected report. Verify page breaks and Bangla font fallback with a physical/PDF print preview.

## Verification limits

Contrast figures above are computed from declared CSS color pairs only. No runtime theme screenshot, screen-reader pass, automated scanner, touch-device test or print-to-PDF check was performed. The protected legal.html remains unchanged.
