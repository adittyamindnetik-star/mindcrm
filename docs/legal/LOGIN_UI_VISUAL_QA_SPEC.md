# Login and legal UI visual QA specification

Static review checklist for backend/trial/legal.html. Run screenshots in an authorized isolated environment with fictional records. No browser screenshots or accessibility certification are included.

## Test matrix

| Viewport | Coverage |
| --- | --- |
| 320 × 640 | Narrow phone, form wrapping and horizontal overflow |
| 390 × 844 | Phone navigation, drawer and touch controls |
| 768 × 1024 | Tablet portrait and compact sidebar |
| 820 × 1180 and 821 × 1180 | Both sides of the existing 820px CSS breakpoint |
| 1024 × 768 | Small laptop and landscape dialogs |
| 1440 × 900 | Desktop tables and navigation |
| 1920 × 1080 | Wide desktop reading width and alignment |

Run light and dark themes, English and Bangla, signed out and signed in. Repeat critical flows at 200% zoom and with keyboard only. Capture the viewport, browser/version, theme, language, role and release SHA. Use fictional data and redact tokens.

## Page checks

| Page | Inspect |
| --- | --- |
| Login | Brand panel, labels, password visibility if offered, error message, keyboard submit, loading and narrow-screen layout |
| One View | KPI alignment, case rows, filters, empty results and detail opening |
| Today | Queue hierarchy, dates and empty sections |
| Diary | Day/week controls where available, long court labels and list overflow |
| Cases | Register headers, long party names, status pills and case drawer |
| Matters | Intake form, conflict-check result, error and long names |
| Work | Task list, due dates and action controls |
| Clients | Client list, history and restricted fee fields |
| Chamber | Assignment, checklist and handover dialogs |
| Reminders | Drafts, language selection and send-link confirmation |
| Activity | Long audit descriptions and timestamp readability |
| Reports | Filters, totals, export and print preview |

Verify each page with empty, loading, populated and failure states where supported. Test long Bangla labels, mixed-script names, keyboard focus order, visible focus and Escape for dialogs. Verify controls have accessible names and focus returns after closing overlays. Confirm fee information remains hidden for restricted roles.

## Visual acceptance

No clipped essential text, overlapping controls or unexpected page-wide horizontal scrolling. Wide tables may use a clearly usable scroll region. Login errors should remain visible and understandable. Verify contrast in both themes and check that focus is visible. Test browser zoom and text enlargement.

Record each failure with page, viewport, theme, steps, expected/actual and severity. Block release for inaccessible sign-in or essential actions, exposed restricted information or unusable navigation. Capture screenshots only after removing confidential information.

## Limitations

Page names come from the current PAGES list. Some states depend on API wiring and role permissions. Verify actual behavior in the target build. Print and browser-specific rendering require separate manual review.
