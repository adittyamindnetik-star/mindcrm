-- Chamber operations: one-view case board, document checklist, client
-- notification outbox (WhatsApp/email/SMS), handover/next-action tracking.
-- Depends on 032_legal.sql. PostgreSQL 15+.
-- Run as migration owner, never as the web application's runtime role.
BEGIN;

-- Next course of action on the case itself, so anyone opening the case (or
-- taking charge when the handler is missing) sees what happens next and by
-- when, without reading the whole file. responsible_id (032) is the handler.
ALTER TABLE mindcrm.legal_cases
  ADD COLUMN next_action text CHECK(next_action IS NULL OR length(btrim(next_action)) BETWEEN 1 AND 500),
  ADD COLUMN next_action_due date;
CREATE INDEX legal_cases_next_action ON mindcrm.legal_cases(tenant_id,next_action_due)
  WHERE status='running' AND next_action IS NOT NULL;
CREATE INDEX legal_cases_handler ON mindcrm.legal_cases(tenant_id,responsible_id,status);

-- Document checklist per case: what papers the chamber must have, what is
-- still missing from the client. status flips missing -> received (or na).
CREATE TABLE mindcrm.legal_document_checklist (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  label text NOT NULL CHECK(length(btrim(label)) BETWEEN 1 AND 250),
  required boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'missing' CHECK(status IN ('missing','received','na')),
  document_id uuid,
  received_at timestamptz, updated_by uuid, notes text,
  sort_order integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,case_id,label),
  CHECK(status<>'received' OR received_at IS NOT NULL),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,document_id) REFERENCES mindcrm.legal_documents(tenant_id,id),
  FOREIGN KEY (tenant_id,updated_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_checklist_case ON mindcrm.legal_document_checklist(tenant_id,case_id,status);
CREATE INDEX legal_checklist_missing ON mindcrm.legal_document_checklist(tenant_id,status)
  WHERE status='missing' AND required;

-- Notification outbox: every WhatsApp/email/SMS the chamber sends (or drafts)
-- to a client is a row first. Sending is done by a worker/provider adapter or
-- by the user opening the wa.me/mailto/sms link; either way the log shows who
-- was told what, when, by whom. status: draft (prepared, not sent),
-- queued (ready for provider), sent, failed.
CREATE TABLE mindcrm.legal_notifications (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid, case_id uuid,
  channel text NOT NULL CHECK(channel IN ('whatsapp','email','sms')),
  kind text NOT NULL DEFAULT 'general' CHECK(kind IN ('hearing','payment','document','general','handover')),
  lang text NOT NULL DEFAULT 'en' CHECK(lang IN ('en','bn')),
  recipient text NOT NULL CHECK(length(btrim(recipient)) BETWEEN 3 AND 254),
  subject text,
  body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'queued' CHECK(status IN ('draft','queued','sent','failed')),
  scheduled_for timestamptz,
  provider_ref text, error text, attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
  created_by uuid NOT NULL, sent_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  CHECK(status<>'sent' OR sent_at IS NOT NULL),
  CHECK(party_id IS NOT NULL OR case_id IS NOT NULL),
  FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_notifications_queue ON mindcrm.legal_notifications(tenant_id,status,scheduled_for)
  WHERE status IN ('draft','queued');
CREATE INDEX legal_notifications_case ON mindcrm.legal_notifications(tenant_id,case_id,created_at DESC);
CREATE INDEX legal_notifications_party ON mindcrm.legal_notifications(tenant_id,party_id,created_at DESC);

-- One view of everything: every case with its client, handler, next hearing,
-- physical file folder/locker, fee due, next action and missing documents.
-- security_invoker so the caller's RLS tenant_scope applies (PG 15+).
CREATE VIEW mindcrm.legal_case_board WITH (security_invoker=true) AS
SELECT lc.tenant_id, lc.id AS case_id, lc.court_system, lc.case_type, lc.case_no,
  lc.case_year, lc.party_a, lc.party_b, lc.appear_for, lc.district, lc.court_name,
  lc.status, lc.next_date, lc.next_purpose, lc.next_action, lc.next_action_due,
  lc.party_id AS client_id, p.legal_name AS client_name, p.phone AS client_phone,
  p.email AS client_email, pr.contact_pref,
  lc.responsible_id AS handler_id, m.display_name AS handler_name,
  pf.file_no, pf.place AS file_place, pf.status AS file_status,
  lc.currency, lc.fee_agreed, lc.fee_received,
  greatest(lc.fee_agreed-lc.fee_received,0) AS fee_due,
  (SELECT count(*)::int FROM mindcrm.legal_document_checklist dc
    WHERE dc.tenant_id=lc.tenant_id AND dc.case_id=lc.id
      AND dc.required AND dc.status='missing') AS docs_missing,
  (SELECT count(*)::int FROM mindcrm.legal_document_checklist dc
    WHERE dc.tenant_id=lc.tenant_id AND dc.case_id=lc.id) AS docs_total,
  (SELECT min(o.expires_on) FROM mindcrm.legal_orders o
    WHERE o.tenant_id=lc.tenant_id AND o.case_id=lc.id AND o.status='active') AS next_order_expiry,
  lc.tell_client, lc.is_own_case, lc.version, lc.created_at, lc.updated_at
FROM mindcrm.legal_cases lc
LEFT JOIN mindcrm.parties p ON p.tenant_id=lc.tenant_id AND p.id=lc.party_id
LEFT JOIN mindcrm.legal_client_profiles pr ON pr.tenant_id=lc.tenant_id AND pr.party_id=lc.party_id
LEFT JOIN mindcrm.members m ON m.tenant_id=lc.tenant_id AND m.id=lc.responsible_id
LEFT JOIN LATERAL (SELECT file_no,place,status FROM mindcrm.legal_paper_files f
  WHERE f.tenant_id=lc.tenant_id AND f.case_id=lc.id
  ORDER BY (f.status='missing'), f.created_at LIMIT 1) pf ON true;
REVOKE ALL ON mindcrm.legal_case_board FROM PUBLIC;
GRANT SELECT ON mindcrm.legal_case_board TO mindcrm_runtime;

DO $$ DECLARE tbl text; BEGIN
  FOREACH tbl IN ARRAY ARRAY['legal_document_checklist','legal_notifications'] LOOP
    EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
    EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
    EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
    EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE ON mindcrm.%I TO mindcrm_runtime',tbl);
  END LOOP;
END $$;
COMMIT;
