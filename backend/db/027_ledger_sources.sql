BEGIN;
CREATE TABLE mindcrm.journal_sources(
 tenant_id uuid NOT NULL,source_document_id uuid NOT NULL,journal_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,source_document_id),UNIQUE(tenant_id,journal_id),
 FOREIGN KEY(tenant_id,source_document_id) REFERENCES mindcrm.documents(tenant_id,id),
 FOREIGN KEY(tenant_id,journal_id) REFERENCES mindcrm.journals(tenant_id,id)
);
ALTER TABLE mindcrm.journal_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.journal_sources FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.journal_sources USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
REVOKE ALL ON mindcrm.journal_sources FROM PUBLIC;
GRANT SELECT,INSERT ON mindcrm.journal_sources TO mindcrm_runtime;
COMMIT;
