# Legal layer (chamber CRM) — backend

Migration `db/032_legal.sql`, API module `src/legal.ts`, routes in `src/main.ts`
under `/v1/legal/...`. Built 2026-12-14 against the LexFlow BD audit
(`~/workspace/mindcrm-audit/LEXFLOW_AUDIT.md`). Apply migrations in numeric
order; 032 depends on 001 (tenants/members/parties/audit) and 010 (attachments).

## Client model decision: extend `parties`, do not fork

A legal client **is** a `mindcrm.parties` row with `is_customer=true`, plus a
1:1 `legal_client_profiles` row (client_type, referred_by, contact_pref,
address, notes). Justification: parties already carry tenant isolation,
contacts, addresses, owner, and every commercial document/invoice FK; a
separate `legal_clients` table would duplicate identity, break conflict
search across organizations/suppliers, and force sync code. Existing
organizations convert in place via `POST /v1/legal/clients {party_id}`.
Client IDs in the legal API are party IDs.

## Data model

All tables: composite `(tenant_id,id)` PK, composite tenant FKs, RLS
`tenant_scope` (enable+force), `REVOKE ALL FROM PUBLIC`,
`GRANT SELECT,INSERT,UPDATE TO mindcrm_runtime`, `version` + `updated_at`
where mutable. Every write emits an `audit_events` row.

| Table | Purpose / key fields |
|---|---|
| `legal_client_profiles` | PK `(tenant_id,party_id)`; client_type individual/company/other, referred_by, contact_pref whatsapp/phone/email, address, notes |
| `legal_matters` | Pre-filing intake: title, party_id (client), opposite_party (+generated normalized), nature, status new/in_progress/waiting/filed/closed, responsible_id, opened_on |
| `legal_cases` | court_system appellate/high_court/judge_court/tribunal, case_type (stored lowercase), case_no, case_year, party_a/party_b (+normalized), appear_for party_a/party_b/other, district, court_name (bench), section_law, filing_date, next_date, next_purpose, opposite_advocate, instructing_advocate, status running/disposed, disposed_on/reason, fee_agreed, fee_received, currency (default BDT), tell_client (default true), is_own_case, matter_id (unique per tenant — one case per matter), party_id, responsible_id. Unique register identity `(tenant,court_system,case_type,case_no,case_year)` |
| `legal_diary_entries` | case_id and/or matter_id, entry_date, entry_time, source manual/listed, purpose, court_name, completed. `listed` is reserved for cause-list matches (migration 033) |
| `legal_orders` | Expiring relief: case_id, order_type (bail/stay/injunction/… free text), granted_on, expires_on, runs_till_next_date, status active/closed |
| `legal_paper_files` | file_no (unique per tenant), title, case_id, party_id, place (free text shelf/almari), status in_place/out/missing |
| `legal_documents` | Typed register: doc_type petition/affidavit/order/judgment/vakalatnama/deed/agreement/notice/other, case/matter/party links, at least one of link_url / paper_location / attachment_id (FK to existing attachments), is_private + owner_id, doc_date |
| `legal_client_portal_links` | party_id, label, `token_hash` (SHA-256 hex only), expires_at, revoked_at, last_used_at, created_by |

Party-role labels are a UI concern driven by `court_system`:
appellate/high_court → Petitioner/Appellant vs Respondent;
judge_court → Plaintiff/Complainant vs Defendant/Accused; tribunal → Applicant vs Opposite party.
`appear_for` says which side the chamber represents.

## Permissions

- `legal:read`, `legal:write` — register access. Migration seeds both (scope
  `all`) onto the existing `Member` role of every current tenant (pattern of
  031). New tenants provisioned later need the same grant; Admin bypasses.
- `legal:fees` — **not** seeded to Member. Without it: fee fields are stripped
  from case/client responses, submitting fee fields is rejected, and
  `GET /v1/legal/fees` is forbidden. Grant it to owner/admin-equivalent roles.
- Private documents (`is_private`) are visible only to their owner (or Admin),
  enforced in list and update.

## API

Auth/workspace headers as everywhere (`Authorization: Bearer …`,
`x-workspace: <tenant uuid>`), except the public portal read.
Money is a decimal string (`"150000.00"`), dates `YYYY-MM-DD`.
Lists accept `limit` (1–100, default 50), `offset`, `q` (substring search),
plus the filters noted. Updates accept the house envelope
`{version, changes:{…}}` or a flat partial body with optional `version`;
a stale version returns 409.

### Dashboards / queues
- `GET /v1/legal/today?date=` — date defaults to today in tenant timezone.
  Returns counts, needs_date_count, diary_listed, diary_manual,
  cases_next_date, expiring_orders (expires ≤ date+3, incl. overdue),
  tasks_due (existing tasks due ≤ date, tenant timezone).
- `GET /v1/legal/needs-date?limit&offset` — running cases with no next_date
  or an overdue next_date (`overdue:true`), oldest first.
- `GET /v1/legal/pull-list?date=` — paper files (not missing) whose case is
  listed/next on that date (default tomorrow), flat `files` + grouped by place.
- `GET /v1/legal/fees` — legal:fees only. Totals by currency, by_client,
  aging buckets (0–30/31–60/61–90/90+, measured from case creation — there is
  no fee-due-date field yet).
- `GET /v1/legal/conflicts?q=` — see below.

### Clients
- `GET /v1/legal/clients?q&client_type&active` — includes cases/matters counts
  and fee_due (fee_due stripped without legal:fees).
- `POST /v1/legal/clients` — `{legal_name,email?,phone?,client_type?,
  referred_by?,contact_pref?,address?,notes?}` or `{party_id,…}` to convert an
  existing organization. Response includes `conflict_warnings` (opposite-party
  matches for the client name).
- `PATCH /v1/legal/clients/:id` — party fields (legal_name/email/phone/active)
  and profile fields in one call.

### Register resources (list/create/update)
`GET|POST /v1/legal/:resource`, `PATCH /v1/legal/:resource/:id` where
resource ∈ `matters`, `cases`, `diary`, `orders`, `paper-files`, `documents`.
Filters: matters `status,party_id,responsible_id`; cases
`status,court_system,party_id,responsible_id`; diary
`case_id,matter_id,source,from,to`; orders `case_id,status` (rows include
`days_left`, `alert_level` overdue/today/within_3_days/ok/closed);
paper-files `status,case_id,party_id,place`; documents
`doc_type,case_id,matter_id,party_id`. Case rows include `client_name`,
`fee_due` (permission-gated). Matter create returns `conflict_warnings` for
the opposite party; case create warns when party_b matches an existing client.
Creating a diary entry for a running case moves its `next_date`/`next_purpose`
forward to that entry (never backward).

### Workflows
- `POST /v1/legal/matters/:id/file` — body = case fields (court_system,
  case_type, case_no, case_year, party_a required). Creates the case linked to
  the matter, defaults party_id/opposite party from the matter, sets matter
  status `filed`. 409 if already filed/closed or register identity duplicates.
- `POST /v1/legal/cases/:id/dispose` — `{disposed_on?,reason?}`; 409 if
  already disposed.

### Conflict check
`GET /v1/legal/conflicts?q=<name>` normalizes (lowercase, punctuation
stripped, spaces collapsed) and searches legal clients, other parties
(organizations/suppliers), matter opposite parties, case parties, and
opposite advocates. A hit requires containment either way or every query
token (≥3 chars) appearing in the name. Risk: exact match against a client or
opposite party = `high`; exact other / containment against client/opposite =
`medium`; token-only = `low`. Response: `{query,normalized,highest_risk,
matches:[{kind,id,name,context,risk,exact}]}`. This is the explicit conflict
check the reference product lacks; it is name-based only — same-name different
people will flag, which is the safe direction for intake.

### Client portal links
- `POST /v1/legal/clients/:id/portal-links` `{label?,expires_at?}` → returns
  the raw `token` **once**; only its SHA-256 hash is stored or audited.
- `GET /v1/legal/clients/:id/portal-links` — metadata only, never hashes.
- `POST /v1/legal/portal-links/:id/revoke` — immediate, irreversible.
- `GET /v1/legal/portal/:token` — public (no auth headers). Resolved by the
  `SECURITY DEFINER` function `mindcrm.legal_portal_view(hash)`, which returns
  only that client's name, total fee due, and `tell_client` cases
  (court, case ref, next date/purpose, status, fee due); revoked/expired/
  unknown tokens 404 identically. Treat the link as a bearer secret: anyone
  holding it sees that client's page until revoked/expired.

## Not in this layer (known gaps / next steps)

- Cause-list ingest/matching is migration 033 + `src/cause-list.ts` (separate
  work); it should write `legal_diary_entries` with `source='listed'` and move
  `legal_cases.next_date` through the same forward-only rule.
- No alert scheduler: order/diary alert levels are computed on read; evening-
  before push/email needs a jobs worker + notification channel.
- No court holiday/vacation calendar table yet; diary is date-only + optional time.
- Document file upload is not wired to legal documents (attachment_id can
  reference an existing attachment; uploads still attach to commercial
  documents). Templates/drafting/e-sign: none.
- Fee aging uses case creation date; no retainer/trust ledger, receipts, or
  payment recording against cases (fee_received is a maintained total).
- Paper-file places are free text (no places/numbering-scheme tables).
- Chamber supervision (assign→review→send-back), internal messages, and
  team reports reuse existing tasks/audit only partially; not built here.
- Register import (PDF/Excel/CSV) not built.
- SQL has not been run against a live PostgreSQL in this environment;
  compile (`tsc --noEmit`) and source tests pass. First deploy must run
  migrations 001–033 on a disposable database and smoke-test the endpoints,
  especially RLS grants, generated normalized columns, and the portal function
  under the `mindcrm_runtime` role.
