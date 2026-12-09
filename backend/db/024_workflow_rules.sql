BEGIN;
CREATE TABLE mindcrm.workflow_rules(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),
 trigger_kind text NOT NULL CHECK(trigger_kind IN ('overdue_lead','overdue_task')),
 delay_hours integer NOT NULL CHECK(delay_hours BETWEEN 1 AND 720),
 action_kind text NOT NULL CHECK(action_kind IN ('notify_manager','notify_owner')),
 active boolean NOT NULL DEFAULT false,version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,name)
);
CREATE TABLE mindcrm.workflow_events(
 tenant_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(),rule_id uuid NOT NULL,
 source_id uuid NOT NULL,source_due timestamptz NOT NULL,recipient_id uuid NOT NULL,
 source_kind text NOT NULL CHECK(source_kind IN ('leads','tasks')),created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,rule_id,source_id,source_due,recipient_id),
 FOREIGN KEY(tenant_id,rule_id) REFERENCES mindcrm.workflow_rules(tenant_id,id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES mindcrm.members(tenant_id,id)
);
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['workflow_rules','workflow_events'] LOOP
 EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
 EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
 EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
 EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON mindcrm.workflow_rules,mindcrm.workflow_events TO mindcrm_runtime;
GRANT UPDATE(active,version) ON mindcrm.workflow_rules TO mindcrm_runtime;
CREATE INDEX workflow_recipient ON mindcrm.workflow_events(tenant_id,recipient_id,created_at DESC);
COMMIT;
