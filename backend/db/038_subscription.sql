-- DRAFT ONLY — do not include in a production migration run until reviewed.
-- Subscription plans, per-tenant subscription state, and manual payment
-- records for MindCRM (chamber / trading / both editions). Additive only;
-- independent of the 036 edition draft (plan edition is stored here, the
-- workspace edition preference stays in 036 if/when it is approved).
--
-- Relationship to existing schema: mindcrm.platform_subscriptions (016) is
-- the platform operator's contract record (runtime role can only SELECT it)
-- and GET /subscription already serves it. This draft does NOT replace or
-- alter it. Before running 038 the owner must decide whether
-- tenant_subscriptions becomes the tenant-visible plan/seat/payment layer
-- alongside platform_subscriptions, or whether the two are consolidated
-- into one table. Do not run both as competing sources of truth.
--
-- Pricing: NO market prices are invented here. Seeded plans carry
-- price_amount 0 meaning "price TBD by owner"; set real BDT prices (and
-- confirm seat limits / trial length) before any client is activated.
-- Payment methods are Bangladesh manual methods only: cash, bank, cheque.
-- No wire, no bKash, no payment gateway.
-- Run as migration owner, never as the web application's runtime role.
BEGIN;

-- ------------------------------------------------------------ plan catalog
-- Global catalog, deliberately NOT tenant-scoped: every workspace reads the
-- same plan list. Writes are migration/operator only (runtime gets SELECT).
-- seat_limit 0 means unlimited. features is a flat object map of
-- feature-key -> boolean, e.g. {"cause_list":true}; see src/subscription.ts.
CREATE TABLE mindcrm.subscription_plans (
  code text PRIMARY KEY CHECK (code ~ '^[a-z][a-z0-9_]{1,63}$'),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  edition text NOT NULL CHECK (edition IN ('chamber','trading','both')),
  seat_limit integer NOT NULL DEFAULT 0 CHECK (seat_limit >= 0),
  trial_days integer NOT NULL DEFAULT 14 CHECK (trial_days >= 0),
  features jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(features) = 'object'),
  price_amount numeric(18,2) NOT NULL DEFAULT 0 CHECK (price_amount >= 0),
  currency char(3) NOT NULL DEFAULT 'BDT' CHECK (currency ~ '^[A-Z]{3}$'),
  billing_period text NOT NULL DEFAULT 'monthly'
    CHECK (billing_period IN ('monthly','yearly')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Starter plans only. price_amount 0 = TBD by owner, NOT a free plan and
-- NOT a market price. Seat limits and trial length are placeholders for
-- the owner to confirm before launch.
INSERT INTO mindcrm.subscription_plans
  (code, name, edition, seat_limit, trial_days, features, price_amount, currency, billing_period)
VALUES
  ('chamber_starter', 'Chamber Starter', 'chamber', 5, 14,
   '{"legal":true,"cause_list":true,"legal_billing":true}'::jsonb, 0, 'BDT', 'monthly'),
  ('trading_starter', 'Trading Starter', 'trading', 5, 14,
   '{"quotations":true,"invoices":true,"inventory":true}'::jsonb, 0, 'BDT', 'monthly'),
  ('both_starter', 'Chamber + Trading Starter', 'both', 10, 14,
   '{"legal":true,"cause_list":true,"legal_billing":true,"quotations":true,"invoices":true,"inventory":true}'::jsonb,
   0, 'BDT', 'monthly')
ON CONFLICT (code) DO NOTHING;

ALTER TABLE mindcrm.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.subscription_plans FORCE ROW LEVEL SECURITY;
-- Catalog is readable by any tenant context; there is no tenant_id to scope
-- by. No INSERT/UPDATE/DELETE policy: runtime cannot change plans.
CREATE POLICY catalog_read ON mindcrm.subscription_plans
  FOR SELECT USING (true);
REVOKE ALL ON mindcrm.subscription_plans FROM PUBLIC;
GRANT SELECT ON mindcrm.subscription_plans TO mindcrm_runtime;

-- ------------------------------------------------------- tenant subscription
-- One live subscription per tenant (partial unique index below); cancelled
-- rows are kept as history. Dates are inclusive: access runs through
-- trial_ends_on / current_period_end, then a grace window, then past_due
-- (derived in src/subscription.ts, not stored). seats_used is a cache for
-- display only; the source of truth is count of active members, recomputed
-- at seat-check time. activated_by is a member of the tenant when one
-- exists; platform-operator activations use activated_by_label instead.
CREATE TABLE mindcrm.tenant_subscriptions (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  plan_code text NOT NULL REFERENCES mindcrm.subscription_plans(code),
  status text NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial','active','past_due','suspended','cancelled')),
  trial_ends_on date,
  current_period_start date,
  current_period_end date,
  seats_used integer NOT NULL DEFAULT 0 CHECK (seats_used >= 0),
  activated_by uuid,
  activated_by_label text,
  activation_method text CHECK (activation_method IN ('cash','bank','cheque')),
  activation_ref text,
  cancelled_at timestamptz,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  CHECK (current_period_start IS NULL OR current_period_end IS NULL
         OR current_period_end >= current_period_start),
  CHECK (status <> 'active' OR (current_period_start IS NOT NULL
         AND current_period_end IS NOT NULL)),
  CHECK (activation_method IS NULL OR activation_method = 'cash'
         OR length(btrim(coalesce(activation_ref, ''))) > 0),
  CHECK (status <> 'cancelled' OR cancelled_at IS NOT NULL),
  FOREIGN KEY (tenant_id, activated_by) REFERENCES mindcrm.members(tenant_id, id)
);
CREATE UNIQUE INDEX tenant_subscriptions_one_live
  ON mindcrm.tenant_subscriptions (tenant_id)
  WHERE status IN ('trial','active','past_due','suspended');
CREATE INDEX tenant_subscriptions_expiry
  ON mindcrm.tenant_subscriptions (status, current_period_end);
CREATE INDEX tenant_subscriptions_trial_expiry
  ON mindcrm.tenant_subscriptions (status, trial_ends_on);

-- -------------------------------------------------------- payment records
-- Append-only ledger of manual payments (cash / bank / cheque only).
-- reference holds the cheque number or bank reference and is required for
-- bank/cheque. invoice_document_id optionally links the invoice issued
-- through the EXISTING commercial engine (documents kind 'invoice',
-- composite PK (tenant_id,id) verified in 001); no parallel billing system.
CREATE TABLE mindcrm.subscription_payments (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL,
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL DEFAULT 'BDT' CHECK (currency ~ '^[A-Z]{3}$'),
  method text NOT NULL CHECK (method IN ('cash','bank','cheque')),
  reference text,
  received_on date NOT NULL DEFAULT current_date,
  period_start date,
  period_end date,
  invoice_document_id uuid,
  recorded_by uuid,
  recorded_by_label text,
  note text,
  idempotency_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, id),
  CHECK (method = 'cash' OR length(btrim(coalesce(reference, ''))) > 0),
  CHECK (period_start IS NULL OR period_end IS NULL OR period_end >= period_start),
  FOREIGN KEY (tenant_id, subscription_id)
    REFERENCES mindcrm.tenant_subscriptions(tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_document_id)
    REFERENCES mindcrm.documents(tenant_id, id),
  FOREIGN KEY (tenant_id, recorded_by) REFERENCES mindcrm.members(tenant_id, id)
);
CREATE INDEX subscription_payments_tenant_received
  ON mindcrm.subscription_payments (tenant_id, received_on DESC, created_at DESC);
CREATE INDEX subscription_payments_subscription
  ON mindcrm.subscription_payments (tenant_id, subscription_id, received_on DESC);
CREATE UNIQUE INDEX subscription_payments_idempotency
  ON mindcrm.subscription_payments (tenant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- ------------------------------------------------------------- RLS + grants
ALTER TABLE mindcrm.tenant_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.tenant_subscriptions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.tenant_subscriptions
  USING (tenant_id = mindcrm.current_tenant())
  WITH CHECK (tenant_id = mindcrm.current_tenant());
REVOKE ALL ON mindcrm.tenant_subscriptions FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON mindcrm.tenant_subscriptions TO mindcrm_runtime;

ALTER TABLE mindcrm.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.subscription_payments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.subscription_payments
  USING (tenant_id = mindcrm.current_tenant())
  WITH CHECK (tenant_id = mindcrm.current_tenant());
REVOKE ALL ON mindcrm.subscription_payments FROM PUBLIC;
-- Append-only: no UPDATE/DELETE for the runtime role, corrections are new rows.
GRANT SELECT, INSERT ON mindcrm.subscription_payments TO mindcrm_runtime;

COMMIT;
