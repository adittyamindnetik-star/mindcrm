# Legal page click-detail audit

## Scope and method

Static review of backend/trial/legal.html at base 6048880. Line references below refer to that file at the base commit. The page has 13 navigation entries after the files and court-list insertions. This is a target specification for Muse. No HTML or backend changes are included.

A target is a proposed detail surface unless marked as an existing action. A row may contain several independent actions. Preserve those actions and provide a separate named detail button. Summary cards should open a filtered list with the same scope as the displayed count. Where the displayed value is a monetary total, require fee permission before exposing the breakdown.

## Shared interaction contract

- Use stable record IDs and a typed target such as case, client, matter, task, order, file, document, deadline, match, notification, activity, invoice or report slice. Never infer identity from display text or array position.
- Use caseDetail and clientDetail for existing drawers where appropriate. Other targets need read-only detail views or a scoped list. Mark unavailable data explicitly. Opening a target must not write.
- Provide a real button or link with an accessible name, Enter/Space support as appropriate, visible focus, and a clear return path. Restore focus to the trigger on close. Keep nested actions independent and prevent row navigation when selecting, printing or editing.
- Preserve the originating filters, date range, page and scroll position. Include empty, loading, permission-denied, stale and failed states. Guard against responses arriving after a workspace change.
- Check authorization on the server for the target and its related records. Hide fee details and fee-derived totals for unauthorized users. Document privacy and portal-token access need separate checks.
- Changes such as dispose, take charge, mark done, move file, confirm match, send reminder or record payment remain explicit actions with confirmation and audit where applicable. Never turn a detail click into a mutation.

## 1. One View — command

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Clients KPI | Count | Clients directory, all clients |
| Running cases KPI | Count | Cases filtered to running |
| Hearings today KPI | Count | Diary day for today, running cases |
| Payment due KPI | Owner-sensitive amount | Authorized billing aging breakdown by client and case |
| Alerts KPI | Count | Today / attention queue, grouped by alert kind |
| Setup card and steps | Add client, add case, open files or reminders; dismiss | Keep explicit actions; each completed step opens its corresponding scoped directory |
| Case overview row | Opens caseDetail; health dot has a title | Case drawer, with health explanation section and linked client |
| Notify button | Opens composer | Keep composer with selected case and client |
| Reminders queue / Activity log | Navigation | Preserve navigation and return context |

Source lines 253–275, 1113–1139, 1435–1441.

## 2. Today — today

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Listed today KPI | Count | Diary today, listed cases |
| Orders running out KPI | Count | Orders expiring within the same window |
| Work due / overdue KPI | Count | Work queue with matching due filter |
| Cases need a date KPI | Count | Cases with missing next date |
| Fees due KPI | Owner-private amount | Authorized fees aging |
| Listed today / tomorrow rows | Text | Case drawer; show hearing date and purpose |
| Deadline attention row | Open case / mark done | Case deadline section; preserve separate mark-done action |
| Expiring order row | Text | Order detail with linked case and expiry |
| Due task row | Text | Task detail with assignee, due and status |
| Needs-date row | Set date | Case drawer or explicit set-date action |
| All-clear state | No records | No detail target |

Source lines 296–315 and 1444–1462.

## 3. Diary — diary

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Day court and bench headers / counts | Grouped hearings | Expand or open the same date and court/bench subset |
| Day hearing row | Case drawer; mark heard and notify | Case or diary entry detail, separate outcome and composer actions |
| Week hearing row | Case drawer | Case drawer with selected date |
| Week order expiry row | Text | Order detail |
| Month date cell and hearing/expiry/task indicators | Opens day | Day list with selected date; show separate hearing, order and task filters |
| Tomorrow brief hearing card | Case drawer and reminder | Case detail and separate reminder |
| Tomorrow pull-file card | Text; register navigation | File detail with location and checkout status |
| Holiday row | Remove | Holiday detail or explicit remove confirmation |
| Needs-date row | Set date | Case detail and date editor |
| Day/week/month tabs, court filter, date navigation, print | Controls | Keep filters and print as controls; no implicit write |

Source lines 608–676, 1188–1192. Month indicators are currently inside a single clickable cell; provide accessible day navigation and named indicator actions where needed.

## 4. Court lists — courtlists

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Listed case row | Case drawer; notify | Case detail plus listed source evidence when available |
| Pending match row | Confirm / reject | Match comparison detail showing source, date, case, reason and proposed diary effect |
| Decided row | Status and text | Read-only decision detail with actor/time where recorded |
| Court notice row | Text and source label | Notice detail with verified source link if one exists |
| Empty queue | No action | No detail target |

Source lines 779–801. Keep confirm/reject explicit. The server may create a diary entry on confirmation. Show an uncertain outcome and refresh after a failed response.

## 5. Cases — cases

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Case register row | caseDetail | Case drawer, with stable case ID |
| Court/status tabs and saved views | Filter; delete saved view | Preserve filter controls and separate delete action |
| Health score / dot | Tooltip | Case health explanation with score inputs and permission-safe reasons |
| Row checkbox / select all | Bulk selection | Selection only, never open the drawer |
| Bulk toolbar | Assign, export, clear | Explicit actions; show selected IDs/count and permission-safe export |
| Set date / dispose | Prompt / confirmation | Date editor or explicit disposal confirmation |
| Add / import / sample CSV | Existing form or file actions | Keep actions separate; import needs preview before writes |

Source lines 244–251, 325–329, 803–810, 1194–1249, 1365. Case drawer sections include facts, next action, handler, locker, checklist, billing, orders, tasks, documents, files, activity, health, deadlines and print brief. Lines 440–473, 923–947, 1178–1187, 1420–1432, 1810–1816.

## 6. Matters — matters

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Matter row / status | Text | Matter detail with client, opposite party, responsible handler, status, opened date and linked case |
| File matter action | Creates a local case | Explicit filing form with validation and confirmation |
| Conflict result: client | Text | Client drawer with matching name evidence |
| Conflict result: case party | Text | Case drawer showing matching party and side |
| Conflict result: opposite party | Text | Matter detail with matching field and risk context |
| Conflict no matches | Message | Show search scope and manual verification reminder |
| New matter / check controls | Form or search | Preserve explicit action |

Source lines 330–333, 359–366. Matter detail is proposed. Avoid presenting a name match as a conclusive conflict decision.

## 7. Work — work

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Review, overdue, today, upcoming, done task rows | Status actions | Task detail with case link, handler, due date and activity |
| Task status button | Mutates local state | Explicit status action separate from task detail |
| Orders expiring rows | Text | Order detail with granted date, expiry, note and linked case |
| Assign task / add order | Forms | Keep explicit creation |

Source lines 334–337, 358. Task and order details require new views if no suitable existing drawer is available.

## 8. Clients — clients

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Client row | clientDetail | Client drawer with contact, history, cases, matters and next hearing |
| Client summary KPIs | Counts and owner-sensitive amounts | Cases, authorized billing, missing documents or next hearing respectively |
| Case / matter rows in drawer | Case drawer; matter text | Case or matter detail |
| Timeline row | Text | Event detail or linked case when an ID exists |
| Invoice row | Print / record payment | Authorized invoice detail; retain explicit print/payment actions |
| Retainer balance and statement rows | Owner-only card and actions | Authorized ledger and movement detail; retain deposit/apply/refund actions |
| Client page link row | Copy / revoke | Authorized portal-link detail; keep revoke explicit and avoid exposing tokens in logs |
| Summary copy / print, reminder buttons | Actions | Keep actions separate from navigation |

Source lines 716–778, 948–962, 1464–1493. Portal links in this local page are illustrative. Verify live token handling separately.

## 9. Files — files

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Physical files / out / missing KPIs | Counts | File register filtered by corresponding status |
| Documents missing KPI | Count | Missing checklist items across cases |
| Tomorrow pull row | Move action | File detail with linked case, location and checkout; retain Move |
| Place / locker row | Count | File register filtered by exact location |
| Physical file row | Case cell opens case; move button | File detail and independent case link |
| Document register row | Link or location | Document metadata detail with authorized case/client links; external link only on explicit action |
| Missing document row | Open case / ask client | Checklist item in case drawer; separate document request composer |

Source lines 678–715. Restrict private document metadata and validate external link schemes before navigation.

## 10. Chamber — chamber

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Team member card / counts | Text | Member workload list filtered by member and task status |
| Pull list / all paper files | Text | File detail and linked case |
| Document row | Text | Authorized document detail |
| Backup safety card | Export, restore, lock and auto-lock | Keep explicit controls; status opens backup guidance without revealing backup contents |
| Add document | Form | Explicit creation |

Source lines 343–348, 1754–1765. Restoration needs a separate review and confirmation flow.

## 11. Reminders — reminders

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Hearing reminder row | Open composer | Case detail with hearing context; separate compose action |
| Payment reminder row | Open composer | Authorized client billing summary; separate compose action |
| Outbox row | Text | Notification detail showing channel, status and related record, with permission-safe message content |
| Composer channel links | Open external app and log action | Keep explicit; distinguish opening a composer from confirmed delivery |

Source lines 276–287, 549–568. Do not label an external app launch as verified delivery.

## 12. Activity — activity

| Surface | Current behavior | Proposed detail target |
| --- | --- | --- |
| Activity row | Open case / take charge where linked | Read-only event detail with actor, timestamp, action and linked record |
| Open case / take charge | Existing actions | Retain case drawer and separate authorized handover |
| Person and case selectors | Filter | Preserve filters and display matching scope |

Source lines 288–294, 534–539. Events without a linked ID remain readable without a fabricated target.

## 13. Reports — reports

| Surface | Proposed detail target |
| --- | --- |
| Case register row | Case drawer by case ID |
| Hearing list row | Diary date and case detail |
| Fees due aging row | Authorized case billing and aging bucket |
| Handler workload row | Handler workload list with matching court and status filters |
| Client summary row | Client drawer |
| Invoices and partial payments row | Authorized invoice detail with allocated payments |
| Orders expiring row | Order detail and linked case |
| Documents missing row | Case checklist item |
| Monthly practice row | Month-scoped breakdown by metric, with precise date basis |
| Report count, filters and print/export | Count reflects current rows; keep controls and export explicit |

Source lines 816–860, 861–888. Report rows currently contain display values. Add structured target metadata alongside values before enabling drill-down. Preserve the report's filters and fee permissions. Monthly practice uses different date fields per metric; identify the date basis in the detail.


## Detail surfaces reached from the map

| Surface | Target and independent actions |
| --- | --- |
| Case drawer | Facts and court/party roles, client link, handler, next date, locker and next action. Keep edit, take charge, notify, dispose and mark-heard actions separate. |
| Case health card | Explain score and dated reasons. Link missing documents, overdue deadlines and next-date gaps to their respective sections. Restrict fee-derived reasons. |
| Checklist row | Identify the case and checklist item; checkbox changes status explicitly. Add-document is a separate action. |
| Deadline row | Show label, due date and completion. Mark done remains an explicit action. |
| Case order, task, document and paper file rows | Link to the corresponding detail and case. Preserve document visibility and file-location permissions. |
| Case activity row | Read-only event with actor, time and related record. |
| Quotation, invoice and payment rows | Fee-authorized detail. Keep print, convert and record payment as separate controls. Include allocated payments and invoice status where available. |
| Client drawer KPI cards | Cases opens client cases, fees received opens authorized billing, missing documents opens checklist items, next hearing opens the dated diary entry. |
| Client timeline event | Link to the originating record only when its ID is present. Copy/print summary and reminder composition remain independent. |
| Retainer movement | Authorized ledger entry with type, date, method and linked invoice/case when recorded. Deposit, apply and refund require explicit forms. |
| Header search and command palette | Page results navigate, case/client results open details, action results retain an explicit action label. Preserve keyboard selection and return focus on close. |
| Header alerts / navigation | Open the matching attention queue or named page. Restore the originating page when returning from a detail. |
| Onboarding progress and chamber cards | Progress opens the matching setup checklist. Team counts open the member's task list. Dismiss and lock remain explicit controls. |

The original file also contains local demo actions and generated portal links. These targets describe intended production behavior. Verify actual server capabilities before wiring them.

## Cross-surface findings and acceptance

| Priority | Finding | Fix specification |
| --- | --- | --- |
| P1 | Many summary cards and text rows have no detail target. | Implement the mapping above with named controls and scoped lists. |
| P1 | Clickable table rows and calendar divs rely on click handlers. | Add native controls with keyboard focus, accessible names and focus restoration. |
| P1 | Nested action buttons coexist with row handlers. | Separate controls and prevent accidental navigation on action or selection. |
| P1 | Fee values appear across overview, reports, drawers and exports. | Verify permission enforcement for every surface and its drill-down; client-side masking alone is insufficient. |
| P1 | Report rows are arrays of display values. | Carry stable IDs and filter metadata, or keep the row non-interactive until identity is available. |
| P2 | Health dots and status pills have limited explanation. | Provide a labeled explanation with the applicable inputs and date context. |
| P2 | Some rows lack a stored relationship or source URL. | Show unavailable detail and avoid inventing links. |

For each page test pointer and keyboard activation, nested actions, focus return, empty and denied states, filter preservation, mobile layout and workspace switching. Verify no mutation occurs when opening details. Test fee and private-document access with distinct roles. Confirm print and export retain the selected scope and authorization.

This is a source inspection. Browser behavior, assistive technology, live permissions and server responses remain unverified.
