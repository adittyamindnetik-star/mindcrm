-- Legal layer (chamber CRM): clients, matters, cases, diary, orders,
-- paper files, document register, client portal links.
-- Clients reuse mindcrm.parties (is_customer) + legal_client_profiles;
-- see backend/LEGAL.md for the rationale. PostgreSQL 15+.
-- Run as migration owner, never as the web application's runtime role.
BEGIN;

-- Legal profile extending an existing party (the client). One row per client.
CREATE TABLE mindcrm.legal_client_profiles (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  party_id uuid NOT NULL,
  client_type text NOT NULL DEFAULT 'individual' CHECK(client_type IN ('individual','company','other')),
  referred_by text, contact_pref text NOT NULL DEFAULT 'phone' CHECK(contact_pref IN ('whatsapp','phone','email')),
  address text, notes text,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,party_id),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id)
);

-- Pre-filing work. On filing, a legal_cases row links back via matter_id and
-- this record's status becomes 'filed' (history stays on one record).
CREATE TABLE mindcrm.legal_matters (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 250),
  party_id uuid, opposite_party text, nature text,
  opposite_party_norm text GENERATED ALWAYS AS
    (btrim(regexp_replace(regexp_replace(lower(opposite_party),'[^[:alnum:] ]+',' ','g'),' +',' ','g'))) STORED,
  status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','in_progress','waiting','filed','closed')),
  responsible_id uuid, opened_on date NOT NULL DEFAULT current_date, notes text,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,responsible_id) REFERENCES mindcrm.members(tenant_id,id)
);

-- Filed cases. Court-first: court_system drives party-role labels in the UI
-- (petitioner/respondent, plaintiff/complainant vs defendant/accused, ...).
CREATE TABLE mindcrm.legal_cases (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  matter_id uuid, party_id uuid,
  court_system text NOT NULL CHECK(court_system IN ('appellate','high_court','judge_court','tribunal')),
  case_type text NOT NULL CHECK(length(btrim(case_type)) BETWEEN 1 AND 100),
  case_no text NOT NULL CHECK(length(btrim(case_no)) BETWEEN 1 AND 50),
  case_year integer NOT NULL CHECK(case_year BETWEEN 1900 AND 2100),
  party_a text NOT NULL CHECK(length(btrim(party_a)) BETWEEN 1 AND 500), party_b text,
  party_a_norm text GENERATED ALWAYS AS
    (btrim(regexp_replace(regexp_replace(lower(party_a),'[^[:alnum:] ]+',' ','g'),' +',' ','g'))) STORED,
  party_b_norm text GENERATED ALWAYS AS
    (btrim(regexp_replace(regexp_replace(lower(party_b),'[^[:alnum:] ]+',' ','g'),' +',' ','g'))) STORED,
  appear_for text NOT NULL DEFAULT 'party_a' CHECK(appear_for IN ('party_a','party_b','other')),
  district text, court_name text, section_law text,
  filing_date date, next_date date, next_purpose text,
  opposite_advocate text, instructing_advocate text,
  status text NOT NULL DEFAULT 'running' CHECK(status IN ('running','disposed')),
  disposed_on date, dispose_reason text,
  fee_agreed numeric(18,2) NOT NULL DEFAULT 0 CHECK(fee_agreed>=0),
  fee_received numeric(18,2) NOT NULL DEFAULT 0 CHECK(fee_received>=0),
  currency char(3) NOT NULL DEFAULT 'BDT' CHECK(currency ~ '^[A-Z]{3}$'),
  tell_client boolean NOT NULL DEFAULT true, is_own_case boolean NOT NULL DEFAULT true,
  responsible_id uuid, notes text,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,court_system,case_type,case_no,case_year),
  CHECK(status='running' OR disposed_on IS NOT NULL),
  FOREIGN KEY (tenant_id,matter_id) REFERENCES mindcrm.legal_matters(tenant_id,id),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,responsible_id) REFERENCES mindcrm.members(tenant_id,id)
);
-- One filed case per matter.
CREATE UNIQUE INDEX legal_case_one_per_matter ON mindcrm.legal_cases(tenant_id,matter_id) WHERE matter_id IS NOT NULL;

-- Hearing diary. source='listed' is reserved for cause-list matches
-- (Phase 2); tonight everything entered by hand is 'manual'.
CREATE TABLE mindcrm.legal_diary_entries (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid, matter_id uuid,
  entry_date date NOT NULL, entry_time time,
  source text NOT NULL DEFAULT 'manual' CHECK(source IN ('manual','listed')),
  purpose text, court_name text, notes text,
  completed boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(case_id IS NOT NULL OR matter_id IS NOT NULL),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,matter_id) REFERENCES mindcrm.legal_matters(tenant_id,id)
);

-- Expiring relief (bail, stay, injunction, ...). Alerts are computed from
-- expires_on (3 days before and on the day); no scheduler state stored here.
CREATE TABLE mindcrm.legal_orders (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL, matter_id uuid,
  order_type text NOT NULL CHECK(length(btrim(order_type)) BETWEEN 1 AND 100),
  granted_on date, expires_on date NOT NULL,
  runs_till_next_date boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','closed')),
  notes text,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(granted_on IS NULL OR expires_on>=granted_on),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,matter_id) REFERENCES mindcrm.legal_matters(tenant_id,id)
);

-- Physical paper files (hybrid paper+digital chamber).
CREATE TABLE mindcrm.legal_paper_files (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  file_no text NOT NULL CHECK(length(btrim(file_no)) BETWEEN 1 AND 100),
  title text, case_id uuid, party_id uuid,
  place text, status text NOT NULL DEFAULT 'in_place' CHECK(status IN ('in_place','out','missing')),
  notes text,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,file_no),
  CHECK(case_id IS NOT NULL OR party_id IS NOT NULL OR title IS NOT NULL),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id)
);

-- Document register: typed link, paper location, or existing attachment.
-- Unlike the reference product, real file storage stays possible via
-- attachment_id (mindcrm.attachments) once uploads are wired to legal docs.
CREATE TABLE mindcrm.legal_documents (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 250),
  doc_type text NOT NULL DEFAULT 'other' CHECK(doc_type IN
    ('petition','affidavit','order','judgment','vakalatnama','deed','agreement','notice','other')),
  case_id uuid, matter_id uuid, party_id uuid,
  link_url text, paper_location text, attachment_id uuid,
  is_private boolean NOT NULL DEFAULT false, owner_id uuid,
  doc_date date, notes text,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(link_url IS NOT NULL OR paper_location IS NOT NULL OR attachment_id IS NOT NULL),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,matter_id) REFERENCES mindcrm.legal_matters(tenant_id,id),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,attachment_id) REFERENCES mindcrm.attachments(tenant_id,id),
  FOREIGN KEY (tenant_id,owner_id) REFERENCES mindcrm.members(tenant_id,id)
);

-- Revocable client-page links. Only the SHA-256 hash of the token is stored;
-- the raw token is returned once at creation and never persisted or logged.
CREATE TABLE mindcrm.legal_client_portal_links (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL, label text,
  token_hash text NOT NULL CHECK(token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz, revoked_at timestamptz, last_used_at timestamptz,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,token_hash),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_portal_token_lookup ON mindcrm.legal_client_portal_links(token_hash) WHERE revoked_at IS NULL;

CREATE INDEX legal_matters_status ON mindcrm.legal_matters(tenant_id,status,created_at DESC);
CREATE INDEX legal_matters_party ON mindcrm.legal_matters(tenant_id,party_id);
CREATE INDEX legal_cases_register ON mindcrm.legal_cases(tenant_id,court_system,status,next_date);
CREATE INDEX legal_cases_party ON mindcrm.legal_cases(tenant_id,party_id,status);
CREATE INDEX legal_cases_next_date ON mindcrm.legal_cases(tenant_id,next_date) WHERE status='running';
CREATE INDEX legal_diary_date ON mindcrm.legal_diary_entries(tenant_id,entry_date,source);
CREATE INDEX legal_diary_case ON mindcrm.legal_diary_entries(tenant_id,case_id,entry_date);
CREATE INDEX legal_orders_expiry ON mindcrm.legal_orders(tenant_id,expires_on) WHERE status='active';
CREATE INDEX legal_paper_case ON mindcrm.legal_paper_files(tenant_id,case_id,status);
CREATE INDEX legal_documents_case ON mindcrm.legal_documents(tenant_id,case_id,doc_type);

-- Public client-page read. SECURITY DEFINER so an unauthenticated link holder
-- can resolve exactly one client by token hash without tenant context; the
-- function returns only that client's tell_client cases and fee due, and
-- nothing for revoked/expired/unknown tokens.
CREATE FUNCTION mindcrm.legal_portal_view(p_token_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=mindcrm,pg_temp AS $$
DECLARE link mindcrm.legal_client_portal_links%ROWTYPE; result jsonb;
BEGIN
  SELECT * INTO link FROM mindcrm.legal_client_portal_links
   WHERE token_hash=p_token_hash AND revoked_at IS NULL
     AND (expires_at IS NULL OR expires_at>now());
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE mindcrm.legal_client_portal_links SET last_used_at=now()
   WHERE tenant_id=link.tenant_id AND id=link.id;
  SELECT jsonb_build_object(
    'client_name',(SELECT legal_name FROM mindcrm.parties WHERE tenant_id=link.tenant_id AND id=link.party_id),
    'fee_due',COALESCE((SELECT sum(greatest(fee_agreed-fee_received,0)) FROM mindcrm.legal_cases
       WHERE tenant_id=link.tenant_id AND party_id=link.party_id AND tell_client),0),
    'cases',COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'court_system',court_system,'case_type',case_type,'case_no',case_no,'case_year',case_year,
        'court_name',court_name,'status',status,'next_date',next_date,'next_purpose',next_purpose,
        'fee_due',greatest(fee_agreed-fee_received,0)) ORDER BY next_date NULLS LAST,created_at)
      FROM mindcrm.legal_cases
      WHERE tenant_id=link.tenant_id AND party_id=link.party_id AND tell_client),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION mindcrm.legal_portal_view(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mindcrm.legal_portal_view(text) TO mindcrm_runtime;

DO $$ DECLARE tbl text; BEGIN
  FOREACH tbl IN ARRAY ARRAY['legal_client_profiles','legal_matters','legal_cases',
    'legal_diary_entries','legal_orders','legal_paper_files','legal_documents',
    'legal_client_portal_links'] LOOP
    EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
    EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
    EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
    EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE ON mindcrm.%I TO mindcrm_runtime',tbl);
  END LOOP;
END $$;

-- Baseline permissions for existing workspaces (pattern: 031). Admin bypasses
-- permission checks in the API; 'legal:fees' is deliberately NOT granted to
-- Member — fee figures stay owner/admin-visible until a role is given it.
DO $perm$
DECLARE workspace_id uuid; member_role_id uuid;
BEGIN
  FOR workspace_id IN SELECT id FROM mindcrm.tenants LOOP
    SELECT id INTO member_role_id FROM mindcrm.roles WHERE tenant_id=workspace_id AND name='Member';
    IF member_role_id IS NOT NULL THEN
      INSERT INTO mindcrm.role_permissions(tenant_id,role_id,permission,scope)
      SELECT workspace_id,member_role_id,p.permission,'all' FROM (VALUES
        ('legal:read'),('legal:write')
      ) AS p(permission) WHERE true ON CONFLICT(tenant_id,role_id,permission) DO NOTHING;
    END IF;
  END LOOP;
END
$perm$;
COMMIT;
