\set ON_ERROR_STOP on
-- Optional operator-only provisioning. Separate connection; never grant this role
-- to mindcrm_runtime or put its password in the tenant service.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='mindcrm_platform') THEN
 CREATE ROLE mindcrm_platform NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOINHERIT;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='mindcrm_platform' AND (rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole OR rolinherit)) THEN
 RAISE EXCEPTION 'Unsafe platform role';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_auth_members WHERE roleid=(SELECT oid FROM pg_roles WHERE rolname='mindcrm_platform') OR member=(SELECT oid FROM pg_roles WHERE rolname='mindcrm_platform')) THEN RAISE EXCEPTION 'Platform role must not have role memberships'; END IF;
END $$;
GRANT USAGE ON SCHEMA mindcrm TO mindcrm_platform;
GRANT EXECUTE ON FUNCTION mindcrm.current_tenant() TO mindcrm_platform;
GRANT SELECT(id,slug,legal_name,active,base_currency,created_at) ON mindcrm.tenants TO mindcrm_platform;
GRANT SELECT(tenant_id,active) ON mindcrm.members TO mindcrm_platform;
GRANT SELECT(tenant_id) ON mindcrm.documents TO mindcrm_platform;
GRANT SELECT ON mindcrm.platform_subscriptions TO mindcrm_platform;
GRANT INSERT ON mindcrm.platform_subscriptions TO mindcrm_platform;
GRANT UPDATE(plan,state,period_start,period_end,reference,version,updated_at) ON mindcrm.platform_subscriptions TO mindcrm_platform;
GRANT SELECT(tenant_id,plan,version,updated_at),INSERT(tenant_id,plan),UPDATE(plan,version,updated_at) ON mindcrm.workspace_settings TO mindcrm_platform;
GRANT INSERT ON mindcrm.platform_events TO mindcrm_platform;
GRANT SELECT(id,tenant_id,operator_label,action,created_at) ON mindcrm.platform_events TO mindcrm_platform;
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['tenants','members','documents','platform_subscriptions','workspace_settings','platform_events'] LOOP
 EXECUTE format('DROP POLICY IF EXISTS platform_metadata_read ON mindcrm.%I',tbl);
 EXECUTE format('CREATE POLICY platform_metadata_read ON mindcrm.%I FOR SELECT TO mindcrm_platform USING(true)',tbl);
 END LOOP;
 FOREACH tbl IN ARRAY ARRAY['platform_subscriptions','workspace_settings'] LOOP
 EXECUTE format('DROP POLICY IF EXISTS platform_contract_write ON mindcrm.%I',tbl);
 EXECUTE format('CREATE POLICY platform_contract_write ON mindcrm.%I FOR ALL TO mindcrm_platform USING(true) WITH CHECK(true)',tbl);
 END LOOP;
END $$;
DROP POLICY IF EXISTS platform_event_insert ON mindcrm.platform_events;
CREATE POLICY platform_event_insert ON mindcrm.platform_events FOR INSERT TO mindcrm_platform WITH CHECK(true);
COMMIT;
