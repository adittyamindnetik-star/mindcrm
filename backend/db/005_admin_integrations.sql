BEGIN;
CREATE TABLE mindcrm.workspace_settings(
 tenant_id uuid PRIMARY KEY REFERENCES mindcrm.tenants(id),
 brand_name text NOT NULL DEFAULT 'MindCRM', accent text NOT NULL DEFAULT '#087c60' CHECK(accent ~ '^#[0-9a-fA-F]{6}$'),
 plan text NOT NULL DEFAULT 'trial' CHECK(plan IN ('trial','starter','professional','enterprise')),
 version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE mindcrm.integration_jobs(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id), id uuid NOT NULL DEFAULT gen_random_uuid(),
 provider text NOT NULL CHECK(provider IN ('email','whatsapp','accounting','calendar','webhook')),
 action text NOT NULL, entity_id uuid, state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','cancelled','exported')),
 requested_by uuid NOT NULL, payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id), FOREIGN KEY(tenant_id,requested_by) REFERENCES mindcrm.members(tenant_id,id)
);
ALTER TABLE mindcrm.workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.workspace_settings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.workspace_settings USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.integration_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.integration_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.integration_jobs USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
GRANT SELECT,INSERT,UPDATE ON mindcrm.workspace_settings,mindcrm.integration_jobs TO mindcrm_runtime;
GRANT INSERT ON mindcrm.roles,mindcrm.role_permissions,mindcrm.approval_rules,mindcrm.approval_rule_steps TO mindcrm_runtime;
GRANT UPDATE(active) ON mindcrm.approval_rules TO mindcrm_runtime;
GRANT UPDATE(role_id) ON mindcrm.members TO mindcrm_runtime;
GRANT UPDATE(scope) ON mindcrm.role_permissions TO mindcrm_runtime;
REVOKE ALL ON mindcrm.workspace_settings,mindcrm.integration_jobs FROM PUBLIC;
COMMIT;
