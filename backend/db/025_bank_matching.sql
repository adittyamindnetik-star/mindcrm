BEGIN;
CREATE TABLE mindcrm.bank_statement_lines(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 account_id uuid NOT NULL,transaction_date date NOT NULL,external_reference text NOT NULL CHECK(length(external_reference) BETWEEN 1 AND 150),
 description text NOT NULL CHECK(length(description) BETWEEN 1 AND 500),amount numeric(18,2) NOT NULL CHECK(amount<>0),
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,account_id,external_reference),
 FOREIGN KEY(tenant_id,account_id) REFERENCES mindcrm.ledger_accounts(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE TABLE mindcrm.bank_matches(
 tenant_id uuid NOT NULL,statement_id uuid NOT NULL,journal_id uuid NOT NULL,line_position integer NOT NULL,
 matched_by uuid NOT NULL,matched_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,statement_id),UNIQUE(tenant_id,journal_id,line_position),
 FOREIGN KEY(tenant_id,statement_id) REFERENCES mindcrm.bank_statement_lines(tenant_id,id),
 FOREIGN KEY(tenant_id,journal_id,line_position) REFERENCES mindcrm.journal_lines(tenant_id,journal_id,position),
 FOREIGN KEY(tenant_id,matched_by) REFERENCES mindcrm.members(tenant_id,id)
);
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['bank_statement_lines','bank_matches'] LOOP
 EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
 EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
 EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
 EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
 END LOOP;
END $$;
GRANT SELECT,INSERT ON mindcrm.bank_statement_lines,mindcrm.bank_matches TO mindcrm_runtime;
GRANT DELETE ON mindcrm.bank_matches TO mindcrm_runtime;
CREATE INDEX bank_statement_date ON mindcrm.bank_statement_lines(tenant_id,account_id,transaction_date);
COMMIT;
