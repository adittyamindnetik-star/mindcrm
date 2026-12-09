BEGIN;
ALTER TABLE mindcrm.catalog_items ADD COLUMN tracking_mode text NOT NULL DEFAULT 'none' CHECK(tracking_mode IN ('none','lot','serial'));
ALTER TABLE mindcrm.catalog_items ADD CHECK(tracking_mode='none' OR track_stock);
CREATE TABLE mindcrm.stock_lots(
 tenant_id uuid NOT NULL REFERENCES mindcrm.tenants(id),id uuid NOT NULL DEFAULT gen_random_uuid(),
 catalog_item_id uuid NOT NULL,code text NOT NULL CHECK(length(code) BETWEEN 1 AND 120),
 expiry_date date,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,catalog_item_id,id),UNIQUE(tenant_id,catalog_item_id,code),
 FOREIGN KEY(tenant_id,catalog_item_id) REFERENCES mindcrm.catalog_items(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES mindcrm.members(tenant_id,id)
);
ALTER TABLE mindcrm.stock_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE mindcrm.stock_lots FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON mindcrm.stock_lots USING(tenant_id=mindcrm.current_tenant()) WITH CHECK(tenant_id=mindcrm.current_tenant());
ALTER TABLE mindcrm.stock_movements ADD COLUMN lot_id uuid;
ALTER TABLE mindcrm.stock_movements ADD FOREIGN KEY(tenant_id,catalog_item_id,lot_id) REFERENCES mindcrm.stock_lots(tenant_id,catalog_item_id,id);
CREATE INDEX stock_lot_ledger ON mindcrm.stock_movements(tenant_id,lot_id,warehouse_id) WHERE lot_id IS NOT NULL;
CREATE FUNCTION mindcrm.check_stock_trace() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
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
CREATE TRIGGER stock_trace_before_insert BEFORE INSERT ON mindcrm.stock_movements FOR EACH ROW EXECUTE FUNCTION mindcrm.check_stock_trace();
CREATE FUNCTION mindcrm.lock_tracking_mode() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,mindcrm AS $$
BEGIN
 IF OLD.tracking_mode IS DISTINCT FROM NEW.tracking_mode AND EXISTS(SELECT 1 FROM mindcrm.stock_movements WHERE tenant_id=OLD.tenant_id AND catalog_item_id=OLD.id) THEN
 RAISE EXCEPTION 'Tracking mode cannot change after stock activity' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER catalog_tracking_immutable BEFORE UPDATE OF tracking_mode ON mindcrm.catalog_items FOR EACH ROW EXECUTE FUNCTION mindcrm.lock_tracking_mode();
CREATE VIEW mindcrm.lot_balances WITH(security_invoker=true) AS
 SELECT l.tenant_id,l.id lot_id,l.catalog_item_id,l.code,l.expiry_date,i.sku,i.name,w.id warehouse_id,w.name warehouse,
 sum(m.quantity_delta)::numeric(18,4) on_hand
 FROM mindcrm.stock_lots l JOIN mindcrm.catalog_items i ON(i.tenant_id,i.id)=(l.tenant_id,l.catalog_item_id)
 JOIN mindcrm.stock_movements m ON(m.tenant_id,m.lot_id)=(l.tenant_id,l.id)
 JOIN mindcrm.warehouses w ON(w.tenant_id,w.id)=(m.tenant_id,m.warehouse_id)
 GROUP BY l.tenant_id,l.id,l.catalog_item_id,l.code,l.expiry_date,i.sku,i.name,w.id,w.name;
GRANT SELECT,INSERT ON mindcrm.stock_lots TO mindcrm_runtime;
GRANT SELECT ON mindcrm.lot_balances TO mindcrm_runtime;
REVOKE ALL ON mindcrm.stock_lots,mindcrm.lot_balances FROM PUBLIC;
COMMIT;
