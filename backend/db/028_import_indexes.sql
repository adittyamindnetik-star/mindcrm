BEGIN;
-- Lookup indexes for batch duplicate validation and case-insensitive record names.
CREATE INDEX IF NOT EXISTS contacts_import_lookup ON mindcrm.contacts(tenant_id,party_id,lower(btrim(full_name)));
CREATE INDEX IF NOT EXISTS leads_import_lookup ON mindcrm.leads(tenant_id,party_id,lower(btrim(title)));
CREATE INDEX IF NOT EXISTS catalog_import_lookup ON mindcrm.catalog_items(tenant_id,lower(btrim(sku)));
CREATE INDEX IF NOT EXISTS parties_import_lookup ON mindcrm.parties(tenant_id,lower(btrim(legal_name)));
COMMIT;
