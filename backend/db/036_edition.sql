-- DRAFT ONLY — Muse must approve before a deployment runner applies this file.
-- Additive, tenant-scoped preference. No API route or permission bundle is wired.
BEGIN;

CREATE TABLE IF NOT EXISTS mindcrm.workspace_editions (
  tenant_id uuid PRIMARY KEY REFERENCES mindcrm.tenants(id),
  edition text NOT NULL DEFAULT 'both'
    CHECK (edition IN ('chamber','trading','both')),
  edition_source text NOT NULL DEFAULT 'migration_backfill',
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id,updated_by) REFERENCES mindcrm.members(tenant_id,id)
);

-- Upgrade the previous unapplied draft shape safely if it was applied in a
-- disposable environment. Explicit admin choices use source='admin' and are
-- preserved by the idempotent backfill below.
ALTER TABLE mindcrm.workspace_editions
  ADD COLUMN IF NOT EXISTS edition_source text NOT NULL DEFAULT 'migration_backfill';
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='mindcrm.workspace_editions'::regclass
      AND conname='workspace_editions_source_check'
  ) THEN
    ALTER TABLE mindcrm.workspace_editions
      ADD CONSTRAINT workspace_editions_source_check
      CHECK (edition_source IN ('migration_backfill','admin'));
  END IF;
END $$;

-- A tenant is a chamber tenant if it has data in any legal feature table.
-- Tenants without legal records retain the Trading+Chamber default `both`.
WITH legal_tenants AS (
  SELECT tenant_id FROM mindcrm.legal_client_profiles
  UNION SELECT tenant_id FROM mindcrm.legal_matters
  UNION SELECT tenant_id FROM mindcrm.legal_cases
  UNION SELECT tenant_id FROM mindcrm.legal_diary_entries
  UNION SELECT tenant_id FROM mindcrm.legal_orders
  UNION SELECT tenant_id FROM mindcrm.legal_paper_files
  UNION SELECT tenant_id FROM mindcrm.legal_documents
  UNION SELECT tenant_id FROM mindcrm.legal_client_portal_links
  UNION SELECT tenant_id FROM mindcrm.cause_list_matches
  UNION SELECT tenant_id FROM mindcrm.legal_document_checklist
  UNION SELECT tenant_id FROM mindcrm.legal_notifications
  UNION SELECT tenant_id FROM mindcrm.legal_case_documents
)
INSERT INTO mindcrm.workspace_editions(tenant_id,edition,edition_source)
SELECT t.id, CASE WHEN l.tenant_id IS NULL THEN 'both' ELSE 'chamber' END,
       'migration_backfill'
FROM mindcrm.tenants t
LEFT JOIN legal_tenants l ON l.tenant_id=t.id
ON CONFLICT (tenant_id) DO UPDATE
SET edition=EXCLUDED.edition,
    edition_source='migration_backfill',
    version=mindcrm.workspace_editions.version+1,
    updated_at=now()
WHERE mindcrm.workspace_editions.edition_source='migration_backfill'
  AND (mindcrm.workspace_editions.edition IS DISTINCT FROM EXCLUDED.edition
       OR mindcrm.workspace_editions.edition_source IS DISTINCT FROM 'migration_backfill');

ALTER TABLE mindcrm.workspace_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.workspace_editions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_scope ON mindcrm.workspace_editions;
CREATE POLICY tenant_scope ON mindcrm.workspace_editions
  USING (tenant_id=mindcrm.current_tenant())
  WITH CHECK (tenant_id=mindcrm.current_tenant());
REVOKE ALL ON mindcrm.workspace_editions FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON mindcrm.workspace_editions TO mindcrm_runtime;

COMMIT;
