BEGIN;
CREATE TABLE mindcrm.ledger_accounts(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 code text NOT NULL CHECK(length(code) BETWEEN 1 AND 24),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 150),
 account_type text NOT NULL CHECK(account_type IN ('asset','liability','equity','income','expense')),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,code)
);
CREATE TABLE mindcrm.ledger_periods(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),month_start date NOT NULL CHECK(extract(day from month_start)=1),
 closed_by uuid NOT NULL,closed_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,month_start),
 FOREIGN KEY(tenant_id,closed_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE TABLE mindcrm.journals(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 entry_date date NOT NULL,description text NOT NULL CHECK(length(description) BETWEEN 3 AND 500),
 reference text NOT NULL CHECK(length(reference) BETWEEN 1 AND 150),currency char(3) NOT NULL,
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','posted')),
 created_by uuid NOT NULL,posted_by uuid,posted_at timestamptz,reverses_id uuid,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,reference),
 UNIQUE(tenant_id,reverses_id),FOREIGN KEY(tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id),
 FOREIGN KEY(tenant_id,posted_by) REFERENCES mindcrm.members(tenant_id,id),
 FOREIGN KEY(tenant_id,reverses_id) REFERENCES mindcrm.journals(tenant_id,id),
 CHECK((state='draft' AND posted_by IS NULL AND posted_at IS NULL) OR (state='posted' AND posted_by IS NOT NULL AND posted_at IS NOT NULL AND posted_by<>created_by)),
 CHECK(reverses_id IS DISTINCT FROM id)
);
CREATE TABLE mindcrm.journal_lines(
 tenant_id uuid NOT NULL,journal_id uuid NOT NULL,position integer NOT NULL CHECK(position>0),
 account_id uuid NOT NULL,debit numeric(18,2) NOT NULL DEFAULT 0,credit numeric(18,2) NOT NULL DEFAULT 0,
 CHECK((debit>0 AND credit=0) OR (credit>0 AND debit=0)),PRIMARY KEY(tenant_id,journal_id,position),
 FOREIGN KEY(tenant_id,journal_id) REFERENCES mindcrm.journals(tenant_id,id),
 FOREIGN KEY(tenant_id,account_id) REFERENCES mindcrm.ledger_accounts(tenant_id,id)
);
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['ledger_accounts','ledger_periods','journals','journal_lines'] LOOP
 EXECUTE format('ALTER TABLE mindcrm.%I ENABLE ROW LEVEL SECURITY',tbl);
 EXECUTE format('ALTER TABLE mindcrm.%I FORCE ROW LEVEL SECURITY',tbl);
 EXECUTE format('CREATE POLICY tenant_scope ON mindcrm.%I USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant())',tbl);
 EXECUTE format('REVOKE ALL ON mindcrm.%I FROM PUBLIC',tbl);
 END LOOP;
END $$;
CREATE FUNCTION mindcrm.guard_journal() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
DECLARE dr numeric;cr numeric;n integer;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.state<>'draft' THEN RAISE EXCEPTION 'Journal must start as draft' USING ERRCODE='23514'; END IF;
  RETURN NEW;
 END IF;
 IF OLD.state='posted' OR NEW.state<>'posted' OR (to_jsonb(NEW)-ARRAY['state','posted_by','posted_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['state','posted_by','posted_at']) THEN
 RAISE EXCEPTION 'Immutable journal; only posting permitted' USING ERRCODE='23514'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':ledger',0));
 IF EXISTS(SELECT 1 FROM mindcrm.ledger_periods WHERE tenant_id=NEW.tenant_id AND month_start=date_trunc('month',NEW.entry_date)::date) THEN RAISE EXCEPTION 'Accounting month closed' USING ERRCODE='23514'; END IF;
 SELECT count(*),coalesce(sum(debit),0),coalesce(sum(credit),0) INTO n,dr,cr FROM mindcrm.journal_lines WHERE tenant_id=NEW.tenant_id AND journal_id=NEW.id;
 IF n<2 OR dr<>cr OR dr<=0 THEN RAISE EXCEPTION 'Journal is not balanced' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER journal_post_guard BEFORE INSERT OR UPDATE ON mindcrm.journals FOR EACH ROW EXECUTE FUNCTION mindcrm.guard_journal();
CREATE FUNCTION mindcrm.guard_journal_line() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM mindcrm.journals WHERE tenant_id=NEW.tenant_id AND id=NEW.journal_id AND state='draft' FOR UPDATE) THEN RAISE EXCEPTION 'Posted journal lines immutable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER journal_line_guard BEFORE INSERT ON mindcrm.journal_lines FOR EACH ROW EXECUTE FUNCTION mindcrm.guard_journal_line();
GRANT SELECT,INSERT ON mindcrm.ledger_accounts,mindcrm.ledger_periods,mindcrm.journals,mindcrm.journal_lines TO mindcrm_runtime;
GRANT UPDATE(state,posted_by,posted_at) ON mindcrm.journals TO mindcrm_runtime;
CREATE INDEX posted_journal_date ON mindcrm.journals(tenant_id,entry_date) WHERE state='posted';
CREATE INDEX journal_account_lookup ON mindcrm.journal_lines(tenant_id,account_id,journal_id);
COMMIT;
