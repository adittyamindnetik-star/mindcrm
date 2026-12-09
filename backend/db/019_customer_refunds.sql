BEGIN;
CREATE TABLE mindcrm.customer_refunds(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 invoice_id uuid NOT NULL,credit_note_id uuid NOT NULL,payment_id uuid NOT NULL,
 amount numeric(18,2) NOT NULL CHECK(amount>0),external_reference text NOT NULL CHECK(length(external_reference) BETWEEN 1 AND 250),
 recorded_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,external_reference),
 FOREIGN KEY(tenant_id,invoice_id) REFERENCES mindcrm.documents(tenant_id,id),
 FOREIGN KEY(tenant_id,credit_note_id) REFERENCES mindcrm.documents(tenant_id,id),
 FOREIGN KEY(tenant_id,payment_id,invoice_id) REFERENCES mindcrm.payment_allocations(tenant_id,payment_id,invoice_id),
 FOREIGN KEY(tenant_id,recorded_by) REFERENCES mindcrm.members(tenant_id,id)
);
ALTER TABLE mindcrm.customer_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.customer_refunds FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.customer_refunds USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
GRANT SELECT,INSERT ON mindcrm.customer_refunds TO mindcrm_runtime;
REVOKE ALL ON mindcrm.customer_refunds FROM PUBLIC;
CREATE OR REPLACE VIEW mindcrm.invoice_balances WITH (security_invoker=true) AS
SELECT d.tenant_id,d.id,d.number,d.currency,d.total,(coalesce(a.paid,0)-coalesce(r.refunded,0))::numeric(18,2) AS paid,
(d.total-coalesce(a.paid,0)+coalesce(r.refunded,0)-coalesce(c.credited,0))::numeric(18,2) AS outstanding,
coalesce(c.credited,0)::numeric(18,2) AS credited,coalesce(r.refunded,0)::numeric(18,2) AS refunded
FROM mindcrm.documents d
LEFT JOIN LATERAL (SELECT sum(pa.amount) AS paid FROM mindcrm.payment_allocations pa JOIN mindcrm.payments p ON(p.tenant_id,p.id)=(pa.tenant_id,pa.payment_id) WHERE pa.tenant_id=d.tenant_id AND pa.invoice_id=d.id AND p.state='posted') a ON true
LEFT JOIN LATERAL (SELECT sum(total) AS credited FROM mindcrm.documents WHERE tenant_id=d.tenant_id AND source_document_id=d.id AND kind='credit_note' AND status='issued') c ON true
LEFT JOIN LATERAL (SELECT sum(amount) AS refunded FROM mindcrm.customer_refunds WHERE tenant_id=d.tenant_id AND invoice_id=d.id) r ON true
WHERE d.kind='invoice' AND d.status='issued';
CREATE OR REPLACE FUNCTION mindcrm.allocate_payment(p_payment uuid,p_invoice uuid,p_amount numeric,p_key text,p_actor uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
DECLARE t uuid:=mindcrm.current_tenant(); p mindcrm.payments%ROWTYPE;
 d mindcrm.documents%ROWTYPE; payment_used numeric; invoice_paid numeric; invoice_credit numeric;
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
 SELECT invoice_paid-coalesce(sum(amount),0) INTO invoice_paid FROM mindcrm.customer_refunds WHERE tenant_id=t AND invoice_id=p_invoice;
 SELECT coalesce(sum(total),0) INTO invoice_credit FROM mindcrm.documents WHERE tenant_id=t AND source_document_id=p_invoice AND kind='credit_note' AND status='issued';
 IF p_amount>p.amount-payment_used OR p_amount>d.total-invoice_paid-invoice_credit THEN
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

COMMIT;
