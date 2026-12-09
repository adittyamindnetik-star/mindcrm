BEGIN;
ALTER TABLE mindcrm.workspace_settings ADD COLUMN ai_enabled boolean NOT NULL DEFAULT false, ADD COLUMN external_integrations_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE mindcrm.integration_jobs DROP CONSTRAINT integration_jobs_state_check;
ALTER TABLE mindcrm.integration_jobs ADD CHECK(state IN ('draft','approved','cancelled','exported','sent','failed'));
ALTER TABLE mindcrm.integration_jobs ADD COLUMN approved_by uuid,ADD COLUMN approved_at timestamptz,ADD COLUMN sent_at timestamptz,ADD COLUMN attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),ADD COLUMN last_error text;
ALTER TABLE mindcrm.integration_jobs ADD FOREIGN KEY(tenant_id,approved_by) REFERENCES mindcrm.members(tenant_id,id);
CREATE TABLE mindcrm.workspace_usage (
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),usage_date date NOT NULL,feature text NOT NULL CHECK(feature IN ('ai','integration')),used integer NOT NULL DEFAULT 0 CHECK(used>=0),
 PRIMARY KEY(tenant_id,usage_date,feature)
);
ALTER TABLE mindcrm.workspace_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.workspace_usage FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.workspace_usage USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
GRANT SELECT,INSERT,UPDATE ON mindcrm.workspace_usage TO mindcrm_runtime;
REVOKE ALL ON mindcrm.workspace_usage FROM PUBLIC;
COMMIT;
