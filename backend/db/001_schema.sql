-- MindCRM production relational baseline. PostgreSQL 15+.
-- Run as migration owner, never as the web application's runtime role.
-- No real customer data, passwords or credentials.
BEGIN;
CREATE SCHEMA mindcrm;
CREATE TABLE mindcrm.tenants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slug text NOT NULL UNIQUE, legal_name text NOT NULL,
 base_currency char(3) NOT NULL DEFAULT 'BDT' CHECK(base_currency ~ '^[A-Z]{3}$'),
 timezone text NOT NULL DEFAULT 'Asia/Dhaka', active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE mindcrm.identities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 issuer text NOT NULL, subject text NOT NULL, email text,
 UNIQUE(issuer,subject)
);
CREATE FUNCTION mindcrm.current_tenant() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('mindcrm.tenant_id',true),'')::uuid
$$;
CREATE TABLE mindcrm.departments (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL, UNIQUE(tenant_id,name),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.business_units (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL, description text, UNIQUE(tenant_id,name),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.branches (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL, address text, UNIQUE(tenant_id,name),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.roles (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL, UNIQUE(tenant_id,name),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.role_permissions (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL, permission text NOT NULL, scope text NOT NULL CHECK(scope IN ('own','team','all')), UNIQUE(tenant_id,role_id,permission), FOREIGN KEY (tenant_id,role_id) REFERENCES mindcrm.roles(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.members (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  identity_id uuid NOT NULL REFERENCES mindcrm.identities(id), role_id uuid NOT NULL, department_id uuid, business_unit_id uuid, branch_id uuid, manager_id uuid, display_name text NOT NULL, active boolean NOT NULL DEFAULT true,
 UNIQUE(tenant_id,identity_id), FOREIGN KEY (tenant_id,role_id) REFERENCES mindcrm.roles(tenant_id,id), FOREIGN KEY (tenant_id,department_id) REFERENCES mindcrm.departments(tenant_id,id), FOREIGN KEY (tenant_id,business_unit_id) REFERENCES mindcrm.business_units(tenant_id,id), FOREIGN KEY (tenant_id,branch_id) REFERENCES mindcrm.branches(tenant_id,id), FOREIGN KEY (tenant_id,manager_id) REFERENCES mindcrm.members(tenant_id,id), CHECK(manager_id IS DISTINCT FROM id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.parties (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  legal_name text NOT NULL, normalized_name text GENERATED ALWAYS AS (lower(btrim(legal_name))) STORED, is_customer boolean NOT NULL DEFAULT false, is_supplier boolean NOT NULL DEFAULT false, tax_id text, email text, phone text, website text, owner_id uuid, active boolean NOT NULL DEFAULT true, CHECK(is_customer OR is_supplier), FOREIGN KEY (tenant_id,owner_id) REFERENCES mindcrm.members(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.party_addresses (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('billing','shipping','office')), address_line text NOT NULL, city text, postal_code text, country_code char(2), FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.contacts (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL, full_name text NOT NULL, designation text, active boolean NOT NULL DEFAULT true, UNIQUE(tenant_id,party_id,id), FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.contact_channels (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('email','phone','mobile')), label text, value text NOT NULL, is_primary boolean NOT NULL DEFAULT false, FOREIGN KEY (tenant_id,contact_id) REFERENCES mindcrm.contacts(tenant_id,id), UNIQUE(tenant_id,contact_id,kind,value),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE UNIQUE INDEX contact_primary_channel ON mindcrm.contact_channels(tenant_id,contact_id,kind) WHERE is_primary;
CREATE TABLE mindcrm.lead_sources (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL, description text, UNIQUE(tenant_id,name),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.pipelines (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL, active boolean NOT NULL DEFAULT true, UNIQUE(tenant_id,name),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.pipeline_stages (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  pipeline_id uuid NOT NULL, name text NOT NULL, position integer NOT NULL CHECK(position>=0), probability numeric(5,2) NOT NULL CHECK(probability BETWEEN 0 AND 100), outcome text NOT NULL DEFAULT 'open' CHECK(outcome IN ('open','won','lost')), UNIQUE(tenant_id,pipeline_id,id), UNIQUE(tenant_id,pipeline_id,position), FOREIGN KEY (tenant_id,pipeline_id) REFERENCES mindcrm.pipelines(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.leads (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL, party_id uuid, contact_id uuid, source_id uuid, owner_id uuid, estimate numeric(18,2) NOT NULL DEFAULT 0 CHECK(estimate>=0), currency char(3) NOT NULL DEFAULT 'BDT', status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','assigned','qualified','converted','junk')), next_follow_up_at timestamptz, version integer NOT NULL DEFAULT 1, FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id), FOREIGN KEY(tenant_id,party_id,contact_id) REFERENCES mindcrm.contacts(tenant_id,party_id,id), CHECK(contact_id IS NULL OR party_id IS NOT NULL), FOREIGN KEY (tenant_id,source_id) REFERENCES mindcrm.lead_sources(tenant_id,id), FOREIGN KEY (tenant_id,owner_id) REFERENCES mindcrm.members(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.deals (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL, lead_id uuid, party_id uuid NOT NULL, contact_id uuid, owner_id uuid, pipeline_id uuid NOT NULL, stage_id uuid NOT NULL, amount numeric(18,2) NOT NULL CHECK(amount>=0), currency char(3) NOT NULL DEFAULT 'BDT', expected_close_date date, closed_at timestamptz, lost_reason text, version integer NOT NULL DEFAULT 1, UNIQUE(tenant_id,lead_id), FOREIGN KEY (tenant_id,lead_id) REFERENCES mindcrm.leads(tenant_id,id), FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id), FOREIGN KEY(tenant_id,party_id,contact_id) REFERENCES mindcrm.contacts(tenant_id,party_id,id), FOREIGN KEY (tenant_id,owner_id) REFERENCES mindcrm.members(tenant_id,id), FOREIGN KEY(tenant_id,pipeline_id,stage_id) REFERENCES mindcrm.pipeline_stages(tenant_id,pipeline_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.deal_stage_history (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  deal_id uuid NOT NULL, from_stage_id uuid, to_stage_id uuid NOT NULL, actor_id uuid NOT NULL, reason text, FOREIGN KEY (tenant_id,deal_id) REFERENCES mindcrm.deals(tenant_id,id), FOREIGN KEY (tenant_id,from_stage_id) REFERENCES mindcrm.pipeline_stages(tenant_id,id), FOREIGN KEY (tenant_id,to_stage_id) REFERENCES mindcrm.pipeline_stages(tenant_id,id), FOREIGN KEY (tenant_id,actor_id) REFERENCES mindcrm.members(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.tasks (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL, lead_id uuid, deal_id uuid, party_id uuid, assignee_id uuid NOT NULL, due_at timestamptz NOT NULL, completed_at timestamptz, CHECK(num_nonnulls(lead_id,deal_id,party_id)=1), FOREIGN KEY (tenant_id,lead_id) REFERENCES mindcrm.leads(tenant_id,id), FOREIGN KEY (tenant_id,deal_id) REFERENCES mindcrm.deals(tenant_id,id), FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id), FOREIGN KEY (tenant_id,assignee_id) REFERENCES mindcrm.members(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.catalog_categories (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL, parent_id uuid, UNIQUE(tenant_id,name), FOREIGN KEY (tenant_id,parent_id) REFERENCES mindcrm.catalog_categories(tenant_id,id), CHECK(parent_id IS DISTINCT FROM id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.catalog_items (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sku text NOT NULL, name text NOT NULL, description text, category_id uuid, kind text NOT NULL CHECK(kind IN ('product','service')), sellable boolean NOT NULL DEFAULT true, purchasable boolean NOT NULL DEFAULT false, track_stock boolean NOT NULL DEFAULT false, unit text NOT NULL DEFAULT 'each', sale_price numeric(18,2) NOT NULL DEFAULT 0 CHECK(sale_price>=0), purchase_price numeric(18,2) NOT NULL DEFAULT 0 CHECK(purchase_price>=0), active boolean NOT NULL DEFAULT true, CHECK(sellable OR purchasable), CHECK(NOT track_stock OR kind='product'), UNIQUE(tenant_id,sku), FOREIGN KEY (tenant_id,category_id) REFERENCES mindcrm.catalog_categories(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.warehouses (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  branch_id uuid, code text NOT NULL, name text NOT NULL, UNIQUE(tenant_id,code), FOREIGN KEY (tenant_id,branch_id) REFERENCES mindcrm.branches(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.document_sequences (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL, period text NOT NULL, next_value bigint NOT NULL DEFAULT 100001 CHECK(next_value>0), UNIQUE(tenant_id,kind,period),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.documents (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK(kind IN ('quotation','invoice','challan','purchase_order','internal_requisition','external_requisition','credit_note','goods_receipt')), number text NOT NULL, title text NOT NULL, party_id uuid, contact_id uuid, deal_id uuid, owner_id uuid NOT NULL, source_document_id uuid, revision_of_id uuid, revision_no integer NOT NULL DEFAULT 1 CHECK(revision_no>0), status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','approved','rejected','sent','accepted','issued','partially_fulfilled','fulfilled','cancelled','void')), currency char(3) NOT NULL DEFAULT 'BDT' CHECK(currency ~ '^[A-Z]{3}$'), exchange_rate numeric(20,8) NOT NULL DEFAULT 1 CHECK(exchange_rate>0), issue_date date NOT NULL DEFAULT current_date, due_date date, subtotal numeric(18,2) NOT NULL DEFAULT 0 CHECK(subtotal>=0), discount_total numeric(18,2) NOT NULL DEFAULT 0 CHECK(discount_total BETWEEN 0 AND subtotal), tax_total numeric(18,2) NOT NULL DEFAULT 0 CHECK(tax_total>=0), total numeric(18,2) GENERATED ALWAYS AS (subtotal-discount_total+tax_total) STORED, billing_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb, version integer NOT NULL DEFAULT 1,
 UNIQUE(tenant_id,number), CHECK(due_date IS NULL OR due_date>=issue_date), CHECK(kind='internal_requisition' OR party_id IS NOT NULL), CHECK(contact_id IS NULL OR party_id IS NOT NULL), CHECK(source_document_id IS DISTINCT FROM id), CHECK(revision_of_id IS DISTINCT FROM id), FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id), FOREIGN KEY(tenant_id,party_id,contact_id) REFERENCES mindcrm.contacts(tenant_id,party_id,id), FOREIGN KEY (tenant_id,deal_id) REFERENCES mindcrm.deals(tenant_id,id), FOREIGN KEY (tenant_id,owner_id) REFERENCES mindcrm.members(tenant_id,id), FOREIGN KEY (tenant_id,source_document_id) REFERENCES mindcrm.documents(tenant_id,id), FOREIGN KEY (tenant_id,revision_of_id) REFERENCES mindcrm.documents(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.document_lines (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL, catalog_item_id uuid, source_line_id uuid, position integer NOT NULL CHECK(position>=0), description text NOT NULL, unit text NOT NULL DEFAULT 'each', quantity numeric(18,4) NOT NULL CHECK(quantity>0), unit_price numeric(18,4) NOT NULL CHECK(unit_price>=0), discount_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK(discount_rate BETWEEN 0 AND 100), tax_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK(tax_rate BETWEEN 0 AND 100), line_net numeric(18,2) GENERATED ALWAYS AS (round(round(quantity*unit_price,2)*(1-discount_rate/100),2)) STORED, line_tax numeric(18,2) GENERATED ALWAYS AS (round(round(round(quantity*unit_price,2)*(1-discount_rate/100),2)*tax_rate/100,2)) STORED, UNIQUE(tenant_id,document_id,position), FOREIGN KEY (tenant_id,document_id) REFERENCES mindcrm.documents(tenant_id,id), FOREIGN KEY (tenant_id,catalog_item_id) REFERENCES mindcrm.catalog_items(tenant_id,id), FOREIGN KEY (tenant_id,source_line_id) REFERENCES mindcrm.document_lines(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.approval_rules (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  document_kind text NOT NULL, name text NOT NULL, minimum_amount numeric(18,2) NOT NULL DEFAULT 0 CHECK(minimum_amount>=0), currency char(3) NOT NULL DEFAULT 'BDT', priority integer NOT NULL DEFAULT 0, active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.approval_rule_steps (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL, position integer NOT NULL CHECK(position>0), role_id uuid NOT NULL, required_count integer NOT NULL DEFAULT 1 CHECK(required_count>0), UNIQUE(tenant_id,rule_id,position), FOREIGN KEY (tenant_id,rule_id) REFERENCES mindcrm.approval_rules(tenant_id,id), FOREIGN KEY (tenant_id,role_id) REFERENCES mindcrm.roles(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.approval_requests (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL, rule_id uuid NOT NULL, document_version integer NOT NULL, requester_id uuid NOT NULL, state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected','cancelled')), rule_snapshot jsonb NOT NULL, FOREIGN KEY (tenant_id,document_id) REFERENCES mindcrm.documents(tenant_id,id), FOREIGN KEY (tenant_id,rule_id) REFERENCES mindcrm.approval_rules(tenant_id,id), FOREIGN KEY (tenant_id,requester_id) REFERENCES mindcrm.members(tenant_id,id), UNIQUE(tenant_id,document_id,document_version),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.approval_decisions (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL, step_position integer NOT NULL CHECK(step_position>0), actor_id uuid NOT NULL, decision text NOT NULL CHECK(decision IN ('approve','reject')), comment text, UNIQUE(tenant_id,request_id,step_position,actor_id), FOREIGN KEY (tenant_id,request_id) REFERENCES mindcrm.approval_requests(tenant_id,id), FOREIGN KEY (tenant_id,actor_id) REFERENCES mindcrm.members(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.payments (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  number text NOT NULL, party_id uuid NOT NULL, recorded_by uuid NOT NULL, currency char(3) NOT NULL, amount numeric(18,2) NOT NULL CHECK(amount>0), received_at timestamptz NOT NULL DEFAULT now(), method text NOT NULL, external_reference text, state text NOT NULL DEFAULT 'posted' CHECK(state IN ('posted','reversed')), UNIQUE(tenant_id,number), FOREIGN KEY (tenant_id,party_id) REFERENCES mindcrm.parties(tenant_id,id), FOREIGN KEY (tenant_id,recorded_by) REFERENCES mindcrm.members(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.payment_allocations (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL, invoice_id uuid NOT NULL, amount numeric(18,2) NOT NULL CHECK(amount>0), UNIQUE(tenant_id,payment_id,invoice_id), FOREIGN KEY (tenant_id,payment_id) REFERENCES mindcrm.payments(tenant_id,id), FOREIGN KEY (tenant_id,invoice_id) REFERENCES mindcrm.documents(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.stock_movements (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL, catalog_item_id uuid NOT NULL, document_line_id uuid, actor_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('receipt','shipment','adjustment','transfer_in','transfer_out','reversal')), quantity_delta numeric(18,4) NOT NULL CHECK(quantity_delta<>0), operation_key text NOT NULL, UNIQUE(tenant_id,operation_key), FOREIGN KEY (tenant_id,warehouse_id) REFERENCES mindcrm.warehouses(tenant_id,id), FOREIGN KEY (tenant_id,catalog_item_id) REFERENCES mindcrm.catalog_items(tenant_id,id), FOREIGN KEY (tenant_id,document_line_id) REFERENCES mindcrm.document_lines(tenant_id,id), FOREIGN KEY (tenant_id,actor_id) REFERENCES mindcrm.members(tenant_id,id), CHECK(kind NOT IN ('receipt','transfer_in') OR quantity_delta>0), CHECK(kind NOT IN ('shipment','transfer_out') OR quantity_delta<0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.stock_reservations (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL, catalog_item_id uuid NOT NULL, document_line_id uuid NOT NULL, quantity numeric(18,4) NOT NULL CHECK(quantity>0), state text NOT NULL DEFAULT 'active' CHECK(state IN ('active','released','consumed')), expires_at timestamptz, FOREIGN KEY (tenant_id,warehouse_id) REFERENCES mindcrm.warehouses(tenant_id,id), FOREIGN KEY (tenant_id,catalog_item_id) REFERENCES mindcrm.catalog_items(tenant_id,id), FOREIGN KEY (tenant_id,document_line_id) REFERENCES mindcrm.document_lines(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.audit_events (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  actor_id uuid, action text NOT NULL, entity_type text NOT NULL, entity_id uuid, before_data jsonb, after_data jsonb, request_id text, FOREIGN KEY (tenant_id,actor_id) REFERENCES mindcrm.members(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.idempotency_keys (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  operation text NOT NULL, key text NOT NULL, request_hash text NOT NULL, response jsonb, UNIQUE(tenant_id,operation,key),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.outbox_events (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  event_type text NOT NULL, payload jsonb NOT NULL, attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0), available_at timestamptz NOT NULL DEFAULT now(), processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);
CREATE TABLE mindcrm.sales_targets (
  tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  member_id uuid, business_unit_id uuid, period_start date NOT NULL, period_end date NOT NULL, currency char(3) NOT NULL, target numeric(18,2) NOT NULL CHECK(target>0), CHECK(period_end>=period_start), CHECK(num_nonnulls(member_id,business_unit_id)<=1), FOREIGN KEY (tenant_id,member_id) REFERENCES mindcrm.members(tenant_id,id), FOREIGN KEY (tenant_id,business_unit_id) REFERENCES mindcrm.business_units(tenant_id,id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,id)
);

CREATE INDEX deals_stage_owner ON mindcrm.deals(tenant_id,stage_id,owner_id);
CREATE INDEX leads_owner_followup ON mindcrm.leads(tenant_id,owner_id,next_follow_up_at);
CREATE INDEX docs_kind_status ON mindcrm.documents(tenant_id,kind,status,issue_date DESC);
CREATE INDEX docs_source ON mindcrm.documents(tenant_id,source_document_id);
CREATE INDEX docs_party ON mindcrm.documents(tenant_id,party_id);
CREATE INDEX payment_invoice ON mindcrm.payment_allocations(tenant_id,invoice_id);
CREATE INDEX stock_item_warehouse ON mindcrm.stock_movements(tenant_id,catalog_item_id,warehouse_id);
CREATE INDEX stock_reservation_lookup ON mindcrm.stock_reservations(tenant_id,catalog_item_id,warehouse_id,state);
CREATE INDEX audit_entity ON mindcrm.audit_events(tenant_id,entity_type,entity_id,created_at DESC);
CREATE INDEX outbox_pending ON mindcrm.outbox_events(available_at) WHERE processed_at IS NULL;

-- Invoker rights views: use the caller's RLS policies (PostgreSQL 15+).
CREATE VIEW mindcrm.invoice_balances WITH (security_invoker=true) AS
SELECT d.tenant_id,d.id,d.number,d.currency,d.total,
 coalesce(a.paid,0)::numeric(18,2) AS paid,
 (d.total-coalesce(a.paid,0))::numeric(18,2) AS outstanding
FROM mindcrm.documents d
LEFT JOIN LATERAL (
 SELECT sum(pa.amount) AS paid FROM mindcrm.payment_allocations pa
 JOIN mindcrm.payments p ON (p.tenant_id,p.id)=(pa.tenant_id,pa.payment_id)
 WHERE pa.tenant_id=d.tenant_id AND pa.invoice_id=d.id AND p.state='posted'
) a ON true WHERE d.kind='invoice' AND d.status='issued';
CREATE VIEW mindcrm.stock_on_hand WITH (security_invoker=true) AS
SELECT tenant_id,warehouse_id,catalog_item_id,sum(quantity_delta) AS on_hand
FROM mindcrm.stock_movements GROUP BY tenant_id,warehouse_id,catalog_item_id;

-- Atomic document sequence; call in the same transaction as insertion.
CREATE FUNCTION mindcrm.next_document_number(p_kind text,p_period text)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
 IF mindcrm.current_tenant() IS NULL THEN RAISE EXCEPTION 'Tenant context required'; END IF;
 INSERT INTO mindcrm.document_sequences(tenant_id,kind,period,next_value)
 VALUES(mindcrm.current_tenant(),p_kind,p_period,100002)
 ON CONFLICT(tenant_id,kind,period) DO UPDATE
 SET next_value=mindcrm.document_sequences.next_value+1
 RETURNING next_value-1 INTO n;
 RETURN n;
END $$;

-- Runtime role must be provisioned separately, NOLOGIN owner / non-owner
-- app role without BYPASSRLS. Do not expose SQL access or trust caller headers.
ALTER TABLE mindcrm.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.tenants USING(id=mindcrm.current_tenant()) WITH CHECK(id=mindcrm.current_tenant());
ALTER TABLE mindcrm.identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.identities FORCE ROW LEVEL SECURITY;
-- No identity policy: bootstrap/auth identity resolution uses a separately
-- restricted provisioning function or service, not arbitrary runtime reads.
ALTER TABLE mindcrm.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.departments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.departments USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.business_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.business_units FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.business_units USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.branches FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.branches USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.roles FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.roles USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.role_permissions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.role_permissions USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.members FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.members USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.parties FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.parties USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.party_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.party_addresses FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.party_addresses USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.contacts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.contacts USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.contact_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.contact_channels FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.contact_channels USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.lead_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.lead_sources FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.lead_sources USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.pipelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.pipelines FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.pipelines USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.pipeline_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.pipeline_stages FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.pipeline_stages USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.leads FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.leads USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.deals FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.deals USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.deal_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.deal_stage_history FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.deal_stage_history USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.tasks USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.catalog_categories FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.catalog_categories USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.catalog_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.catalog_items USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.warehouses FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.warehouses USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.document_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.document_sequences FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.document_sequences USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.documents FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.documents USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.document_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.document_lines FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.document_lines USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.approval_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.approval_rules FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.approval_rules USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.approval_rule_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.approval_rule_steps FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.approval_rule_steps USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.approval_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.approval_requests USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.approval_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.approval_decisions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.approval_decisions USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.payments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.payments USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.payment_allocations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.payment_allocations USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.stock_movements FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.stock_movements USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.stock_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.stock_reservations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.stock_reservations USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.audit_events FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.audit_events USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.idempotency_keys FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.idempotency_keys USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.outbox_events FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.outbox_events USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.sales_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.sales_targets FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.sales_targets USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
REVOKE ALL ON SCHEMA mindcrm FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA mindcrm FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA mindcrm FROM PUBLIC;
COMMIT;
-- Deliberately not granted: runtime rights, identity provisioning, per-record permissions.
-- Transactional command implementation must enforce aggregate totals, payment limits,
-- source line quantities, inventory reservations, stage transitions and approval eligibility.
