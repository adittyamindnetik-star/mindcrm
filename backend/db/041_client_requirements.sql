-- Client requirements round (2026-12-15 showcase feedback):
-- per-client expenses, HR (staff/attendance/leave), work-pending by counsel,
-- deadlines for all, client meeting appointments, archive section,
-- client portal dashboard, online payment gateway intents, deterministic
-- file summary support, case category (active/archive/corporate/advisory),
-- detailed client history.
-- Naming: "Counsel" is the UI label for legal_cases.responsible_id (and
-- legal_matters.responsible_id). No column rename: responsible_id IS the
-- counsel. Additive only; depends on 032/034/035/037. PostgreSQL 15+.
-- Run as migration owner, never as the runtime role.
BEGIN;

-- ------------------------------------------------------------ category/archive
ALTER TABLE mindcrm.legal_cases
  ADD COLUMN category text NOT NULL DEFAULT 'active'
    CHECK(category IN ('active','archive','corporate','advisory')),
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN archived_by uuid,
  ADD COLUMN archive_reason text CHECK(archive_reason IS NULL
    OR length(btrim(archive_reason)) BETWEEN 1 AND 500),
  ADD CONSTRAINT legal_cases_archive_consistency
    CHECK((category='archive') = (archived_at IS NOT NULL)),
  ADD FOREIGN KEY (tenant_id,archived_by) REFERENCES mindcrm.members(tenant_id,id);
CREATE INDEX legal_cases_category
  ON mindcrm.legal_cases(tenant_id,category,status,next_date);
CREATE INDEX legal_cases_counsel
  ON mindcrm.legal_cases(tenant_id,responsible_id,status,next_date)
  WHERE responsible_id IS NOT NULL;

ALTER TABLE mindcrm.legal_paper_files
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN archived_by uuid,
  ADD COLUMN archive_reason text CHECK(archive_reason IS NULL
    OR length(btrim(archive_reason)) BETWEEN 1 AND 500),
  ADD FOREIGN KEY (tenant_id,archived_by) REFERENCES mindcrm.members(tenant_id,id);
ALTER TABLE mindcrm.legal_documents
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN archived_by uuid,
  ADD COLUMN archive_reason text CHECK(archive_reason IS NULL
    OR length(btrim(archive_reason)) BETWEEN 1 AND 500),
  ADD FOREIGN KEY (tenant_id,archived_by) REFERENCES mindcrm.members(tenant_id,id);
CREATE INDEX legal_paper_files_archive
  ON mindcrm.legal_paper_files(tenant_id,archived_at) WHERE archived_at IS NOT NULL;
CREATE INDEX legal_documents_archive
  ON mindcrm.legal_documents(tenant_id,archived_at) WHERE archived_at IS NOT NULL;

-- ------------------------------------------------------------ client expenses
-- Money the chamber spends FOR a client (court fees, certified copies,
-- process, travel...), tracked per client and optionally per case.
-- legal:fees gated in the API like every other money figure.
CREATE TABLE mindcrm.legal_client_expenses (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL,
  case_id uuid,
  category text NOT NULL CHECK(category IN
    ('court_fee','certified_copy','process','travel','filing','expert','other')),
  amount numeric(18,2) NOT NULL CHECK(amount>0),
  currency char(3) NOT NULL DEFAULT 'BDT' CHECK(currency ~ '^[A-Z]{3}$'),
  expense_date date NOT NULL DEFAULT current_date,
  method text NOT NULL DEFAULT 'cash' CHECK(method IN ('cash','bank','cheque','online')),
  external_reference text CHECK(external_reference IS NULL
    OR length(btrim(external_reference)) BETWEEN 1 AND 250),
  billable boolean NOT NULL DEFAULT true,
  reimbursed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'recorded' CHECK(status IN ('recorded','void')),
  paid_by uuid,
  note text CHECK(note IS NULL OR length(btrim(note)) BETWEEN 1 AND 500),
  created_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,paid_by) REFERENCES mindcrm.members(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_client_expenses_party
  ON mindcrm.legal_client_expenses(tenant_id,party_id,status,expense_date DESC);
CREATE INDEX legal_client_expenses_case
  ON mindcrm.legal_client_expenses(tenant_id,case_id,status)
  WHERE case_id IS NOT NULL;

-- ------------------------------------------------------------ HR
CREATE TABLE mindcrm.hr_staff_profiles (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL,
  designation text CHECK(designation IS NULL
    OR length(btrim(designation)) BETWEEN 1 AND 150),
  department text CHECK(department IS NULL
    OR length(btrim(department)) BETWEEN 1 AND 150),
  employment_type text NOT NULL DEFAULT 'full_time'
    CHECK(employment_type IN ('full_time','part_time','contract','intern')),
  joined_on date,
  status text NOT NULL DEFAULT 'active'
    CHECK(status IN ('active','on_leave','exited')),
  phone text CHECK(phone IS NULL OR length(btrim(phone)) BETWEEN 1 AND 50),
  emergency_contact text CHECK(emergency_contact IS NULL
    OR length(btrim(emergency_contact)) BETWEEN 1 AND 250),
  created_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,member_id),
  FOREIGN KEY (tenant_id,member_id) REFERENCES mindcrm.members(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);

CREATE TABLE mindcrm.hr_attendance (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL,
  work_date date NOT NULL,
  status text NOT NULL CHECK(status IN
    ('present','absent','late','half_day','leave','remote','holiday')),
  check_in time, check_out time,
  note text CHECK(note IS NULL OR length(btrim(note)) BETWEEN 1 AND 500),
  recorded_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,member_id,work_date),
  CHECK(check_out IS NULL OR check_in IS NULL OR check_out>=check_in),
  FOREIGN KEY (tenant_id,member_id) REFERENCES mindcrm.members(tenant_id,id),
  FOREIGN KEY (tenant_id,recorded_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX hr_attendance_date
  ON mindcrm.hr_attendance(tenant_id,work_date DESC,status);

CREATE TABLE mindcrm.hr_leave_requests (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL,
  leave_type text NOT NULL CHECK(leave_type IN
    ('casual','sick','earned','unpaid','other')),
  from_date date NOT NULL, to_date date NOT NULL,
  reason text CHECK(reason IS NULL OR length(btrim(reason)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','approved','rejected','cancelled')),
  decided_by uuid, decided_at timestamptz,
  decision_note text CHECK(decision_note IS NULL
    OR length(btrim(decision_note)) BETWEEN 1 AND 500),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(to_date>=from_date),
  CHECK(status IN ('pending','cancelled') OR decided_at IS NOT NULL),
  FOREIGN KEY (tenant_id,member_id) REFERENCES mindcrm.members(tenant_id,id),
  FOREIGN KEY (tenant_id,decided_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX hr_leave_member
  ON mindcrm.hr_leave_requests(tenant_id,member_id,status,from_date DESC);
CREATE INDEX hr_leave_pending
  ON mindcrm.hr_leave_requests(tenant_id,status,from_date) WHERE status='pending';

-- ------------------------------------------------------------ meetings
CREATE TABLE mindcrm.legal_meetings (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL,
  case_id uuid,
  counsel_id uuid,
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 250),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  mode text NOT NULL DEFAULT 'in_person'
    CHECK(mode IN ('in_person','phone','video')),
  location text CHECK(location IS NULL OR length(btrim(location)) BETWEEN 1 AND 250),
  status text NOT NULL DEFAULT 'scheduled'
    CHECK(status IN ('scheduled','done','cancelled','no_show')),
  notes text CHECK(notes IS NULL OR length(btrim(notes)) BETWEEN 1 AND 1000),
  reminder_notification_id uuid,
  created_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(ends_at IS NULL OR ends_at>starts_at),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,counsel_id) REFERENCES mindcrm.members(tenant_id,id),
  FOREIGN KEY (tenant_id,reminder_notification_id)
    REFERENCES mindcrm.legal_notifications(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_meetings_party
  ON mindcrm.legal_meetings(tenant_id,party_id,starts_at DESC);
CREATE INDEX legal_meetings_upcoming
  ON mindcrm.legal_meetings(tenant_id,status,starts_at) WHERE status='scheduled';
CREATE INDEX legal_meetings_counsel
  ON mindcrm.legal_meetings(tenant_id,counsel_id,starts_at)
  WHERE counsel_id IS NOT NULL;

-- ------------------------------------------------------------ online payments
-- Gateway intents only: no credentials or card data ever stored. A paid
-- intent links to the real payments row created through the existing
-- billing engine; manual cash/bank/cheque stays the fallback.
CREATE TABLE mindcrm.legal_online_payment_intents (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL,
  case_id uuid,
  document_id uuid,
  provider text NOT NULL CHECK(provider IN ('sslcommerz','bkash','card','manual')),
  amount numeric(18,2) NOT NULL CHECK(amount>0),
  currency char(3) NOT NULL DEFAULT 'BDT' CHECK(currency ~ '^[A-Z]{3}$'),
  status text NOT NULL DEFAULT 'initiated'
    CHECK(status IN ('initiated','pending','paid','failed','cancelled','expired')),
  tran_id text NOT NULL CHECK(length(btrim(tran_id)) BETWEEN 1 AND 100),
  provider_ref text CHECK(provider_ref IS NULL
    OR length(btrim(provider_ref)) BETWEEN 1 AND 250),
  payment_id uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  verified_at timestamptz,
  expires_at timestamptz,
  created_by uuid,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,provider,tran_id),
  CHECK(status<>'paid' OR verified_at IS NOT NULL),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,document_id) REFERENCES mindcrm.documents(tenant_id,id),
  FOREIGN KEY (tenant_id,payment_id) REFERENCES mindcrm.payments(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_online_payments_party
  ON mindcrm.legal_online_payment_intents(tenant_id,party_id,status,created_at DESC);

-- ------------------------------------------------------------ portal dashboard
-- Token-scoped client dashboard: own tell_client cases (all categories),
-- payments, expenses, meetings and history. SECURITY DEFINER like
-- legal_portal_view (032); only the SHA-256 hash is ever passed in.
CREATE FUNCTION mindcrm.legal_client_portal_dashboard(p_token_hash text)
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
    'client', jsonb_build_object('id',link.party_id,
      'name',(SELECT legal_name FROM mindcrm.parties
              WHERE tenant_id=link.tenant_id AND id=link.party_id)),
    'fee_due', COALESCE((SELECT sum(greatest(fee_agreed-fee_received,0))
      FROM mindcrm.legal_cases WHERE tenant_id=link.tenant_id
        AND party_id=link.party_id AND tell_client),0),
    'expense_due', COALESCE((SELECT sum(amount) FROM mindcrm.legal_client_expenses
      WHERE tenant_id=link.tenant_id AND party_id=link.party_id
        AND status='recorded' AND billable AND NOT reimbursed),0),
    'cases', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'id',id,'category',category,'court_system',court_system,
        'case_type',case_type,'case_no',case_no,'case_year',case_year,
        'court_name',court_name,'status',status,'next_date',next_date,
        'next_purpose',next_purpose,'next_action',next_action,
        'counsel',(SELECT display_name FROM mindcrm.members
                   WHERE tenant_id=lc.tenant_id AND id=lc.responsible_id),
        'fee_due',greatest(fee_agreed-fee_received,0))
      ORDER BY category,next_date NULLS LAST,created_at)
      FROM mindcrm.legal_cases lc WHERE tenant_id=link.tenant_id
        AND party_id=link.party_id AND tell_client),'[]'::jsonb),
    'payments', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'number',number,'amount',amount,'currency',currency,'method',method,
        'received_at',received_at) ORDER BY received_at DESC)
      FROM mindcrm.payments WHERE tenant_id=link.tenant_id
        AND party_id=link.party_id AND state='posted'),'[]'::jsonb),
    'expenses', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'category',category,'amount',amount,'currency',currency,
        'expense_date',expense_date,'billable',billable,'reimbursed',reimbursed)
      ORDER BY expense_date DESC)
      FROM mindcrm.legal_client_expenses WHERE tenant_id=link.tenant_id
        AND party_id=link.party_id AND status='recorded'),'[]'::jsonb),
    'meetings', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'title',title,'starts_at',starts_at,'mode',mode,'location',location,
        'status',status) ORDER BY starts_at)
      FROM mindcrm.legal_meetings WHERE tenant_id=link.tenant_id
        AND party_id=link.party_id AND starts_at>now()-interval '30 days'),
      '[]'::jsonb),
    'history', COALESCE((SELECT jsonb_agg(h ORDER BY h->>'at' DESC) FROM (
        SELECT jsonb_build_object('kind','hearing','at',d.entry_date::text,
          'text',COALESCE(d.purpose,'Hearing')) h
          FROM mindcrm.legal_diary_entries d
          JOIN mindcrm.legal_cases c ON (c.tenant_id,c.id)=(d.tenant_id,d.case_id)
         WHERE d.tenant_id=link.tenant_id AND c.party_id=link.party_id AND c.tell_client
        UNION ALL
        SELECT jsonb_build_object('kind','payment','at',p.received_at::text,
          'text','Payment '||p.number||' '||p.amount||' '||p.currency)
          FROM mindcrm.payments p WHERE p.tenant_id=link.tenant_id
            AND p.party_id=link.party_id AND p.state='posted'
        UNION ALL
        SELECT jsonb_build_object('kind','meeting','at',m.starts_at::text,
          'text',m.title)
          FROM mindcrm.legal_meetings m WHERE m.tenant_id=link.tenant_id
            AND m.party_id=link.party_id
      ) s),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION mindcrm.legal_client_portal_dashboard(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mindcrm.legal_client_portal_dashboard(text) TO mindcrm_runtime;

DO $$ DECLARE tbl text; BEGIN
  FOREACH tbl IN ARRAY ARRAY['legal_client_expenses','hr_staff_profiles',
    'hr_attendance','hr_leave_requests','legal_meetings',
    'legal_online_payment_intents'] LOOP
    EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
    EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
    EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
    EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE ON mindcrm.%I TO mindcrm_runtime',tbl);
  END LOOP;
END $$;
COMMIT;
