BEGIN;
ALTER TABLE mindcrm.workspace_settings ADD COLUMN automatic_recurring boolean NOT NULL DEFAULT false,ADD COLUMN automatic_assignment boolean NOT NULL DEFAULT false;
CREATE TABLE mindcrm.automation_runs(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id), id uuid NOT NULL DEFAULT gen_random_uuid(),
 actor_id uuid NOT NULL,trigger_kind text NOT NULL CHECK(trigger_kind IN ('manual','scheduled')),
 result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES mindcrm.members(tenant_id,id)
);
ALTER TABLE mindcrm.automation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.automation_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.automation_runs USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
GRANT SELECT,INSERT ON mindcrm.automation_runs TO mindcrm_runtime;
REVOKE ALL ON mindcrm.automation_runs FROM PUBLIC;
CREATE INDEX automation_recent ON mindcrm.automation_runs(tenant_id,created_at DESC);
COMMIT;
