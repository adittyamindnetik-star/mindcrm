BEGIN;
-- Indexes support membership, ownership, list pagination, source-line lookup and audit access.
CREATE INDEX IF NOT EXISTS members_identity_active ON mindcrm.members(tenant_id,identity_id) WHERE active;
CREATE INDEX IF NOT EXISTS members_reporting_active ON mindcrm.members(tenant_id,manager_id,id) WHERE active;
CREATE INDEX IF NOT EXISTS party_owner_recent ON mindcrm.parties(tenant_id,owner_id,created_at DESC,id);
CREATE INDEX IF NOT EXISTS lead_owner_recent ON mindcrm.leads(tenant_id,owner_id,created_at DESC,id);
CREATE INDEX IF NOT EXISTS document_owner_recent ON mindcrm.documents(tenant_id,kind,owner_id,created_at DESC,id);
CREATE INDEX IF NOT EXISTS source_lines_lookup ON mindcrm.document_lines(tenant_id,source_line_id) WHERE source_line_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS audit_recent ON mindcrm.audit_events(tenant_id,created_at DESC,id);
CREATE INDEX IF NOT EXISTS supplier_payment_bill ON mindcrm.supplier_payments(tenant_id,bill_id) WHERE reversed_at IS NULL;
CREATE INDEX IF NOT EXISTS recurring_due ON mindcrm.recurring_contracts(tenant_id,next_due) WHERE state='active';
COMMIT;
