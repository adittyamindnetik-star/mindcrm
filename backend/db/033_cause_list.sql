-- Supreme Court cause-list ingest (Appellate + High Court Division).
-- Entries and fetch runs are GLOBAL public court-list data (no tenant);
-- matches are tenant-scoped and link an entry to a tenant's legal_cases row.
-- Source: official supremecourt.gov.bd HTML lists; see backend/CAUSE_LIST.md.
-- PostgreSQL 15+. Run as migration owner, never as the runtime role.
BEGIN;

-- One row per fetch attempt of one bench list for one date.
CREATE TABLE mindcrm.cause_list_fetch_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division text NOT NULL CHECK(division IN ('appellate','high_court')),
  court_id integer NOT NULL CHECK(court_id>0),
  list_date date NOT NULL,
  source_url text NOT NULL,
  status text NOT NULL DEFAULT 'running'
    CHECK(status IN ('running','succeeded','unchanged','failed')),
  http_status integer CHECK(http_status BETWEEN 100 AND 599),
  raw_sha256 text CHECK(raw_sha256 IS NULL OR raw_sha256 ~ '^[0-9a-f]{64}$'),
  entry_count integer NOT NULL DEFAULT 0 CHECK(entry_count>=0),
  error text,
  started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(finished_at IS NULL OR finished_at>=started_at)
);
CREATE INDEX cause_list_fetch_runs_lookup
  ON mindcrm.cause_list_fetch_runs(division,court_id,list_date,started_at DESC);

-- Parsed cause-list rows. case_no/case_year are NULL for no-number matters
-- (In re / Tender / "No Number ........ /2026"); case_cell_raw always kept.
-- connected_refs: [{"caseType":"civil petition","caseNo":2737,"caseYear":2026,
-- "qualifier":null}, ...] expanded from "With C.P.2737-38/26" style text.
CREATE TABLE mindcrm.cause_list_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  division text NOT NULL CHECK(division IN ('appellate','high_court')),
  court_id integer NOT NULL CHECK(court_id>0),
  list_date date NOT NULL,
  court_label text, bench_label text, heading text,
  serial_no integer CHECK(serial_no IS NULL OR serial_no>0),
  case_type_raw text, case_type_canonical text,
  case_no integer CHECK(case_no IS NULL OR case_no>0),
  case_year integer CHECK(case_year IS NULL OR case_year BETWEEN 1900 AND 2100),
  qualifier text,
  connected_refs jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK(jsonb_typeof(connected_refs)='array'),
  case_cell_raw text NOT NULL, parties_raw text,
  advocate_raw text, result_raw text,
  source_url text NOT NULL,
  -- App-computed sha256 of division|court_id|list_date|serial|case_cell|parties;
  -- re-fetching an unchanged list upserts instead of duplicating.
  entry_hash text NOT NULL UNIQUE CHECK(entry_hash ~ '^[0-9a-f]{64}$'),
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK((case_no IS NULL)=(case_year IS NULL))
);
-- Exact-matcher lookup: division + canonical type + number + year.
CREATE INDEX cause_list_entries_identity
  ON mindcrm.cause_list_entries(division,case_type_canonical,case_no,case_year,list_date)
  WHERE case_no IS NOT NULL;
-- Fuzzy candidate lookup: number + year regardless of type.
CREATE INDEX cause_list_entries_number
  ON mindcrm.cause_list_entries(division,case_no,case_year,list_date)
  WHERE case_no IS NOT NULL;
CREATE INDEX cause_list_entries_browse
  ON mindcrm.cause_list_entries(list_date,division,court_id,serial_no);

-- Tenant-scoped match / Confirm queue. tier='exact'|'connected' rows are
-- auto_matched (alertable); tier='fuzzy' rows start 'pending' and must be
-- confirmed by a human before any alert. Rejected rows are kept so the same
-- fuzzy pair is never re-proposed.
CREATE TABLE mindcrm.cause_list_matches (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES mindcrm.cause_list_entries(id),
  case_id uuid NOT NULL,
  tier text NOT NULL CHECK(tier IN ('exact','connected','fuzzy')),
  status text NOT NULL DEFAULT 'pending'
    CHECK(status IN ('auto_matched','pending','confirmed','rejected')),
  reason text NOT NULL, score numeric(5,4) CHECK(score IS NULL OR score BETWEEN 0 AND 1),
  diary_entry_id uuid, alerted_at timestamptz,
  decided_by uuid, decided_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,entry_id,case_id),
  CHECK(tier='fuzzy' OR status<>'pending'),
  CHECK(status NOT IN ('confirmed','rejected') OR decided_at IS NOT NULL),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,diary_entry_id) REFERENCES mindcrm.legal_diary_entries(tenant_id,id),
  FOREIGN KEY (tenant_id,decided_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX cause_list_matches_confirm_queue
  ON mindcrm.cause_list_matches(tenant_id,status,created_at) WHERE status='pending';
CREATE INDEX cause_list_matches_case
  ON mindcrm.cause_list_matches(tenant_id,case_id,created_at DESC);

-- RLS: matches are tenant-scoped like every other tenant table (001/032).
ALTER TABLE mindcrm.cause_list_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.cause_list_matches FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.cause_list_matches
  USING(tenant_id=mindcrm.current_tenant())
  WITH CHECK(tenant_id=mindcrm.current_tenant());
REVOKE ALL ON mindcrm.cause_list_matches FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON mindcrm.cause_list_matches TO mindcrm_runtime;

-- Entries/fetch runs are global public data: every tenant may read them for
-- browsing/matching. Writes happen only from the ingest job; the permissive
-- policy exists because the job currently shares the runtime role — tighten
-- to a dedicated job role before commercial launch (see CAUSE_LIST.md).
DO $$ DECLARE tbl text; BEGIN
  FOREACH tbl IN ARRAY ARRAY['cause_list_entries','cause_list_fetch_runs'] LOOP
    EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
    EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
    EXECUTE format('CREATE POLICY global_cause_list ON mindcrm.%I USING(true) WITH CHECK(true)',tbl);
    EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE ON mindcrm.%I TO mindcrm_runtime',tbl);
  END LOOP;
END $$;

COMMIT;
