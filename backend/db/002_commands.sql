-- Draft command layer. PostgreSQL 15+. Apply after 001_schema.sql.
-- These are SECURITY INVOKER functions for a trusted API transaction only.
-- The API must verify identity, membership, action permission and record scope;
-- never expose these functions directly to browsers. No runtime grants here.
BEGIN;
CREATE FUNCTION mindcrm.require_actor(p_actor uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
BEGIN
 IF mindcrm.current_tenant() IS NULL OR NOT EXISTS (
  SELECT 1 FROM mindcrm.members m
  WHERE m.tenant_id=mindcrm.current_tenant() AND m.id=p_actor AND m.active
 ) THEN RAISE EXCEPTION 'Active member required' USING ERRCODE='42501'; END IF;
END $$;

-- Repeated conversion returns the existing deal, even with concurrent requests.
CREATE FUNCTION mindcrm.convert_lead(p_lead uuid,p_pipeline uuid,p_stage uuid,p_actor uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
DECLARE l mindcrm.leads%ROWTYPE; d uuid; t uuid:=mindcrm.current_tenant();
BEGIN
 PERFORM mindcrm.require_actor(p_actor);
 SELECT * INTO l FROM mindcrm.leads WHERE tenant_id=t AND id=p_lead FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Lead not found' USING ERRCODE='P0002'; END IF;
 SELECT id INTO d FROM mindcrm.deals WHERE tenant_id=t AND lead_id=p_lead;
 IF FOUND THEN RETURN d; END IF;
 IF l.status<>'qualified' OR l.party_id IS NULL OR l.owner_id IS NULL THEN
  RAISE EXCEPTION 'Qualified, assigned lead with a customer required' USING ERRCODE='23514';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM mindcrm.parties WHERE tenant_id=t AND id=l.party_id AND is_customer AND active)
 OR NOT EXISTS(SELECT 1 FROM mindcrm.members WHERE tenant_id=t AND id=l.owner_id AND active)
 OR NOT EXISTS(SELECT 1 FROM mindcrm.pipeline_stages s JOIN mindcrm.pipelines p
 ON (s.tenant_id,s.pipeline_id)=(p.tenant_id,p.id)
 WHERE s.tenant_id=t AND s.id=p_stage AND s.pipeline_id=p_pipeline AND s.outcome='open' AND p.active)
 THEN RAISE EXCEPTION 'Active customer, owner and open pipeline stage required' USING ERRCODE='23514'; END IF;
 INSERT INTO mindcrm.deals(tenant_id,title,lead_id,party_id,contact_id,owner_id,pipeline_id,stage_id,amount,currency)
 VALUES(t,l.title,l.id,l.party_id,l.contact_id,l.owner_id,p_pipeline,p_stage,l.estimate,l.currency) RETURNING id INTO d;
 UPDATE mindcrm.leads SET status='converted',version=version+1 WHERE tenant_id=t AND id=p_lead;
 INSERT INTO mindcrm.deal_stage_history(tenant_id,deal_id,to_stage_id,actor_id,reason)
 VALUES(t,d,p_stage,p_actor,'Lead conversion');
 INSERT INTO mindcrm.audit_events(tenant_id,actor_id,action,entity_type,entity_id,after_data)
 VALUES(t,p_actor,'lead.convert','deal',d,jsonb_build_object('lead_id',p_lead));
 INSERT INTO mindcrm.outbox_events(tenant_id,event_type,payload)
 VALUES(t,'lead.converted',jsonb_build_object('lead_id',p_lead,'deal_id',d));
 RETURN d;
END $$;

-- Apply one incremental allocation, with idempotency scoped to the tenant.
-- For a batch: pre-lock payment rows and then all invoice rows in UUID order;
-- all competing issue/reversal/credit commands must follow the same locking rule.
CREATE FUNCTION mindcrm.allocate_payment(p_payment uuid,p_invoice uuid,p_amount numeric,p_key text,p_actor uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
DECLARE t uuid:=mindcrm.current_tenant(); p mindcrm.payments%ROWTYPE;
 d mindcrm.documents%ROWTYPE; payment_used numeric; invoice_paid numeric;
 a uuid; req text; idem mindcrm.idempotency_keys%ROWTYPE;
BEGIN
 PERFORM mindcrm.require_actor(p_actor);
 IF p_amount IS NULL OR p_amount::text IN ('NaN','Infinity','-Infinity') OR p_amount<=0
 OR p_amount<>round(p_amount,2) OR p_amount>=10000000000000000
 OR p_key IS NULL OR length(btrim(p_key))=0 OR length(p_key)>200 THEN
  RAISE EXCEPTION 'Positive currency amount and idempotency key required' USING ERRCODE='22023';
 END IF;
 req:=jsonb_build_array(p_payment,p_invoice,p_amount,p_actor)::text;
 INSERT INTO mindcrm.idempotency_keys(tenant_id,operation,key,request_hash)
 VALUES(t,'payment.allocate',p_key,req) ON CONFLICT(tenant_id,operation,key) DO NOTHING;
 SELECT * INTO idem FROM mindcrm.idempotency_keys WHERE tenant_id=t AND operation='payment.allocate' AND key=p_key FOR UPDATE;
 IF idem.request_hash<>req THEN RAISE EXCEPTION 'Idempotency key reused with different request' USING ERRCODE='23505'; END IF;
 IF idem.response IS NOT NULL THEN RETURN (idem.response->>'allocation_id')::uuid; END IF;
 SELECT * INTO p FROM mindcrm.payments WHERE tenant_id=t AND id=p_payment FOR UPDATE;
 IF NOT FOUND OR p.state<>'posted' THEN RAISE EXCEPTION 'Posted payment required' USING ERRCODE='23514'; END IF;
 SELECT * INTO d FROM mindcrm.documents WHERE tenant_id=t AND id=p_invoice FOR UPDATE;
 IF NOT FOUND OR d.kind<>'invoice' OR d.status<>'issued'
 OR d.party_id IS DISTINCT FROM p.party_id OR d.currency<>p.currency THEN
  RAISE EXCEPTION 'Issued invoice for the same customer and currency required' USING ERRCODE='23514';
 END IF;
 SELECT coalesce(sum(amount),0) INTO payment_used FROM mindcrm.payment_allocations WHERE tenant_id=t AND payment_id=p_payment;
 SELECT coalesce(sum(pa.amount),0) INTO invoice_paid FROM mindcrm.payment_allocations pa
 JOIN mindcrm.payments pay ON (pay.tenant_id,pay.id)=(pa.tenant_id,pa.payment_id)
 WHERE pa.tenant_id=t AND pa.invoice_id=p_invoice AND pay.state='posted';
 IF p_amount>p.amount-payment_used OR p_amount>d.total-invoice_paid THEN
  RAISE EXCEPTION 'Allocation exceeds unallocated payment or invoice balance' USING ERRCODE='23514';
 END IF;
 INSERT INTO mindcrm.payment_allocations AS existing(tenant_id,payment_id,invoice_id,amount)
 VALUES(t,p_payment,p_invoice,p_amount) ON CONFLICT(tenant_id,payment_id,invoice_id)
 DO UPDATE SET amount=existing.amount+excluded.amount RETURNING id INTO a;
 INSERT INTO mindcrm.audit_events(tenant_id,actor_id,action,entity_type,entity_id,after_data)
 VALUES(t,p_actor,'payment.allocate','invoice',p_invoice,jsonb_build_object('payment_id',p_payment,'allocation_id',a,'amount',p_amount));
 INSERT INTO mindcrm.outbox_events(tenant_id,event_type,payload)
 VALUES(t,'payment.allocated',jsonb_build_object('invoice_id',p_invoice,'payment_id',p_payment,'amount',p_amount));
 UPDATE mindcrm.idempotency_keys SET response=jsonb_build_object('allocation_id',a) WHERE tenant_id=t AND id=idem.id;
 RETURN a;
END $$;
REVOKE ALL ON FUNCTION mindcrm.require_actor(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION mindcrm.convert_lead(uuid,uuid,uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION mindcrm.allocate_payment(uuid,uuid,numeric,text,uuid) FROM PUBLIC;
COMMIT;
-- Before runtime grants: test concurrent calls, tenant/record access, and all
-- other writers (payment reversal, credits, invoice issue) under the same locks.
-- Credit notes and payment reversals are NOT implemented by this migration.
