BEGIN;
CREATE TABLE mindcrm.attachments(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 document_id uuid NOT NULL,filename text NOT NULL,mime_type text NOT NULL CHECK(mime_type IN ('application/pdf','image/png','image/jpeg')),
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 524288),sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
 content bytea NOT NULL CHECK(octet_length(content)=byte_size),uploaded_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,document_id) REFERENCES mindcrm.documents(tenant_id,id),
 FOREIGN KEY(tenant_id,uploaded_by) REFERENCES mindcrm.members(tenant_id,id),UNIQUE(tenant_id,document_id,sha256)
);
ALTER TABLE mindcrm.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.attachments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.attachments USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
GRANT SELECT,INSERT ON mindcrm.attachments TO mindcrm_runtime;
REVOKE ALL ON mindcrm.attachments FROM PUBLIC;
ALTER TABLE mindcrm.members ADD COLUMN IF NOT EXISTS assignment_enabled boolean NOT NULL DEFAULT false;
GRANT UPDATE(assignment_enabled) ON mindcrm.members TO mindcrm_runtime;
CREATE INDEX lead_assign_workload ON mindcrm.leads(tenant_id,owner_id,status);
COMMIT;
