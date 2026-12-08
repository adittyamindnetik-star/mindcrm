BEGIN;
-- Optimistic concurrency on editable directory records.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['parties','contacts','catalog_items','business_units','lead_sources','tasks','departments','branches','warehouses'] LOOP
 EXECUTE format('ALTER TABLE mindcrm.%I ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK(version>0)',t);
 END LOOP;
END $$;
ALTER TABLE mindcrm.members ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK(version>0);
ALTER TABLE mindcrm.catalog_items ADD COLUMN reorder_level numeric(18,4) NOT NULL DEFAULT 0 CHECK(reorder_level>=0);
ALTER TABLE mindcrm.leads ADD COLUMN fit_score integer CHECK(fit_score BETWEEN 0 AND 100);
ALTER TABLE mindcrm.leads ADD COLUMN engagement_score integer CHECK(engagement_score BETWEEN 0 AND 100);
ALTER TABLE mindcrm.leads ADD COLUMN urgency_score integer CHECK(urgency_score BETWEEN 0 AND 100);
ALTER TABLE mindcrm.leads ADD COLUMN completeness_score integer CHECK(completeness_score BETWEEN 0 AND 100);
ALTER TABLE mindcrm.leads ADD COLUMN score integer GENERATED ALWAYS AS (round(fit_score*.4+engagement_score*.3+urgency_score*.2+completeness_score*.1)::integer) STORED;
ALTER TABLE mindcrm.payments ADD COLUMN reversed_at timestamptz;
ALTER TABLE mindcrm.payments ADD COLUMN reversal_reason text;
ALTER TABLE mindcrm.payments ADD COLUMN reversed_by uuid;
ALTER TABLE mindcrm.payments ADD FOREIGN KEY(tenant_id,reversed_by) REFERENCES mindcrm.members(tenant_id,id);
CREATE UNIQUE INDEX payments_external_reference ON mindcrm.payments(tenant_id,method,external_reference) WHERE external_reference IS NOT NULL AND state='posted';
CREATE INDEX active_tasks ON mindcrm.tasks(tenant_id,assignee_id,due_at) WHERE completed_at IS NULL;
CREATE INDEX party_duplicates ON mindcrm.parties(tenant_id,normalized_name);
CREATE INDEX lead_score_idx ON mindcrm.leads(tenant_id,score DESC);
GRANT UPDATE ON mindcrm.parties,mindcrm.contacts,mindcrm.catalog_items,mindcrm.business_units,mindcrm.lead_sources,mindcrm.tasks,mindcrm.departments,mindcrm.branches,mindcrm.warehouses,mindcrm.payments TO mindcrm_runtime;
GRANT INSERT ON mindcrm.departments,mindcrm.branches,mindcrm.warehouses,mindcrm.contact_channels TO mindcrm_runtime;
GRANT UPDATE(active,department_id,business_unit_id,branch_id,manager_id,display_name,version) ON mindcrm.members TO mindcrm_runtime;
COMMIT;
