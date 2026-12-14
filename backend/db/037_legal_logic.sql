-- Legal logic layer: client retainer/trust ledger, deadline rules,
-- hearing outcomes. Depends on 032 (legal core), 034 (checklist/outbox)
-- and 035 (case documents) only; independent of the 036 edition draft, so
-- it can apply before or after 036. Additive only. PostgreSQL 15+.
-- Run as migration owner, never as the web application's runtime role.
BEGIN;

-- ------------------------------------------------------------ retainer
-- Client money held by the chamber before it is earned: deposits sit in a
-- per-client, per-currency trust balance, then are applied to issued case
-- invoices (through the existing payments/payment_allocations engine) or
-- refunded. The account row is the locked balance; entries are the
-- immutable ledger. Balance can never go negative (CHECK + row lock in
-- legal-logic.ts). All money movement is legal:fees gated in the API.
CREATE TABLE mindcrm.legal_retainer_accounts (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL,
  currency char(3) NOT NULL DEFAULT 'BDT' CHECK(currency ~ '^[A-Z]{3}$'),
  balance numeric(18,2) NOT NULL DEFAULT 0 CHECK(balance>=0),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,party_id,currency),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id)
);

CREATE TABLE mindcrm.legal_retainer_entries (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL,
  currency char(3) NOT NULL DEFAULT 'BDT' CHECK(currency ~ '^[A-Z]{3}$'),
  entry_kind text NOT NULL CHECK(entry_kind IN ('deposit','apply','refund')),
  amount numeric(18,2) NOT NULL CHECK(amount>0),
  balance_after numeric(18,2) NOT NULL CHECK(balance_after>=0),
  -- BD chamber payment methods only.
  method text CHECK(method IN ('cash','bank','cheque')),
  external_reference text CHECK(external_reference IS NULL
    OR length(btrim(external_reference)) BETWEEN 1 AND 250),
  case_id uuid, document_id uuid, payment_id uuid,
  idempotency_key text CHECK(idempotency_key IS NULL
    OR length(btrim(idempotency_key)) BETWEEN 1 AND 180),
  note text CHECK(note IS NULL OR length(btrim(note)) BETWEEN 1 AND 500),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  -- Apply always targets an invoice; cash movement always names a method.
  CHECK(entry_kind<>'apply' OR document_id IS NOT NULL),
  CHECK(entry_kind='apply' OR method IS NOT NULL),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,document_id) REFERENCES mindcrm.documents(tenant_id,id),
  FOREIGN KEY (tenant_id,payment_id) REFERENCES mindcrm.payments(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_retainer_entries_party
  ON mindcrm.legal_retainer_entries(tenant_id,party_id,created_at DESC);
CREATE UNIQUE INDEX legal_retainer_entries_idem
  ON mindcrm.legal_retainer_entries(tenant_id,idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- ------------------------------------------------------------ deadlines
-- Limitation/deadline rules: a template says "N days after <event> for
-- cases like this" (court system and/or case-type pattern, both nullable =
-- applies to all). Built-in starter templates live in legal-logic.ts and
-- are counsel-review material, not legal advice; chambers can store their
-- own templates here. legal_deadlines are the computed instances per case.
CREATE TABLE mindcrm.legal_deadline_templates (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  label text NOT NULL CHECK(length(btrim(label)) BETWEEN 1 AND 250),
  court_system text CHECK(court_system IN ('appellate','high_court','judge_court','tribunal')),
  case_type_pattern text CHECK(case_type_pattern IS NULL
    OR length(btrim(case_type_pattern)) BETWEEN 1 AND 100),
  event_kind text NOT NULL CHECK(event_kind IN
    ('filing','order','judgment','hearing','service','custom')),
  days integer NOT NULL CHECK(days BETWEEN -3650 AND 3650),
  warn_days integer NOT NULL DEFAULT 7 CHECK(warn_days BETWEEN 0 AND 365),
  critical_days integer NOT NULL DEFAULT 2 CHECK(critical_days BETWEEN 0 AND 365),
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(critical_days<=warn_days),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_deadline_templates_match
  ON mindcrm.legal_deadline_templates(tenant_id,active,court_system,event_kind);

CREATE TABLE mindcrm.legal_deadlines (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  template_id uuid,
  label text NOT NULL CHECK(length(btrim(label)) BETWEEN 1 AND 250),
  event_kind text NOT NULL CHECK(event_kind IN
    ('filing','order','judgment','hearing','service','custom')),
  event_date date NOT NULL,
  due_date date NOT NULL,
  warn_days integer NOT NULL DEFAULT 7 CHECK(warn_days BETWEEN 0 AND 365),
  critical_days integer NOT NULL DEFAULT 2 CHECK(critical_days BETWEEN 0 AND 365),
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','done','waived')),
  completed_at timestamptz, completed_by uuid,
  note text CHECK(note IS NULL OR length(btrim(note)) BETWEEN 1 AND 500),
  created_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(critical_days<=warn_days),
  CHECK(status='open' OR completed_at IS NOT NULL),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,template_id) REFERENCES mindcrm.legal_deadline_templates(tenant_id,id),
  FOREIGN KEY (tenant_id,completed_by) REFERENCES mindcrm.members(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
-- One instance per template+event per case: re-running generation is safe.
CREATE UNIQUE INDEX legal_deadlines_template_event
  ON mindcrm.legal_deadlines(tenant_id,case_id,template_id,event_date)
  WHERE template_id IS NOT NULL;
CREATE INDEX legal_deadlines_attention
  ON mindcrm.legal_deadlines(tenant_id,status,due_date);
CREATE INDEX legal_deadlines_case
  ON mindcrm.legal_deadlines(tenant_id,case_id,status,due_date);

-- ------------------------------------------------------- hearing outcome
-- What actually happened at a hearing, recorded once: drives the next
-- diary entry, order expiry, disposal and the client notification draft
-- in one transaction (legal-logic.ts recordHearingOutcome).
CREATE TABLE mindcrm.legal_hearing_outcomes (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  diary_entry_id uuid,
  hearing_date date NOT NULL,
  outcome text NOT NULL CHECK(outcome IN ('heard','adjourned','disposed','order')),
  next_date date,
  next_purpose text CHECK(next_purpose IS NULL
    OR length(btrim(next_purpose)) BETWEEN 1 AND 250),
  next_diary_entry_id uuid,
  order_id uuid,
  notification_id uuid,
  note text CHECK(note IS NULL OR length(btrim(note)) BETWEEN 1 AND 1000),
  recorded_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(next_date IS NULL OR next_date>=hearing_date),
  CHECK(outcome<>'disposed' OR next_date IS NULL),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,diary_entry_id) REFERENCES mindcrm.legal_diary_entries(tenant_id,id),
  FOREIGN KEY (tenant_id,next_diary_entry_id) REFERENCES mindcrm.legal_diary_entries(tenant_id,id),
  FOREIGN KEY (tenant_id,order_id) REFERENCES mindcrm.legal_orders(tenant_id,id),
  FOREIGN KEY (tenant_id,notification_id) REFERENCES mindcrm.legal_notifications(tenant_id,id),
  FOREIGN KEY (tenant_id,recorded_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_hearing_outcomes_case
  ON mindcrm.legal_hearing_outcomes(tenant_id,case_id,hearing_date DESC);

DO $$ DECLARE tbl text; BEGIN
  FOREACH tbl IN ARRAY ARRAY['legal_retainer_accounts','legal_retainer_entries',
    'legal_deadline_templates','legal_deadlines','legal_hearing_outcomes'] LOOP
    EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
    EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
    EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
    EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
  END LOOP;
END $$;
-- Ledger entries and outcomes are append-only for the runtime role.
GRANT SELECT,INSERT,UPDATE ON mindcrm.legal_retainer_accounts,
  mindcrm.legal_deadline_templates,mindcrm.legal_deadlines TO mindcrm_runtime;
GRANT SELECT,INSERT ON mindcrm.legal_retainer_entries,
  mindcrm.legal_hearing_outcomes TO mindcrm_runtime;
COMMIT;
