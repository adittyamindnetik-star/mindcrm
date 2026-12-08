-- Disposable PostgreSQL only. Run after 001_schema.sql and 002_commands.sql
-- as a test superuser. All fixtures and test role are rolled back.
-- psql -v ON_ERROR_STOP=1 -f backend/db/tests/smoke.sql
BEGIN;
CREATE ROLE mindcrm_smoke_runtime NOLOGIN NOBYPASSRLS;
GRANT USAGE ON SCHEMA mindcrm TO mindcrm_smoke_runtime;
GRANT SELECT ON mindcrm.parties TO mindcrm_smoke_runtime;
GRANT EXECUTE ON FUNCTION mindcrm.current_tenant() TO mindcrm_smoke_runtime;
DO $$
DECLARE t uuid; other_t uuid; ident uuid; role_id uuid; actor uuid; customer uuid;
 other_customer uuid; pl uuid; stage uuid; lead uuid; deal uuid; inv uuid; pay uuid; allocation uuid;
BEGIN
 INSERT INTO mindcrm.tenants(slug,legal_name) VALUES('test-a','Test A') RETURNING id INTO t;
 INSERT INTO mindcrm.tenants(slug,legal_name) VALUES('test-b','Test B') RETURNING id INTO other_t;
 PERFORM set_config('mindcrm.tenant_id',t::text,true);
 PERFORM set_config('mindcrm.test_other_tenant',other_t::text,true);
 INSERT INTO mindcrm.identities(issuer,subject) VALUES('test','actor') RETURNING id INTO ident;
 INSERT INTO mindcrm.roles(tenant_id,name) VALUES(t,'Admin') RETURNING id INTO role_id;
 INSERT INTO mindcrm.members(tenant_id,identity_id,role_id,display_name) VALUES(t,ident,role_id,'Test actor') RETURNING id INTO actor;
 INSERT INTO mindcrm.parties(tenant_id,legal_name,is_customer) VALUES(t,'Test customer',true) RETURNING id INTO customer;
 INSERT INTO mindcrm.parties(tenant_id,legal_name,is_customer) VALUES(other_t,'Other customer',true) RETURNING id INTO other_customer;
 INSERT INTO mindcrm.pipelines(tenant_id,name) VALUES(t,'Sales') RETURNING id INTO pl;
 INSERT INTO mindcrm.pipeline_stages(tenant_id,pipeline_id,name,position,probability) VALUES(t,pl,'Qualified',1,25) RETURNING id INTO stage;
 INSERT INTO mindcrm.leads(tenant_id,title,party_id,owner_id,estimate,status) VALUES(t,'Test lead',customer,actor,100,'qualified') RETURNING id INTO lead;
 deal:=mindcrm.convert_lead(lead,pl,stage,actor);
 IF mindcrm.convert_lead(lead,pl,stage,actor)<>deal THEN RAISE EXCEPTION 'Conversion not idempotent'; END IF;
 IF (SELECT count(*) FROM mindcrm.deals WHERE tenant_id=t AND lead_id=lead)<>1 THEN RAISE EXCEPTION 'Duplicate deal'; END IF;
 BEGIN
  INSERT INTO mindcrm.contacts(tenant_id,party_id,full_name) VALUES(t,other_customer,'Invalid cross-tenant contact');
  RAISE EXCEPTION 'Cross-tenant foreign key unexpectedly accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
 IF mindcrm.next_document_number('invoice','2026-12')<>100001 OR mindcrm.next_document_number('invoice','2026-12')<>100002 THEN RAISE EXCEPTION 'Sequence failed'; END IF;
 INSERT INTO mindcrm.documents(tenant_id,kind,number,title,party_id,owner_id,status,subtotal)
 VALUES(t,'invoice','TEST-IN-001','Test invoice',customer,actor,'issued',100) RETURNING id INTO inv;
 INSERT INTO mindcrm.payments(tenant_id,number,party_id,recorded_by,currency,amount,method)
 VALUES(t,'TEST-RC-001',customer,actor,'BDT',150,'bank') RETURNING id INTO pay;
 allocation:=mindcrm.allocate_payment(pay,inv,60,'test-key',actor);
 IF mindcrm.allocate_payment(pay,inv,60,'test-key',actor)<>allocation THEN RAISE EXCEPTION 'Payment retry not idempotent'; END IF;
 IF (SELECT outstanding FROM mindcrm.invoice_balances WHERE tenant_id=t AND id=inv)<>40 THEN RAISE EXCEPTION 'Incorrect outstanding'; END IF;
 BEGIN
  PERFORM mindcrm.allocate_payment(pay,inv,41,'overpay',actor);
  RAISE EXCEPTION 'Overpayment unexpectedly accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 PERFORM mindcrm.allocate_payment(pay,inv,40,'final-payment',actor);
 IF (SELECT outstanding FROM mindcrm.invoice_balances WHERE tenant_id=t AND id=inv)<>0 THEN RAISE EXCEPTION 'Incorrect paid invoice balance'; END IF;
END $$;
SET LOCAL ROLE mindcrm_smoke_runtime;
DO $$
BEGIN
 IF (SELECT count(*) FROM mindcrm.parties)<>1 THEN RAISE EXCEPTION 'Tenant isolation failed'; END IF;
 IF EXISTS(SELECT 1 FROM mindcrm.parties WHERE tenant_id=current_setting('mindcrm.test_other_tenant')::uuid) THEN RAISE EXCEPTION 'Cross-tenant read'; END IF;
 PERFORM set_config('mindcrm.tenant_id','',true);
 IF EXISTS(SELECT 1 FROM mindcrm.parties) THEN RAISE EXCEPTION 'Missing tenant context should hide records'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
-- Concurrent execution, actual API permission matrix, migrations and credit/reversal
-- tests are additional release gates, not covered by this single-session smoke test.
