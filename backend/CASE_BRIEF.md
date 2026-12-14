# Case brief — deterministic hearing brief generator

Module `src/case-brief.ts`, tests `tests/case-brief.test.cjs`.
Depends on 032 (legal core), 034 (checklist + `legal_case_board` view) and
035 (`legal_case_billing` view over `legal_case_documents` + `documents` +
`invoice_balances`). **No migration, no new table, no existing file changed.**
Additive only; the route below is not registered yet.

## Honesty notes (the point of this feature)

This is the answer to "AI brief" features (e.g. LexFind-style summaries)
**without fake AI claims**:

- **No model, no generation, no legal analysis.** `buildCaseBrief()` is a
  pure function that rearranges chamber records into a hearing-ready
  markdown brief. Same records in → byte-identical markdown out.
- Every brief carries the label: *"Generated deterministically from chamber
  records — not AI-generated legal analysis. Verify every fact against the
  case file before court."* (EN and BN.)
- **Facts section = recorded fields only** (section/law, filing date,
  advocates, chamber notes, disposal). Anything not recorded is omitted or
  marked "Not recorded" — never assumed, never filled in.
- **Issues section is an explicit placeholder** for the advocate
  (checkbox prompts: relief sought, opponent's argument, authority,
  likely court questions). The system does not invent issues or advice.
- Marketing/UI copy must keep this framing: "hearing brief from your
  records", never "AI brief/summary/analysis".
- The brief is **internal chamber material** (it can contain chamber
  notes and private-document titles). It is not a client-facing document;
  do not send it through the client portal/notifications as-is.
- Bangla headings/labels are provided; recorded values (names, purposes,
  notes) stay exactly as entered. Have the chamber review BN wording
  before relying on it, same as the i18n glossary.

## API

### `buildCaseBrief(data, opts?)` — pure

`data`: `{board, detail?, diary?, orders?, checklist?, documents?,
activity?, billing?, fees_visible?, chamber_name?, today?, generated_on?}`
(row shapes mirror the tables/view columns; dates may be pg `Date`
objects or ISO strings — normalized to `YYYY-MM-DD`).

`opts`: `{lang?: 'en'|'bn' (default 'en'), today?, generated_on?}`.
No clock is read inside; `today` drives relative flags (overdue,
expiring, upcoming), so output is deterministic and testable.

Returns:

```jsonc
{
  "case_id": "…", "case_ref": "Money Suit 12/2024", "lang": "en",
  "generated_on": "2026-12-14", "today": "2026-12-14",
  "status": "running", "next_date": "2026-12-20",
  "next_purpose": "…", "client_name": "…", "handler_name": "…",
  "fees_visible": true,
  "fee_summary": { "currency": "BDT", "fee_agreed": "150000.00", … }
                 /* null when fees are not visible */,
  "counts": { "diary_entries": 2, "orders_active": 1,
              "docs_missing_required": 1, "docs_ready": 1,
              "documents_registered": 1, "activity_shown": 2 },
  "disclaimer": "Generated deterministically …",
  "sections": [ { "key": "header", "title": "Case identity",
                  "items": ["- **Parties:** …"], "markdown": "## …" }, … ],
  "markdown": "# Hearing brief — Money Suit 12/2024\n\n> …"
}
```

Sections, in order: `header` (case identity + next hearing),
`client_handler` (client, handler, paper file), `facts`,
`history` (diary, oldest first, completed/today/upcoming marks),
`orders` (active only, soonest expiry first, days-left flags),
`issues` (advocate placeholder), `documents` (checklist
missing/ready/na + document register), `fees` (gated, see below),
`next_steps`, `activity` (recent audit actions).

`next_steps` is derived only from recorded signals, urgency order:
recorded next action (overdue flagged) → next hearing (or "set the
date") → orders expiring within 14 days (incl. already expired but
still active) → missing required documents → unassigned handler →
missing paper file → fee due (only when fees visible). Disposed cases
get a single "no hearing steps" line.

User data is markdown-escaped (names, notes, labels, purposes) and
newlines are collapsed, so a party name or note cannot inject headings,
links or HTML into the rendered brief.

### `caseBrief(c, caseId, query?)` — DB entrypoint

`query`: `{lang?: 'en'|'bn'}`. Read-only; writes nothing, audits nothing.

Queries (all tenant-scoped, sequential on the transaction client):

| Source | What | Limit |
|---|---|---|
| `tenants` | chamber name, today in tenant timezone | — |
| `legal_case_board` (034 view) | identity, client, handler, file, next date/action, doc counts | 1 (404 if absent) |
| `legal_cases` | section/law, filing, advocates, notes, disposal | 1 |
| `legal_diary_entries` | recent (before today) + upcoming (from today) | 20 + 10 |
| `legal_orders` | `status='active'`, soonest expiry first | 50 |
| `legal_document_checklist` | by `sort_order` | 200 |
| `legal_documents` | register (title/type/date/paper location/private) | 100 |
| `audit_events` (+ actor name) | `entity_id = case` OR `after_data->>'case_id' = case`, newest first | 15 |
| `legal_case_billing` (035 view) | quoted/invoiced/paid/outstanding + counts | 1, fees only |

Activity deliberately shows **action + entity type + actor + time only**.
`after_data` is matched on but never selected or dumped (fee amounts and
notes live there).

## Permissions

Mirrors `legal.ts` / `chamber.ts` / `legal-billing.ts`:

- `legal:read` required to generate a brief at all.
- `legal:fees` additionally gates every fee figure. Without it:
  fee columns are **not selected** from the board view, the billing view
  is **never queried**, the fee section is a redaction note
  ("Fee figures are not shown — they require the legal:fees
  permission"), `fee_summary` is `null`, the fee next-step is omitted,
  and fee-related audit actions (`legal.retainer.*`, `legal.payment.*`,
  `legal.invoice.*`, `legal.quotation.*`) are filtered out in SQL and
  again in the pure layer.
- Defense in depth: `buildCaseBrief` itself drops all fee figures when
  `fees_visible` is not `true`, even if the caller passed them in
  (covered by tests).

## Route to register (parent: apply in `src/main.ts`)

Not registered by this change (additive-only constraint). Add the import
next to the other legal imports:

```ts
import * as caseBrief from './case-brief';
```

And the route with the other `legal/cases/:id/…` routes (e.g. after
`legalCaseHealth`, before the `legal/:resource` catch-all):

```ts
@Get('legal/cases/:id/brief') legalCaseBrief(@Headers('authorization') a:string,@Headers('x-workspace') t:string,@Param('id') id:string,@Query() q:Record<string,unknown>){return transaction(a,t,c=>caseBrief.caseBrief(c,parse(uuid,id),q));}
```

That gives `GET /v1/legal/cases/:id/brief?lang=en|bn`
(`lang` defaults to `en`; anything else is a 400 via zod).

## Limits / known gaps

- History is capped (20 recent + 10 upcoming diary entries) and the
  section says so; it is a hearing brief, not a full case export.
- No cause-list/listed status, deadlines (037), retainer balance or
  notification history in v1 — all are record sources that can be added
  as sections later without changing the contract. Retainer balance in
  particular must stay behind `legal:fees` if added.
- Dates are ISO `YYYY-MM-DD` as recorded; activity times are formatted
  in the tenant timezone. No date localization beyond EN/BN headings.
- Print/PDF rendering is a UI concern: render `markdown` (or the
  structured `sections`) — the disclaimer and issues placeholder must
  survive into any print view.

## Verification

```sh
cd backend
node --test tests/case-brief.test.cjs   # 9 tests, vm-extracted pure fns
npx tsc --noEmit                        # clean
```
