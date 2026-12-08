-- Apply as migration owner, after 001 and 002. Create a dedicated LOGIN
-- mindcrm_runtime role separately with a randomly generated secret, no BYPASSRLS.
-- Never use the migration owner or Supabase service role in the API.
BEGIN;
ALTER TABLE mindcrm.identities ENABLE ROW LEVEL SECURITY;
CREATE POLICY identity_self_read ON mindcrm.identities FOR SELECT USING
 (issuer=current_setting('mindcrm.issuer',true) AND subject=current_setting('mindcrm.subject',true));
ALTER TABLE mindcrm.documents ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
ALTER TABLE mindcrm.documents ADD COLUMN IF NOT EXISTS expires_on date;
ALTER TABLE mindcrm.documents ADD COLUMN IF NOT EXISTS warehouse_id uuid;
ALTER TABLE mindcrm.documents ADD CONSTRAINT document_warehouse_fk FOREIGN KEY(tenant_id,warehouse_id) REFERENCES mindcrm.warehouses(tenant_id,id);
-- Trial permissions: runtime SQL only. No direct browser/database access.
GRANT USAGE ON SCHEMA mindcrm TO mindcrm_runtime;
GRANT SELECT ON ALL TABLES IN SCHEMA mindcrm TO mindcrm_runtime;
GRANT INSERT ON mindcrm.parties,mindcrm.contacts,mindcrm.catalog_items,mindcrm.business_units,mindcrm.lead_sources,mindcrm.leads,mindcrm.deals,mindcrm.deal_stage_history,mindcrm.tasks,mindcrm.documents,mindcrm.document_lines,mindcrm.approval_requests,mindcrm.approval_decisions,mindcrm.payments,mindcrm.payment_allocations,mindcrm.audit_events,mindcrm.idempotency_keys,mindcrm.outbox_events,mindcrm.document_sequences,mindcrm.stock_movements,mindcrm.stock_reservations TO mindcrm_runtime;
GRANT UPDATE ON mindcrm.leads,mindcrm.deals,mindcrm.documents,mindcrm.approval_requests,mindcrm.payment_allocations,mindcrm.idempotency_keys,mindcrm.document_sequences,mindcrm.stock_reservations TO mindcrm_runtime;
GRANT EXECUTE ON FUNCTION mindcrm.current_tenant(),mindcrm.require_actor(uuid),mindcrm.next_document_number(text,text),mindcrm.convert_lead(uuid,uuid,uuid,uuid),mindcrm.allocate_payment(uuid,uuid,numeric,text,uuid) TO mindcrm_runtime;
COMMIT;
