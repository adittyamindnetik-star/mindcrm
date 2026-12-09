-- SQL-editor alternative to bootstrap_trial.sql. Fresh trial only.
-- Replace the THREE placeholder strings below with actual values.
-- Never place passwords here. Use a trusted provisioning administrator.
BEGIN;
DO $bootstrap$
DECLARE issuer_value text:='https://PROJECT.supabase.co/auth/v1';
 first_user uuid:='00000000-0000-0000-0000-000000000001';
 second_user uuid:='00000000-0000-0000-0000-000000000002';
 t uuid; i1 uuid; i2 uuid; r uuid; p uuid;
BEGIN
 IF issuer_value='https://PROJECT.supabase.co/auth/v1' OR first_user='00000000-0000-0000-0000-000000000001' OR second_user='00000000-0000-0000-0000-000000000002' OR first_user=second_user THEN RAISE EXCEPTION 'Replace issuer and two distinct confirmed Auth UUIDs'; END IF;
 IF (SELECT count(*) FROM auth.users WHERE id IN(first_user,second_user) AND email_confirmed_at IS NOT NULL)<>2 THEN RAISE EXCEPTION 'Two confirmed Supabase Auth users required'; END IF;
 IF EXISTS(SELECT 1 FROM mindcrm.tenants) THEN RAISE EXCEPTION 'Existing workspace: use reviewed provisioning instead'; END IF;
 INSERT INTO mindcrm.tenants(slug,legal_name) VALUES('mindcrm-trial','MindCRM Trial') RETURNING id INTO t;
 INSERT INTO mindcrm.identities(issuer,subject) VALUES(issuer_value,first_user::text) RETURNING id INTO i1;
 INSERT INTO mindcrm.identities(issuer,subject) VALUES(issuer_value,second_user::text) RETURNING id INTO i2;
 INSERT INTO mindcrm.roles(tenant_id,name) VALUES(t,'Admin') RETURNING id INTO r;
 INSERT INTO mindcrm.roles(tenant_id,name) VALUES(t,'Member') ON CONFLICT(tenant_id,name) DO NOTHING;
 INSERT INTO mindcrm.role_permissions(tenant_id,role_id,permission,scope)
 SELECT t,mr.id,p.permission,'all' FROM mindcrm.roles mr CROSS JOIN (VALUES('dashboard:read'),('organizations:read'),('organizations:write'),('contacts:read'),('contacts:write'),('leads:read'),('leads:write'),('deals:read'),('deals:write'),('quotations:read'),('quotations:write'),('invoices:read'),('products:read'),('suppliers:read'),('tasks:read'),('tasks:write'),('warehouses:read')) p(permission) WHERE mr.tenant_id=t AND mr.name='Member' ON CONFLICT(tenant_id,role_id,permission) DO NOTHING;
 INSERT INTO mindcrm.members(tenant_id,identity_id,role_id,display_name) VALUES(t,i1,r,'Trial administrator'),(t,i2,r,'Trial approver');
 INSERT INTO mindcrm.pipelines(tenant_id,name) VALUES(t,'Enterprise sales') RETURNING id INTO p;
 INSERT INTO mindcrm.pipeline_stages(tenant_id,pipeline_id,name,position,probability,outcome) VALUES(t,p,'Generated Lead',1,10,'open'),(t,p,'Proposal Sent',2,50,'open'),(t,p,'Negotiation',3,75,'open'),(t,p,'Won',4,100,'won'),(t,p,'Lost',5,0,'lost');
 WITH rules AS (INSERT INTO mindcrm.approval_rules(tenant_id,document_kind,name) SELECT t,kind,'Trial approval' FROM unnest(ARRAY['quotation','purchase_order','internal_requisition','external_requisition']) kind RETURNING tenant_id,id)
 INSERT INTO mindcrm.approval_rule_steps(tenant_id,rule_id,position,role_id,required_count) SELECT tenant_id,id,1,r,1 FROM rules;
 INSERT INTO mindcrm.warehouses(tenant_id,code,name) VALUES(t,'MAIN','Trial warehouse');
END $bootstrap$;
SELECT id AS workspace_uuid FROM mindcrm.tenants WHERE slug='mindcrm-trial';
COMMIT;
