BEGIN;
CREATE TABLE mindcrm.notification_reads(
 tenant_id uuid NOT NULL,member_id uuid NOT NULL,notification_key text NOT NULL CHECK(length(notification_key) BETWEEN 1 AND 180),
 read_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,member_id,notification_key),
 FOREIGN KEY(tenant_id,member_id) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE TABLE mindcrm.saved_reports(
 tenant_id uuid NOT NULL,member_id uuid NOT NULL,id uuid NOT NULL DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 definition jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,member_id,id),UNIQUE(tenant_id,member_id,name),
 FOREIGN KEY(tenant_id,member_id) REFERENCES mindcrm.members(tenant_id,id)
);
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['notification_reads','saved_reports'] LOOP
 EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
 EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
 EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
 EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON mindcrm.notification_reads,mindcrm.saved_reports TO mindcrm_runtime;
GRANT DELETE ON mindcrm.saved_reports TO mindcrm_runtime;
COMMIT;
