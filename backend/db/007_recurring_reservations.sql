BEGIN;
CREATE TABLE mindcrm.recurring_contracts(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 quotation_id uuid NOT NULL,owner_id uuid NOT NULL, start_date date NOT NULL,end_date date,
 interval_months integer NOT NULL CHECK(interval_months BETWEEN 1 AND 12),
 payment_days integer NOT NULL DEFAULT 30 CHECK(payment_days BETWEEN 0 AND 120),
 cycle_no integer NOT NULL DEFAULT 0 CHECK(cycle_no>=0),next_due date NOT NULL,
 state text NOT NULL DEFAULT 'active' CHECK(state IN ('active','cancelled','completed')),
 version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,quotation_id),
 FOREIGN KEY(tenant_id,quotation_id) REFERENCES mindcrm.documents(tenant_id,id),
 FOREIGN KEY(tenant_id,owner_id) REFERENCES mindcrm.members(tenant_id,id),CHECK(end_date IS NULL OR end_date>=start_date)
);
ALTER TABLE mindcrm.recurring_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.recurring_contracts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.recurring_contracts USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.documents ADD COLUMN recurring_contract_id uuid,ADD COLUMN billing_period date;
ALTER TABLE mindcrm.documents ADD FOREIGN KEY(tenant_id,recurring_contract_id) REFERENCES mindcrm.recurring_contracts(tenant_id,id);
ALTER TABLE mindcrm.documents ADD CHECK((recurring_contract_id IS NULL AND billing_period IS NULL) OR (kind='invoice' AND recurring_contract_id IS NOT NULL AND billing_period IS NOT NULL));
CREATE UNIQUE INDEX recurring_period_once ON mindcrm.documents(tenant_id,recurring_contract_id,billing_period) WHERE recurring_contract_id IS NOT NULL;
CREATE UNIQUE INDEX reservation_active_line ON mindcrm.stock_reservations(tenant_id,document_line_id) WHERE state='active';
GRANT SELECT,INSERT,UPDATE ON mindcrm.recurring_contracts TO mindcrm_runtime;
REVOKE ALL ON mindcrm.recurring_contracts FROM PUBLIC;
COMMIT;
