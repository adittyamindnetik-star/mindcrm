# Chamber operations — backend

Migration `db/034_chamber_ops.sql`, module `src/chamber.ts`. Built from the
client's requirements: one view of all clients/cases, who handles which case,
hearing dates, physical file folder/locker, document checklist, payment due,
next course of action, WhatsApp/email/SMS notifications and reminders from the
portal, and an activity log so anyone can take charge if the handler is missing.
Depends on `032_legal.sql`; apply after it. Permissions mirror `legal.ts`:
`legal:read` / `legal:write`, `legal:fees` gates every fee figure.

## Data model (034)

- `legal_cases.next_action` / `next_action_due` — next course of action + by
  when. Handler is the existing `responsible_id`.
- `legal_document_checklist` — per case: label, required, status
  `missing|received|na`, optional link to a `legal_documents` row,
  `received_at`, `updated_by`. Unique label per case.
- `legal_notifications` — outbox: party/case, channel `whatsapp|email|sms`,
  kind `hearing|payment|document|general|handover`, lang `en|bn`, recipient,
  subject, body, status `draft|queued|sent|failed`, `scheduled_for`,
  `provider_ref`, `error`, `attempt_count`, `created_by`, `sent_at`.
- `legal_case_board` view (`security_invoker`, RLS applies) — one row per
  case: client + phone/email/contact preference, handler name, next hearing,
  paper `file_no` + `file_place` (folder/locker) + file status, fee
  agreed/received/due, `docs_missing`/`docs_total`, next order expiry,
  next action. This powers the one-view board.
- RLS enable+force + `tenant_scope` + runtime grants, same as 032.

## Module functions (`src/chamber.ts`)

- `caseBoard(c, query)` — filters `status, court_system, handler_id,
  client_id, q` (searches client, parties, case no, file no/place, handler),
  paging. Fee fields stripped without `legal:fees`.
- `clientBoard(c, query)` — one row per client with their cases nested
  (handler, hearing, file place, next action, fee due, docs missing).
- `setNextAction(c, caseId, {next_action, next_action_due})`
- Checklist: `listChecklist`, `seedChecklist` (defaults: Vakalatnama, plaint/
  petition copy, NID, annexures, court fee receipt, previous order),
  `addChecklistItem`, `updateChecklistItem` (status flips stamp
  `received_at`).
- Notifications: `createNotification` — channel defaults to the client's
  contact preference, recipient defaults to phone/email on file, body renders
  from template (EN/Bangla) unless `body` given; document kind auto-lists
  missing required checklist items; payment kind uses board fee due; hearing
  kind uses next date/purpose/court. Returns row + `send_link`
  (`wa.me` / `mailto:` / `sms:`) so staff can send from their own app today.
  `listNotifications` (filters status/channel/kind/case/party),
  `markNotification` (`queued|sent|failed`, provider_ref, error, attempts).
- `remindersDue(c)` — hearings today+tomorrow (tell_client only), payments
  due (fees permission), orders expiring ≤3 days, documents missing, next
  actions due.
- `queueHearingReminders(c, {lang, channel})` — queues tomorrow's hearing
  reminders; idempotent per day per case; returns created + skipped reasons.
- `handoverCase(c, caseId, {to_member_id, reason, notify_client, lang,
  next_action, next_action_due})` — reassigns handler, audits
  `legal.case.handover` with from/to/reason, drafts a client notification
  (status `draft`, never auto-sent) unless `notify_client:false`.
- `caseTimeline(c, caseId, query)` — case board row + merged timeline:
  audit events, notifications, diary entries, checklist changes, newest
  first, with actor names. This is the "anyone can take charge" log.
- `handlerLoad(c)` — per-member running cases / hearings soon / docs
  missing, plus unassigned count.
- Pure helpers: `renderTemplate`, `normalizePhone` (BD local → 880…),
  `waLink`, `mailtoLink`, `smsLink`, `sendLink`, `caseRef`.

## Routes to register in main.ts (integration step, not done here)

```ts
import * as chamber from './chamber';
// inside Api controller, same header pattern as legal routes:
@Get('legal/board') board(...)              // chamber.caseBoard
@Get('legal/clients-board') clientsBoard()  // chamber.clientBoard
@Get('legal/reminders') reminders()         // chamber.remindersDue
@Post('legal/reminders/hearings') queueHearings() // chamber.queueHearingReminders
@Get('legal/handlers') handlers()           // chamber.handlerLoad
@Patch('legal/cases/:id/next-action')       // chamber.setNextAction
@Post('legal/cases/:id/handover')           // chamber.handoverCase
@Get('legal/cases/:id/timeline')            // chamber.caseTimeline
@Get('legal/cases/:id/checklist')           // chamber.listChecklist
@Post('legal/cases/:id/checklist/seed')     // chamber.seedChecklist
@Post('legal/cases/:id/checklist')          // chamber.addChecklistItem
@Patch('legal/checklist/:id')               // chamber.updateChecklistItem
@Get('legal/notifications')                 // chamber.listNotifications
@Post('legal/notifications')                // chamber.createNotification
@Patch('legal/notifications/:id')           // chamber.markNotification
```

Register the specific `legal/board|reminders|handlers|notifications|checklist`
routes **before** the generic `legal/:resource` routes in main.ts, or Nest
will match them as resources.

## Sending for real (worker)

The outbox + deep links work with zero provider setup: staff click the
WhatsApp/email/SMS link, send from their own account, then mark sent.
Automated sending is `src/notification-worker.ts` + `scripts/notify-worker.cjs`:

- **Dry-run is the default.** Unless `NOTIFY_DRY_RUN=0` (or false/no/off;
  `MINDCRM_NOTIFICATION_DRY_RUN` honoured as fallback) the worker only
  reports due queued rows — no provider call, no writes, attempts untouched.
- Claim: short transaction, `FOR UPDATE SKIP LOCKED`, lease by pushing
  `scheduled_for` 5 min out + `attempt_count+1`; send outside the
  transaction; completion UPDATE marks `sent` (+`provider_ref`), re-queues
  with exponential backoff (1m→1h cap, max 5 attempts), or `failed`.
  At-least-once delivery: a crash after provider accept can duplicate a
  reminder when the lease expires. No schema change was needed.
- Per-tenant sessions set the RLS tenant context; one chamber's failure
  does not stop the others. Exit codes: 0 ok, 2 some terminal failures,
  1 config/DB failure. One JSON log line per run.
- Cron (Asia/Dhaka): `*/5 * * * *` notify-worker; schedule
  `queueHearingReminders` each evening (tenant timezone) to fill the queue.
- Limits: WhatsApp rows carry no template variables yet (approved template
  sent with no body parameters); live email needs a host-injected SMTP
  transport, not available from the CLI. Provider config:
  `docs/legal/NOTIFICATION_PROVIDERS.md`.

Health: `src/legal-health.ts` `legalHealth(db,{tenantId})` — migration
level (marker tables, expected 35), cause-list last run, notification
queue counts, module list; `status: ok|degraded` with `reasons`. Register
in main.ts as `@Get('legal/health')` inside `transaction()` (legal:read or
Admin) so counts are chamber-scoped; not wired yet (additive-only change).
