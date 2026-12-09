BEGIN;
CREATE TABLE mindcrm.platform_subscriptions(
 tenant_id uuid PRIMARY KEY REFERENCES mindcrm.tenants(id),plan text NOT NULL CHECK(plan IN ('trial','starter','professional','enterprise')),
 state text NOT NULL CHECK(state IN ('trial','active','past_due','cancelled')),
 period_start date NOT NULL,period_end date,reference text NOT NULL CHECK(length(reference) BETWEEN 1 AND 180),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(period_end IS NULL OR period_end>=period_start)
);
CREATE TABLE mindcrm.platform_events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
 operator_label text NOT NULL,action text NOT NULL,before_data jsonb,after_data jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mindcrm.platform_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.platform_subscriptions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.platform_subscriptions FOR SELECT USING(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.platform_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.platform_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON mindcrm.platform_subscriptions,mindcrm.platform_events FROM PUBLIC,mindcrm_runtime;
GRANT SELECT ON mindcrm.platform_subscriptions TO mindcrm_runtime;
COMMIT;
