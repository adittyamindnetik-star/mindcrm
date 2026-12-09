BEGIN;
CREATE TABLE mindcrm.document_templates(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
 kind text NOT NULL CHECK(kind IN ('quotation','invoice','challan','purchase_order','internal_requisition','external_requisition','credit_note','goods_receipt')),
 heading text NOT NULL CHECK(length(heading) BETWEEN 1 AND 100),
 footer text NOT NULL DEFAULT '' CHECK(length(footer)<=1000),
 show_address boolean NOT NULL DEFAULT true,show_tax_id boolean NOT NULL DEFAULT true,
 version integer NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,kind)
);
ALTER TABLE mindcrm.document_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.document_templates FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.document_templates USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
REVOKE ALL ON mindcrm.document_templates FROM PUBLIC;
GRANT SELECT,INSERT ON mindcrm.document_templates TO mindcrm_runtime;
GRANT UPDATE(heading,footer,show_address,show_tax_id,version,updated_at) ON mindcrm.document_templates TO mindcrm_runtime;
COMMIT;
