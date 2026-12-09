BEGIN;
-- Three-way matching at complete received-line granularity. All prices and tax
-- are locked to the approved PO/receipt snapshot, no variance tolerance.
CREATE TABLE mindcrm.supplier_bills(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 supplier_id uuid NOT NULL,receipt_id uuid NOT NULL,reference text NOT NULL,
 currency char(3) NOT NULL,amount numeric(18,2) NOT NULL CHECK(amount>=0),
 due_date date NOT NULL,version integer NOT NULL DEFAULT 1,recorded_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,receipt_id),UNIQUE(tenant_id,supplier_id,reference),
 FOREIGN KEY(tenant_id,supplier_id) REFERENCES mindcrm.parties(tenant_id,id),
 FOREIGN KEY(tenant_id,receipt_id) REFERENCES mindcrm.documents(tenant_id,id),
 FOREIGN KEY(tenant_id,recorded_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE TABLE mindcrm.supplier_payments(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 bill_id uuid NOT NULL,amount numeric(18,2) NOT NULL CHECK(amount>0),method text NOT NULL,
 reference text NOT NULL,recorded_by uuid NOT NULL,reversed_by uuid,reversed_at timestamptz,reversal_reason text,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,reference),
 FOREIGN KEY(tenant_id,bill_id) REFERENCES mindcrm.supplier_bills(tenant_id,id),
 FOREIGN KEY(tenant_id,recorded_by) REFERENCES mindcrm.members(tenant_id,id),
 FOREIGN KEY(tenant_id,reversed_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE VIEW mindcrm.supplier_balances WITH(security_invoker=true) AS
 SELECT b.tenant_id,b.id,b.supplier_id,b.reference,b.currency,b.amount,b.due_date,
 coalesce(p.paid,0)::numeric(18,2) paid,(b.amount-coalesce(p.paid,0))::numeric(18,2) outstanding
 FROM mindcrm.supplier_bills b LEFT JOIN LATERAL
 (SELECT sum(amount) paid FROM mindcrm.supplier_payments WHERE tenant_id=b.tenant_id AND bill_id=b.id AND reversed_at IS NULL)p ON true;
ALTER TABLE mindcrm.supplier_bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.supplier_bills FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.supplier_bills USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.supplier_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.supplier_payments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.supplier_payments USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
GRANT SELECT,INSERT ON mindcrm.supplier_bills,mindcrm.supplier_payments TO mindcrm_runtime;
GRANT UPDATE(version) ON mindcrm.supplier_bills TO mindcrm_runtime;
GRANT UPDATE(reversed_by,reversed_at,reversal_reason) ON mindcrm.supplier_payments TO mindcrm_runtime;
GRANT SELECT ON mindcrm.supplier_balances TO mindcrm_runtime;
REVOKE ALL ON mindcrm.supplier_bills,mindcrm.supplier_payments,mindcrm.supplier_balances FROM PUBLIC;
COMMIT;