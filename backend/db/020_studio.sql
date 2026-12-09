BEGIN;
CREATE TABLE mindcrm.custom_fields(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 resource text NOT NULL CHECK(resource IN ('organizations','leads','deals')),
 field_key text NOT NULL CHECK(field_key ~ '^[a-z][a-z0-9_]{1,39}$'),
 label text NOT NULL CHECK(length(label) BETWEEN 1 AND 100),
 field_type text NOT NULL CHECK(field_type IN ('text','number','date','boolean','choice')),
 options jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(options)='array'),
 active boolean NOT NULL DEFAULT true,version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,resource,field_key),UNIQUE(tenant_id,resource,id)
);
CREATE TABLE mindcrm.custom_field_values(
 tenant_id uuid NOT NULL,resource text NOT NULL,record_id uuid NOT NULL,field_id uuid NOT NULL,
 value jsonb NOT NULL,version integer NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,resource,record_id,field_id),
 FOREIGN KEY(tenant_id,resource,field_id) REFERENCES mindcrm.custom_fields(tenant_id,resource,id)
);
CREATE TABLE mindcrm.member_preferences(
 tenant_id uuid NOT NULL,member_id uuid NOT NULL,dashboard_cards jsonb NOT NULL CHECK(jsonb_typeof(dashboard_cards)='array'),
 version integer NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,member_id),FOREIGN KEY(tenant_id,member_id) REFERENCES mindcrm.members(tenant_id,id)
);
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['custom_fields','custom_field_values','member_preferences'] LOOP
 EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
 EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
 EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
 EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON mindcrm.custom_fields,mindcrm.custom_field_values,mindcrm.member_preferences TO mindcrm_runtime;
GRANT UPDATE(active,version) ON mindcrm.custom_fields TO mindcrm_runtime;
GRANT UPDATE(value,version,updated_at) ON mindcrm.custom_field_values TO mindcrm_runtime;
GRANT UPDATE(dashboard_cards,version,updated_at) ON mindcrm.member_preferences TO mindcrm_runtime;
GRANT INSERT ON mindcrm.pipelines,mindcrm.pipeline_stages TO mindcrm_runtime;
COMMIT;
