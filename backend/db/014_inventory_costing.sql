BEGIN;
-- Perpetual moving weighted average, excluding recoverable taxes. Monetary
-- values use tenant base currency. Older uncosted movements remain unknown.
ALTER TABLE mindcrm.stock_movements ADD COLUMN value_delta numeric(20,2);
ALTER TABLE mindcrm.stock_movements ADD COLUMN cost_basis text CHECK(cost_basis IN ('receipt_net','weighted_average','transfer_carry','adjustment_entered','unknown'));
CREATE FUNCTION mindcrm.cost_stock_movement() RETURNS trigger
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
 ELSIF NEW.kind='adjustment' AND NEW.cost_basis='adjustment_entered' AND NEW.value_delta>=0 THEN
   NULL;
 ELSE
   NEW.value_delta=NULL; NEW.cost_basis='unknown';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER stock_cost_before_insert BEFORE INSERT ON mindcrm.stock_movements FOR EACH ROW EXECUTE FUNCTION mindcrm.cost_stock_movement();
CREATE VIEW mindcrm.inventory_valuation WITH(security_invoker=true) AS
 SELECT sm.tenant_id,sm.warehouse_id,sm.catalog_item_id,i.sku,i.name,w.name warehouse,t.base_currency currency,
 sum(sm.quantity_delta)::numeric(18,4) on_hand,
 CASE WHEN count(*) FILTER(WHERE sm.value_delta IS NULL)=0 THEN sum(sm.value_delta)::numeric(20,2) END inventory_value,
 CASE WHEN count(*) FILTER(WHERE sm.value_delta IS NULL)=0 AND sum(sm.quantity_delta)>0 THEN round(sum(sm.value_delta)/sum(sm.quantity_delta),4) END average_unit_cost,
 CASE WHEN count(*) FILTER(WHERE sm.value_delta IS NULL)=0 THEN 'valued' ELSE 'unvalued_history' END valuation_state
 FROM mindcrm.stock_movements sm JOIN mindcrm.catalog_items i ON(i.tenant_id,i.id)=(sm.tenant_id,sm.catalog_item_id)
 JOIN mindcrm.warehouses w ON(w.tenant_id,w.id)=(sm.tenant_id,sm.warehouse_id) JOIN mindcrm.tenants t ON t.id=sm.tenant_id
 GROUP BY sm.tenant_id,sm.warehouse_id,sm.catalog_item_id,i.sku,i.name,w.name,t.base_currency;
GRANT SELECT ON mindcrm.inventory_valuation TO mindcrm_runtime;
REVOKE ALL ON mindcrm.inventory_valuation FROM PUBLIC;
COMMIT;
