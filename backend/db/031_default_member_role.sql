-- Baseline non-administrator role for workspace invitations. No user accounts are created here.
DO $role$
DECLARE workspace_id uuid; member_role_id uuid;
BEGIN
 FOR workspace_id IN SELECT id FROM mindcrm.tenants LOOP
  INSERT INTO mindcrm.roles(tenant_id,name) VALUES(workspace_id,'Member') ON CONFLICT(tenant_id,name) DO NOTHING;
  SELECT id INTO member_role_id FROM mindcrm.roles WHERE tenant_id=workspace_id AND name='Member';
  INSERT INTO mindcrm.role_permissions(tenant_id,role_id,permission,scope)
  SELECT workspace_id,member_role_id,p.permission,'all' FROM (VALUES
   ('dashboard:read'),('organizations:read'),('organizations:write'),('contacts:read'),('contacts:write'),
   ('leads:read'),('leads:write'),('deals:read'),('deals:write'),('quotations:read'),('quotations:write'),
   ('invoices:read'),('products:read'),('suppliers:read'),('tasks:read'),('tasks:write'),('warehouses:read')
  ) AS p(permission) WHERE true ON CONFLICT(tenant_id,role_id,permission) DO NOTHING;
 END LOOP;
END
$role$;
