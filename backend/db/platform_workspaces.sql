\set ON_ERROR_STOP on
-- Trusted operator report; not exposed to tenant admins. No individual identity data.
SELECT t.id,t.slug,t.legal_name,t.active,t.base_currency,
 coalesce(s.plan,'trial') plan,coalesce(p.state,'unconfigured') contract_state,p.period_end,p.version contract_version,
 (SELECT count(*) FROM mindcrm.members m WHERE m.tenant_id=t.id AND m.active) active_members,
 (SELECT count(*) FROM mindcrm.documents d WHERE d.tenant_id=t.id) documents
FROM mindcrm.tenants t LEFT JOIN mindcrm.workspace_settings s ON s.tenant_id=t.id
LEFT JOIN mindcrm.platform_subscriptions p ON p.tenant_id=t.id ORDER BY t.created_at DESC;
