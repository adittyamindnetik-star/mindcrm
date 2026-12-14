# Legal query and load-test plan

**Status: static review only.** No production data, query plans, load test, or
037 migration was run. All index proposals and targets below remain unverified.

## Existing index review

Migrations 032–035 already define these relevant access paths:

- Cases: register by tenant/court/status/next date; party/status; running
  next-date partial index; handler/status; next-action due; case-to-matter.
- Matters: tenant/status/created and tenant/party.
- Diary: tenant/date/source and tenant/case/date.
- Orders: active expiry; files by tenant/case/status; documents by case/type.
- Checklist and notifications: tenant/case/status, missing status, queue date,
  party/case creation time.
- Billing links by tenant/case/kind/creation time; cause-list queue/case indexes.
- `audit_entity` already covers tenant/entity type/entity ID/created time for
  timeline lookups. Do not add a duplicate index for it.

## Proposed migration 037

`backend/db/037_legal_query_indexes.sql` contains three candidates based on
source query filters: matter diary by tenant/matter/date, matters by handler and
status, and paper files by tenant/client/status/place. The migration uses
`CREATE INDEX CONCURRENTLY IF NOT EXISTS` outside a transaction to reduce write
blocking. It is a **draft**, and the existing Phase 14 runner refuses migrations
above the reviewed set.

Before approval, use a restored staging copy with representative row counts;
compare `EXPLAIN (ANALYZE, BUFFERS)` before/after for matter diary, handler
filtered matter list and client file register with/without party links. Check
`pg_stat_user_indexes`, write amplification, index size and vacuum behavior.
Concurrent index creation can leave an invalid index after interruption; inspect
`pg_index.indisvalid` and drop invalid candidates concurrently before retrying.
Do not apply solely because a proposed index exists here.

## Pagination and result-size audit

| Endpoint/group | Current behavior from source | Risk / follow-up |
|---|---|---|
| Legal generic resource/client lists | `limit` max 100, default 50; `offset` max 100000 | Offset cost rises on deep pages; consider cursor pagination only after contract review. |
| Chamber case/client boards | `limit` max 200, default 100; offset up to 100000 | Nested client board can return many cases per client; profile response size. |
| Cause-list confirmation queue | Paged, max 100 per source helper | Preserve bounded list responses. |
| Case timeline | `limit` max 500, no offset parameter | Newest events only; provide a cursor before large histories need older pages. |
| Client file register | `limit` max 500 with offset | Pull-list aggregation may scan beyond the visible page; inspect count-query cost. |
| Court diary | Day/week/month range, no page limit | A busy monthly view can return many rows; add bounded paging if measured. |
| Reports and CSV | No row limit/pagination in report contract | Large register/monthly reports can consume memory; enforce a maximum range or stream/paginate after contract review. |
| Conflict search | Text matching on normalized names | Leading-wildcard search may scan; test realistic chamber sizes before considering `pg_trgm`/normalization changes. |

These observations are a source-code audit, not a measured latency claim.

## k6 read-only load profile

`deploy/k6/legal-read-load.js` sends authenticated GETs to board, one-day diary
and one-day register report. It requires explicit `LOAD_TEST_APPROVED=YES`,
`TARGET_URL`, `TARGET_DATE`, `WORKSPACE_ID` and a short-lived `API_TOKEN`. Use a
staging workspace with fictional or minimized data, no concurrent writes, and
an owner-approved test window. Do not use a production URL without a separate
written capacity plan. The script does not log response bodies or change data.

```sh
k6 run deploy/k6/legal-read-load.js \
  -e LOAD_TEST_APPROVED=YES \
  -e TARGET_URL=https://staging.example.invalid \
  -e TARGET_DATE=2026-12-15 \
  -e WORKSPACE_ID=00000000-0000-4000-8000-000000000001 \
  -e API_TOKEN="$SHORT_LIVED_STAGING_TOKEN"
```

Targets are initial proposals, not service-level commitments: 10 peak virtual
users after ramp-up, p95 under 1000 ms for each endpoint, and under 1% failed
requests. Capture k6 summary, database CPU/IO, pool saturation, query stats and
response sizes. Repeat at increasing concurrency only after reviewing the
first run. Tune targets from a baseline and the chamber's agreed workflow.

## Unverified

No representative data set, PostgreSQL query plans, production pool size,
capacity baseline, k6 runtime, index write cost or target latency has been
measured. The draft indexes have not been applied.
