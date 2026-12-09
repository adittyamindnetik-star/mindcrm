-- psql template. Execute as trusted provisioning admin with BYPASSRLS.
-- psql -v ON_ERROR_STOP=1 -v issuer='https://PROJECT.supabase.co/auth/v1' -v user_one='UUID' -v user_two='UUID' -f db/bootstrap_trial.sql
-- Each invocation creates a new workspace; use distinct test Auth users.
BEGIN;
INSERT INTO mindcrm.tenants(slug,legal_name) VALUES('trial-'||substr(gen_random_uuid()::text,1,8),'MindCRM Trial') RETURNING id AS tenant_id \gset
INSERT INTO mindcrm.identities(issuer,subject) VALUES(:'issuer',:'user_one') ON CONFLICT(issuer,subject) DO UPDATE SET subject=excluded.subject RETURNING id AS identity_one \gset
INSERT INTO mindcrm.identities(issuer,subject) VALUES(:'issuer',:'user_two') ON CONFLICT(issuer,subject) DO UPDATE SET subject=excluded.subject RETURNING id AS identity_two \gset
INSERT INTO mindcrm.roles(tenant_id,name) VALUES(:'tenant_id','Admin') RETURNING id AS role_id \gset
INSERT INTO mindcrm.roles(tenant_id,name) VALUES(:'tenant_id','Member') ON CONFLICT(tenant_id,name) DO NOTHING;
INSERT INTO mindcrm.role_permissions(tenant_id,role_id,permission,scope) SELECT :'tenant_id',id,p.permission,'all' FROM mindcrm.roles CROSS JOIN (VALUES('dashboard:read'),('organizations:read'),('organizations:write'),('contacts:read'),('contacts:write'),('leads:read'),('leads:write'),('deals:read'),('deals:write'),('quotations:read'),('quotations:write'),('invoices:read'),('products:read'),('suppliers:read'),('tasks:read'),('tasks:write'),('warehouses:read')) p(permission) WHERE tenant_id=:'tenant_id' AND name='Member' ON CONFLICT(tenant_id,role_id,permission) DO NOTHING;
INSERT INTO mindcrm.members(tenant_id,identity_id,role_id,display_name) VALUES(:'tenant_id',:'identity_one',:'role_id','Trial administrator'),(:'tenant_id',:'identity_two',:'role_id','Trial approver');
INSERT INTO mindcrm.pipelines(tenant_id,name) VALUES(:'tenant_id','Enterprise sales') RETURNING id AS pipeline_id \gset
INSERT INTO mindcrm.pipeline_stages(tenant_id,pipeline_id,name,position,probability,outcome)
VALUES(:'tenant_id',:'pipeline_id','Generated Lead',1,10,'open'),(:'tenant_id',:'pipeline_id','Proposal Sent',2,50,'open'),(:'tenant_id',:'pipeline_id','Negotiation',3,75,'open'),(:'tenant_id',:'pipeline_id','Won',4,100,'won'),(:'tenant_id',:'pipeline_id','Lost',5,0,'lost');
WITH rules AS (INSERT INTO mindcrm.approval_rules(tenant_id,document_kind,name) SELECT :'tenant_id'::uuid,kind,'Trial approval' FROM unnest(ARRAY['quotation','purchase_order','internal_requisition','external_requisition']) kind RETURNING tenant_id,id)
INSERT INTO mindcrm.approval_rule_steps(tenant_id,rule_id,position,role_id,required_count) SELECT tenant_id,id,1,:'role_id',1 FROM rules;
INSERT INTO mindcrm.warehouses(tenant_id,code,name) VALUES(:'tenant_id','MAIN','Trial warehouse');
COMMIT;
\echo Workspace UUID: :tenant_id
