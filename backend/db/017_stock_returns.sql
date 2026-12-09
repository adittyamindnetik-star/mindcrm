BEGIN;
ALTER TABLE mindcrm.stock_movements DROP CONSTRAINT stock_movements_cost_basis_check;
ALTER TABLE mindcrm.stock_movements ADD CHECK(cost_basis IN ('receipt_net','weighted_average','transfer_carry','adjustment_entered','return_original','unknown'));
CREATE TABLE mindcrm.stock_returns(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 challan_id uuid NOT NULL,warehouse_id uuid NOT NULL,recorded_by uuid NOT NULL,reason text NOT NULL CHECK(length(reason)>=8),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),
 FOREIGN KEY(tenant_id,challan_id) REFERENCES mindcrm.documents(tenant_id,id),
 FOREIGN KEY(tenant_id,warehouse_id) REFERENCES mindcrm.warehouses(tenant_id,id),
 FOREIGN KEY(tenant_id,recorded_by) REFERENCES mindcrm.members(tenant_id,id)
);
CREATE TABLE mindcrm.stock_return_lines(
 tenant_id uuid NOT NULL,return_id uuid NOT NULL,source_line_id uuid NOT NULL,quantity numeric(18,4) NOT NULL CHECK(quantity>0),
 PRIMARY KEY(tenant_id,return_id,source_line_id),
 FOREIGN KEY(tenant_id,return_id) REFERENCES mindcrm.stock_returns(tenant_id,id),
 FOREIGN KEY(tenant_id,source_line_id) REFERENCES mindcrm.document_lines(tenant_id,id)
);
ALTER TABLE mindcrm.stock_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.stock_returns FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.stock_returns USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.stock_return_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.stock_return_lines FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.stock_return_lines USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
CREATE INDEX stock_return_source_line ON mindcrm.stock_return_lines(tenant_id,source_line_id);
GRANT SELECT,INSERT ON mindcrm.stock_returns,mindcrm.stock_return_lines TO mindcrm_runtime;
REVOKE ALL ON mindcrm.stock_returns,mindcrm.stock_return_lines FROM PUBLIC;
CREATE OR REPLACE FUNCTION mindcrm.cost_stock_movement() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
DECLARE qty numeric; val numeric; unknown_count integer; transfer_value numeric; transfer_count integer;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':'||NEW.warehouse_id::text||':'||NEW.catalog_item_id::text,0));
 SELECT coalesce(sum(quantity_delta),0),coalesce(sum(value_delta),0),count(*) FILTER (WHERE value_delta IS NULL)
 INTO qty,val,unknown_count FROM mindcrm.stock_movements WHERE tenant_id=NEW.tenant_id AND warehouse_id=NEW.warehouse_id AND catalog_item_id=NEW.catalog_item_id;
 IF NEW.quantity_delta<0 THEN
   IF qty < -NEW.quantity_delta THEN RAISE EXCEPTION 'Negative stock' USING ERRCODE='23514'; END IF;
   IF unknown_count>0 THEN NEW.value_delta=NULL; NEW.cost_basis='unknown';
   ELSE NEW.value_delta=CASE WHEN qty=-NEW.quantity_delta THEN -val ELSE round(val*NEW.quantity_delta/qty,2) END; NEW.cost_basis='weighted_average'; END IF;
 ELSIF NEW.kind='transfer_in' THEN
   SELECT count(*),max(value_delta) INTO transfer_count,transfer_value FROM mindcrm.stock_movements
   WHERE tenant_id=NEW.tenant_id AND catalog_item_id=NEW.catalog_item_id AND operation_key=regexp_replace(NEW.operation_key,':transfer_in$',':transfer_out') AND kind='transfer_out' AND quantity_delta=-NEW.quantity_delta;
   IF transfer_count<>1 THEN RAISE EXCEPTION 'Transfer missing matching outbound movement' USING ERRCODE='23514'; END IF;
   NEW.value_delta=-transfer_value; NEW.cost_basis=CASE WHEN transfer_value IS NULL THEN 'unknown' ELSE 'transfer_carry' END;
 ELSIF NEW.kind='receipt' AND NEW.cost_basis='receipt_net' AND NEW.value_delta>=0 THEN
   NULL;
 ELSIF NEW.kind='reversal' AND NEW.cost_basis='return_original' AND NEW.value_delta>=0 THEN
   NULL;
 ELSIF NEW.kind='adjustment' AND NEW.cost_basis='adjustment_entered' AND NEW.value_delta>=0 THEN
   NULL;
 ELSE
   NEW.value_delta=NULL; NEW.cost_basis='unknown';
 END IF;
 RETURN NEW;
END $$;

COMMIT;
