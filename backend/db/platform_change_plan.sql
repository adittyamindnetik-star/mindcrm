\set ON_ERROR_STOP on
-- Trusted provisioning operator ONLY. No browser or application route may run this.
-- Required psql variables: tenant_id,plan,state,period_start,period_end (empty for none),
-- reference,operator_label,expected_version (0 means create). Payment status is manual.
BEGIN;
SELECT id AS locked_tenant FROM mindcrm.tenants WHERE id=:'tenant_id'::uuid FOR UPDATE \gset
SELECT coalesce((SELECT version FROM mindcrm.platform_subscriptions WHERE tenant_id=:'locked_tenant'::uuid),0)=:'expected_version'::integer AS current \gset
\if :current
WITH old AS MATERIALIZED (SELECT to_jsonb(s) data FROM mindcrm.platform_subscriptions s WHERE tenant_id=:'locked_tenant'::uuid),
 changed AS (
 INSERT INTO mindcrm.platform_subscriptions(tenant_id,plan,state,period_start,period_end,reference)
 VALUES(:'locked_tenant',:'plan',:'state',:'period_start'::date,nullif(:'period_end','')::date,:'reference')
 ON CONFLICT(tenant_id) DO UPDATE SET plan=excluded.plan,state=excluded.state,period_start=excluded.period_start,period_end=excluded.period_end,reference=excluded.reference,version=platform_subscriptions.version+1,updated_at=now()
 RETURNING *
 )
 INSERT INTO mindcrm.platform_events(tenant_id,operator_label,action,before_data,after_data)
 SELECT c.tenant_id,:'operator_label','subscription.set',(SELECT data FROM old),to_jsonb(c) FROM changed c;
INSERT INTO mindcrm.workspace_settings(tenant_id,plan) VALUES(:'locked_tenant',:'plan')
 ON CONFLICT(tenant_id) DO UPDATE SET plan=excluded.plan,version=workspace_settings.version+1,updated_at=now();
COMMIT;
\else
ROLLBACK;
\echo Stale subscription version; no change made.
\quit 3
\endif
