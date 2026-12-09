-- Optional trial data: exactly 100 synthetic business rows; never creates users or memberships.
BEGIN;
DO $seed$
DECLARE
 t uuid := '76ee0b2d-4ea5-4387-8124-dba3acff9971';
 actor uuid; pipeline uuid; stage uuid; party uuid; contact uuid; lead uuid; item uuid; deal uuid; doc uuid;
 i integer; n integer; item_name text; party_name text; contact_name text; doc_kind text; doc_number text; price numeric(18,2); qty numeric(18,4);
BEGIN
 IF NOT EXISTS(SELECT 1 FROM mindcrm.tenants WHERE id=t AND active) THEN RAISE EXCEPTION 'MindCRM trial workspace not found'; END IF;
 SELECT m.id INTO actor FROM mindcrm.members m JOIN mindcrm.roles r ON(r.tenant_id,r.id)=(m.tenant_id,m.role_id) WHERE m.tenant_id=t AND m.active AND r.name='Admin' ORDER BY m.created_at LIMIT 1;
 SELECT id INTO pipeline FROM mindcrm.pipelines WHERE tenant_id=t AND active ORDER BY created_at LIMIT 1;
 SELECT id INTO stage FROM mindcrm.pipeline_stages WHERE tenant_id=t AND pipeline_id=pipeline AND outcome='open' ORDER BY position LIMIT 1;
 IF actor IS NULL OR pipeline IS NULL OR stage IS NULL THEN RAISE EXCEPTION 'Workspace needs an active admin and sales pipeline'; END IF;
 FOR i IN 1..15 LOOP
  party_name := format('MindCRM Demo Client %s',lpad(i::text,2,'0'));
  IF NOT EXISTS(SELECT 1 FROM mindcrm.parties WHERE tenant_id=t AND legal_name=party_name) THEN INSERT INTO mindcrm.parties(tenant_id,legal_name,is_customer,email,phone,owner_id) VALUES(t,party_name,true,format('client%s@example.test',lpad(i::text,2,'0')),'+880170000'||lpad(i::text,4,'0'),actor); END IF;
  SELECT id INTO party FROM mindcrm.parties WHERE tenant_id=t AND legal_name=party_name;
  contact_name := format('Demo Contact %s',lpad(i::text,2,'0'));
  IF NOT EXISTS(SELECT 1 FROM mindcrm.contacts WHERE tenant_id=t AND party_id=party AND full_name=contact_name) THEN INSERT INTO mindcrm.contacts(tenant_id,party_id,full_name,designation) VALUES(t,party,contact_name,'Operations Manager'); END IF;
  IF NOT EXISTS(SELECT 1 FROM mindcrm.leads WHERE tenant_id=t AND title=format('MindCRM Demo Lead %s',lpad(i::text,2,'0'))) THEN INSERT INTO mindcrm.leads(tenant_id,title,party_id,contact_id,owner_id,estimate,currency,status,next_follow_up_at) VALUES(t,format('MindCRM Demo Lead %s',lpad(i::text,2,'0')),party,(SELECT id FROM mindcrm.contacts WHERE tenant_id=t AND party_id=party AND full_name=contact_name),actor,25000+i*3500,'BDT',CASE WHEN i%4=0 THEN 'qualified' WHEN i%3=0 THEN 'assigned' ELSE 'new' END,now()+i*interval '1 day'); END IF;
 END LOOP;
 FOR i IN 1..5 LOOP
  party_name := format('MindCRM Demo Supplier %s',lpad(i::text,2,'0'));
  IF NOT EXISTS(SELECT 1 FROM mindcrm.parties WHERE tenant_id=t AND legal_name=party_name) THEN INSERT INTO mindcrm.parties(tenant_id,legal_name,is_supplier,email,phone,owner_id) VALUES(t,party_name,true,format('supplier%s@example.test',lpad(i::text,2,'0')),'+880180000'||lpad(i::text,4,'0'),actor); END IF;
 END LOOP;
 FOR i IN 1..15 LOOP
  item_name := CASE i WHEN 1 THEN 'All-season tyre 205/55R16' WHEN 2 THEN 'All-season tyre 195/65R15' WHEN 3 THEN 'SUV tyre 225/65R17' WHEN 4 THEN 'Winter tyre 215/60R16' WHEN 5 THEN 'Performance tyre 225/45R17' WHEN 6 THEN 'Commercial tyre 215/75R16C' WHEN 7 THEN 'Touring tyre 205/60R16' WHEN 8 THEN 'SUV tyre 235/60R18' WHEN 9 THEN 'Light truck tyre 245/70R16' WHEN 10 THEN 'Run-flat tyre 225/50R17' ELSE format('Automotive product %s',lpad(i::text,2,'0')) END;
  IF NOT EXISTS(SELECT 1 FROM mindcrm.catalog_items WHERE tenant_id=t AND sku=format('DEMO-TIRE-%s',lpad(i::text,3,'0'))) THEN INSERT INTO mindcrm.catalog_items(tenant_id,sku,name,description,kind,sellable,purchasable,track_stock,unit,sale_price,purchase_price) VALUES(t,format('DEMO-TIRE-%s',lpad(i::text,3,'0')),item_name,'Synthetic trial catalogue item','product',true,true,false,'each',12500+i*8500,9500+i*6000); END IF;
 END LOOP;
 FOR i IN 1..10 LOOP
  SELECT id,party_id,contact_id INTO lead,party,contact FROM mindcrm.leads WHERE tenant_id=t AND title=format('MindCRM Demo Lead %s',lpad(i::text,2,'0'));
  IF NOT EXISTS(SELECT 1 FROM mindcrm.deals WHERE tenant_id=t AND lead_id=lead) THEN INSERT INTO mindcrm.deals(tenant_id,title,lead_id,party_id,contact_id,owner_id,pipeline_id,stage_id,amount,currency,expected_close_date) VALUES(t,format('MindCRM Demo Deal %s',lpad(i::text,2,'0')),lead,party,contact,actor,pipeline,stage,60000+i*14500,'BDT',current_date+(i*7)); END IF;
 END LOOP;
 FOR i IN 1..5 LOOP
  SELECT id INTO lead FROM mindcrm.leads WHERE tenant_id=t AND title=format('MindCRM Demo Lead %s',lpad(i::text,2,'0'));
  IF NOT EXISTS(SELECT 1 FROM mindcrm.tasks WHERE tenant_id=t AND title=format('MindCRM Demo Follow-up %s',lpad(i::text,2,'0'))) THEN INSERT INTO mindcrm.tasks(tenant_id,title,lead_id,assignee_id,due_at) VALUES(t,format('MindCRM Demo Follow-up %s',lpad(i::text,2,'0')),lead,actor,now()+i*interval '1 day'); END IF;
 END LOOP;
 FOR i IN 1..10 LOOP
  n := CASE WHEN i<=5 THEN i ELSE i-5 END;
  doc_kind := CASE WHEN i<=5 THEN 'quotation' ELSE 'invoice' END;
  doc_number := CASE WHEN i<=5 THEN format('DEMO-Q-%s',lpad(n::text,3,'0')) ELSE format('DEMO-INV-%s',lpad(n::text,3,'0')) END;
  SELECT l.id,l.party_id,l.contact_id INTO lead,party,contact FROM mindcrm.leads l WHERE l.tenant_id=t AND l.title=format('MindCRM Demo Lead %s',lpad(i::text,2,'0'));
  SELECT id INTO deal FROM mindcrm.deals WHERE tenant_id=t AND lead_id=lead;
  SELECT id INTO item FROM mindcrm.catalog_items WHERE tenant_id=t AND sku=format('DEMO-TIRE-%s',lpad(n::text,3,'0'));
  price := 12500+n*1750; qty := 1+(n%3);
  IF NOT EXISTS(SELECT 1 FROM mindcrm.documents WHERE tenant_id=t AND number=doc_number) THEN INSERT INTO mindcrm.documents(tenant_id,kind,number,title,party_id,contact_id,deal_id,owner_id,status,currency,issue_date,due_date,billing_snapshot) SELECT t,doc_kind,doc_number,format('MindCRM Demo %s %s',CASE WHEN doc_kind='invoice' THEN 'Invoice' ELSE 'Quotation' END,lpad(n::text,2,'0')),party,contact,deal,actor,CASE WHEN doc_kind='invoice' THEN 'issued' ELSE 'sent' END,'BDT',current_date-n,CASE WHEN doc_kind='invoice' THEN current_date-n+30 ELSE NULL END,jsonb_build_object('legal_name',p.legal_name,'address',format('%s, Dhaka, Bangladesh',p.legal_name),'tax_id',p.tax_id) FROM mindcrm.parties p WHERE p.tenant_id=t AND p.id=party; END IF;
  SELECT id INTO doc FROM mindcrm.documents WHERE tenant_id=t AND number=doc_number;
  IF NOT EXISTS(SELECT 1 FROM mindcrm.document_lines WHERE tenant_id=t AND document_id=doc AND position=0) THEN INSERT INTO mindcrm.document_lines(tenant_id,document_id,catalog_item_id,position,description,unit,quantity,unit_price,tax_rate) SELECT t,doc,item,0,ci.name,'each',qty,price,5 FROM mindcrm.catalog_items ci WHERE ci.tenant_id=t AND ci.id=item; END IF;
  UPDATE mindcrm.documents SET subtotal=round(qty*price,2),tax_total=round(round(qty*price,2)*0.05,2) WHERE tenant_id=t AND id=doc;
 END LOOP;
END $seed$;
COMMIT;
