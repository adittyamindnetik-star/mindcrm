-- DRAFT ONLY — do not include in a production migration run until reviewed.
-- Edition preference is workspace-scoped and additive. Existing workspaces
-- retain both module families by default so no current navigation is hidden.
-- This table does not grant permissions; API authorization remains separate.
BEGIN;

CREATE TABLE mindcrm.workspace_editions (
  tenant_id uuid PRIMARY KEY REFERENCES mindcrm.tenants(id),
  edition text NOT NULL DEFAULT 'both'
    CHECK (edition IN ('chamber','trading','both')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id,updated_by) REFERENCES mindcrm.members(tenant_id,id)
);

INSERT INTO mindcrm.workspace_editions(tenant_id,edition)
SELECT id,'both' FROM mindcrm.tenants
ON CONFLICT (tenant_id) DO NOTHING;

ALTER TABLE mindcrm.workspace_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.workspace_editions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.workspace_editions
  USING (tenant_id=mindcrm.current_tenant())
  WITH CHECK (tenant_id=mindcrm.current_tenant());
REVOKE ALL ON mindcrm.workspace_editions FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON mindcrm.workspace_editions TO mindcrm_runtime;

COMMIT;
