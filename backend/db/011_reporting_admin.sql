BEGIN;
ALTER TABLE mindcrm.roles ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK(version>0);
GRANT UPDATE(version) ON mindcrm.roles TO mindcrm_runtime;
GRANT DELETE ON mindcrm.role_permissions TO mindcrm_runtime;
GRANT INSERT ON mindcrm.sales_targets TO mindcrm_runtime;
CREATE INDEX document_issue_period ON mindcrm.documents(tenant_id,kind,issue_date);
CREATE INDEX payments_received_period ON mindcrm.payments(tenant_id,received_at);
COMMIT;
