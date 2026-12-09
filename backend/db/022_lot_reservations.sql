BEGIN;
ALTER TABLE mindcrm.stock_reservations ADD COLUMN lot_id uuid;
ALTER TABLE mindcrm.stock_reservations ADD FOREIGN KEY(tenant_id,catalog_item_id,lot_id) REFERENCES mindcrm.stock_lots(tenant_id,catalog_item_id,id);
CREATE INDEX active_lot_reservations ON mindcrm.stock_reservations(tenant_id,warehouse_id,lot_id) WHERE state='active' AND lot_id IS NOT NULL;
CREATE OR REPLACE FUNCTION mindcrm.check_stock_trace() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
DECLARE mode text; expiry date; qty numeric; total_qty numeric; today date;
BEGIN
 SELECT tracking_mode INTO mode FROM mindcrm.catalog_items WHERE tenant_id=NEW.tenant_id AND id=NEW.catalog_item_id;
 IF mode='none' THEN
  IF NEW.lot_id IS NOT NULL THEN RAISE EXCEPTION 'Untracked item cannot use lot' USING ERRCODE='23514'; END IF;
  RETURN NEW;
 END IF;
 IF NEW.lot_id IS NULL THEN RAISE EXCEPTION 'Tracked item requires lot or serial' USING ERRCODE='23514'; END IF;
 SELECT expiry_date INTO expiry FROM mindcrm.stock_lots WHERE tenant_id=NEW.tenant_id AND catalog_item_id=NEW.catalog_item_id AND id=NEW.lot_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown lot' USING ERRCODE='23503'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':lot:'||NEW.lot_id::text,0));
 SELECT coalesce(sum(quantity_delta),0) INTO qty FROM mindcrm.stock_movements WHERE tenant_id=NEW.tenant_id AND warehouse_id=NEW.warehouse_id AND lot_id=NEW.lot_id;
 IF NEW.quantity_delta<0 AND qty+NEW.quantity_delta<coalesce((SELECT sum(quantity) FROM mindcrm.stock_reservations WHERE tenant_id=NEW.tenant_id AND warehouse_id=NEW.warehouse_id AND lot_id=NEW.lot_id AND state='active'),0) THEN RAISE EXCEPTION 'Lot stock reserved for another dispatch' USING ERRCODE='23514'; END IF;
 IF qty+NEW.quantity_delta<0 THEN RAISE EXCEPTION 'Insufficient lot stock' USING ERRCODE='23514'; END IF;
 IF mode='serial' THEN
  IF abs(NEW.quantity_delta)<>1 THEN RAISE EXCEPTION 'Serial movement must be exactly one unit' USING ERRCODE='23514'; END IF;
  SELECT coalesce(sum(quantity_delta),0) INTO total_qty FROM mindcrm.stock_movements WHERE tenant_id=NEW.tenant_id AND lot_id=NEW.lot_id;
  IF total_qty+NEW.quantity_delta NOT BETWEEN 0 AND 1 THEN RAISE EXCEPTION 'Serial already exists in stock' USING ERRCODE='23514'; END IF;
 END IF;
 SELECT timezone(timezone,now())::date INTO today FROM mindcrm.tenants WHERE id=NEW.tenant_id;
 IF NEW.kind='shipment' AND expiry<today THEN RAISE EXCEPTION 'Expired lot cannot be dispatched' USING ERRCODE='23514'; END IF;
 IF NEW.kind='transfer_in' AND NOT EXISTS(SELECT 1 FROM mindcrm.stock_movements WHERE tenant_id=NEW.tenant_id AND operation_key=regexp_replace(NEW.operation_key,':transfer_in$',':transfer_out') AND lot_id=NEW.lot_id AND quantity_delta=-NEW.quantity_delta) THEN
  RAISE EXCEPTION 'Transfer must preserve lot' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;

COMMIT;
