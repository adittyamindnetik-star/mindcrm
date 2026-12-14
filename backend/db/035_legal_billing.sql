-- Legal billing bridge: chambers quote, invoice and take partial payments
-- through the EXISTING MindCRM commercial engine (documents kind
-- quotation/invoice, document_lines, payments, payment_allocations,
-- invoice_balances, next_document_number QT/IN/RC). No parallel billing
-- system: this migration only links those documents to legal cases.
-- Apply after 034. Additive only.
BEGIN;

CREATE TABLE mindcrm.legal_case_documents (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  document_id uuid NOT NULL,
  link_kind text NOT NULL CHECK(link_kind IN ('quotation','invoice')),
  created_by uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id),
  UNIQUE (tenant_id,document_id),
  FOREIGN KEY (tenant_id,case_id) REFERENCES mindcrm.legal_cases(tenant_id,id),
  FOREIGN KEY (tenant_id,document_id) REFERENCES mindcrm.documents(tenant_id,id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE INDEX legal_case_documents_case ON mindcrm.legal_case_documents(tenant_id,case_id,link_kind,created_at);

-- Per-case billing rollup over linked commercial documents.
-- security_invoker so caller RLS tenant_scope applies (PG 15+).
CREATE VIEW mindcrm.legal_case_billing WITH (security_invoker=true) AS
SELECT lc.tenant_id, lc.id AS case_id, lc.party_id AS client_id, lc.currency,
  lc.fee_agreed, lc.fee_received,
  coalesce(q.quoted,0)::numeric(18,2) AS quoted_total,
  coalesce(i.invoiced,0)::numeric(18,2) AS invoiced_total,
  coalesce(i.paid,0)::numeric(18,2) AS paid_total,
  coalesce(i.outstanding,0)::numeric(18,2) AS outstanding_total,
  coalesce(q.n,0) AS quotation_count, coalesce(i.n,0) AS invoice_count
FROM mindcrm.legal_cases lc
LEFT JOIN LATERAL (
  SELECT sum(d.total) quoted, count(*) n FROM mindcrm.legal_case_documents lcd
  JOIN mindcrm.documents d ON (d.tenant_id,d.id)=(lcd.tenant_id,lcd.document_id)
  WHERE lcd.tenant_id=lc.tenant_id AND lcd.case_id=lc.id AND lcd.link_kind='quotation'
    AND d.status NOT IN ('cancelled','void','rejected')
) q ON true
LEFT JOIN LATERAL (
  SELECT sum(b.total) invoiced, sum(b.paid) paid, sum(b.outstanding) outstanding, count(*) n
  FROM mindcrm.legal_case_documents lcd
  JOIN mindcrm.invoice_balances b ON (b.tenant_id,b.id)=(lcd.tenant_id,lcd.document_id)
  WHERE lcd.tenant_id=lc.tenant_id AND lcd.case_id=lc.id AND lcd.link_kind='invoice'
) i ON true;

REVOKE ALL ON mindcrm.legal_case_billing FROM PUBLIC;
GRANT SELECT ON mindcrm.legal_case_billing TO mindcrm_runtime;

DO $$ DECLARE tbl text; BEGIN
  FOREACH tbl IN ARRAY ARRAY['legal_case_documents'] LOOP
    EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
    EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
    EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
    EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
    EXECUTE format('GRANT SELECT,INSERT,UPDATE ON mindcrm.%I TO mindcrm_runtime',tbl);
  END LOOP;
END $$;
COMMIT;
