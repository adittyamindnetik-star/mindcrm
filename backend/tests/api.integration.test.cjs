const test=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
const {randomUUID}=require('node:crypto');
const {createServer}=require('node:http');
const {spawn}=require('node:child_process');
const {setTimeout:sleep}=require('node:timers/promises');
test('authenticated API: sales, finance, procurement, inventory and tenant isolation',{skip:!process.env.MINDCRM_API_TEST,timeout:120000},async()=>{
 const admin=new Pool({connectionString:process.env.TEST_ADMIN_DATABASE_URL});
 const identities={a:randomUUID(),b:randomUUID(),viewer:randomUUID()};
 // Deliberate test double for Supabase Auth. Never use this server in production.
 const mock=createServer((req,res)=>{res.setHeader('Access-Control-Allow-Origin','http://127.0.0.1:3017');res.setHeader('Access-Control-Allow-Headers','apikey,content-type,authorization');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');if(req.method==='OPTIONS'){res.writeHead(204).end();return;}if(req.url.startsWith('/auth/v1/token?')){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({access_token:'a'}));return;}const key=(req.headers.authorization||'').replace('Bearer ','');if(req.url!=='/auth/v1/user'||!Object.hasOwn(identities,key)){res.writeHead(401).end();return;}res.setHeader('Content-Type','application/json');res.end(JSON.stringify({id:identities[key]}));});
 await new Promise(r=>mock.listen(0,'127.0.0.1',r));
 const authURL='http://127.0.0.1:'+mock.address().port;
 let child,logs='';
 try{
  const q=async(s,p=[])=> (await admin.query(s,p)).rows;
  const tenant=(await q("INSERT INTO mindcrm.tenants(slug,legal_name) VALUES($1,'API test') RETURNING id",['api-'+randomUUID()]))[0].id;
  const other=(await q("INSERT INTO mindcrm.tenants(slug,legal_name) VALUES($1,'Other tenant') RETURNING id",['other-'+randomUUID()]))[0].id;
  const role=(await q("INSERT INTO mindcrm.roles(tenant_id,name) VALUES($1,'Admin') RETURNING id",[tenant]))[0].id;
  const viewerRole=(await q("INSERT INTO mindcrm.roles(tenant_id,name) VALUES($1,'Viewer') RETURNING id",[tenant]))[0].id;
  const members={};for(const [key,subject] of Object.entries(identities)){const i=(await q('INSERT INTO mindcrm.identities(issuer,subject) VALUES($1,$2) RETURNING id',[authURL+'/auth/v1',subject]))[0].id;members[key]=(await q('INSERT INTO mindcrm.members(tenant_id,identity_id,role_id,display_name) VALUES($1,$2,$3,$4) RETURNING id',[tenant,i,key==='viewer'?viewerRole:role,key]))[0].id;}
  await q("INSERT INTO mindcrm.role_permissions(tenant_id,role_id,permission,scope) VALUES($1,$2,'organizations:read','all')",[tenant,viewerRole]);
  const pipe=(await q("INSERT INTO mindcrm.pipelines(tenant_id,name) VALUES($1,'Sales') RETURNING id",[tenant]))[0].id;
  const stage=(await q("INSERT INTO mindcrm.pipeline_stages(tenant_id,pipeline_id,name,position,probability) VALUES($1,$2,'Qualified',1,25) RETURNING id",[tenant,pipe]))[0].id;
  for(const k of ['quotation','purchase_order','internal_requisition','external_requisition']){const rule=(await q('INSERT INTO mindcrm.approval_rules(tenant_id,document_kind,name) VALUES($1,$2,$2) RETURNING id',[tenant,k]))[0].id;await q('INSERT INTO mindcrm.approval_rule_steps(tenant_id,rule_id,position,role_id) VALUES($1,$2,1,$3)',[tenant,rule,role]);}
  const port=3017;child=spawn(process.execPath,['dist/main.js'],{env:{...process.env,DATABASE_URL:process.env.TEST_RUNTIME_DATABASE_URL,SUPABASE_URL:authURL,SUPABASE_ANON_KEY:'test-only',PORT:String(port)},stdio:['ignore','pipe','pipe']});child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
  const base='http://127.0.0.1:'+port+'/v1/';
  let ready=false;for(let i=0;i<60;i++){if(child.exitCode!==null)break;try{if((await fetch(base+'health')).ok){ready=true;break;}}catch{}await sleep(300);}assert.ok(ready,logs);
  async function request(path,{body,method,actor='a',workspace=tenant,expect=200,key}={}){
   const r=await fetch(base+path,{method:method||(body===undefined?'GET':'POST'),headers:{Authorization:'Bearer '+actor,'X-Workspace':workspace,...(body===undefined?{}:{'Content-Type':'application/json'}),...(key?{'Idempotency-Key':key}:{})},body:body===undefined?undefined:JSON.stringify(body)});
   const data=await r.json();if(expect===200)assert.ok(r.ok,path+' '+r.status+' '+JSON.stringify(data));else assert.equal(r.status,expect,path+' '+JSON.stringify(data));return data;
  }
  const post=(path,body,extra={})=>request(path,{body,...extra});
  await request('me',{actor:'invalid',expect:401});await request('me',{workspace:other,expect:403});await request('records/deals',{actor:'viewer',expect:403});
  const customer=await post('records/organizations',{legal_name:'Test customer'});assert.equal((await request('records/organizations',{actor:'viewer'})).length,1);
  await post('records/organizations',{legal_name:'Not allowed'},{actor:'viewer',expect:403});
  const edited=await request('records/organizations/'+customer.id,{method:'PATCH',body:{version:customer.version,changes:{phone:'000000'}}});assert.equal(edited.version,2);
  await request('records/organizations/'+customer.id,{method:'PATCH',body:{version:customer.version,changes:{phone:'1'}},expect:409});
  const assignMember=(await request('records/employees')).find(x=>x.id===members.b);
  await post('admin/members/'+members.b,{version:assignMember.version,assignment_enabled:true});
  const unowned=await post('records/leads',{title:'Unowned lead',party_id:customer.id});
  const assignment=await post('leads/auto-assign',{limit:10});assert.ok(assignment.assigned.some(x=>x.lead_id===unowned.id&&x.owner_id===members.b));
  const lead=await post('records/leads',{title:'Test lead',party_id:customer.id,owner_id:members.a,estimate:'1000'});
  const qualified=await post('leads/'+lead.id+'/qualify',{owner_id:members.a,version:lead.version});
  const deal=await post('leads/'+lead.id+'/convert',{pipeline_id:pipe,stage_id:stage});assert.equal((await post('leads/'+lead.id+'/convert',{pipeline_id:pipe,stage_id:stage})).id,deal.id);
  async function approveDocument(d){const a=await post('documents/'+d.id+'/submit',{version:d.version});await post('approvals/'+a.id+'/decide',{decision:'approve'},{expect:403});await post('approvals/'+a.id+'/decide',{decision:'approve'},{actor:'b'});return request('documents/'+d.id);}
  async function acceptedQuote(d){d=await approveDocument(d);d=await post('documents/'+d.id+'/advance',{version:d.version,action:'send'});return post('documents/'+d.id+'/advance',{version:d.version,action:'accept'});}
  const quote=await acceptedQuote(await post('documents',{kind:'quotation',title:'Test quote',party_id:customer.id,deal_id:deal.id,lines:[{description:'Milestone A',quantity:'1',unit_price:'100',tax_rate:'10'},{description:'Milestone B',quantity:'1',unit_price:'200'}]}));
  assert.equal(Number(quote.total),310);const proposal=await request('quotations/'+quote.id+'/proposal');assert.equal(Number(proposal.total),310);assert.equal(proposal.lines.length,2);await request('quotations/'+quote.id+'/proposal',{actor:'viewer',expect:403});
  const inv=await post('quotations/'+quote.id+'/invoice',{version:quote.version,line_ids:[quote.lines[0].id]});assert.equal(Number(inv.total),110);
  await post('quotations/'+quote.id+'/invoice',{version:quote.version,line_ids:[quote.lines[0].id]},{expect:409});
  const refreshed=await request('documents/'+quote.id);const inv2=await post('quotations/'+quote.id+'/invoice',{version:refreshed.version});assert.equal(Number(inv2.total),200);
  const splitQ=await acceptedQuote(await post('documents',{kind:'quotation',title:'Quantity split',party_id:customer.id,lines:[{description:'Ten units',quantity:'10',unit_price:'12.50',tax_rate:'10'}]}));
  const part=await post('quotations/'+splitQ.id+'/invoice',{version:splitQ.version,quantities:[{line_id:splitQ.lines[0].id,quantity:'3'}]});assert.equal(Number(part.lines[0].quantity),3);
  const splitCurrent=await request('documents/'+splitQ.id);
  await post('quotations/'+splitQ.id+'/invoice',{version:splitCurrent.version,quantities:[{line_id:splitQ.lines[0].id,quantity:'8'}]},{expect:409});
  const rest=await post('quotations/'+splitQ.id+'/invoice',{version:splitCurrent.version});assert.equal(Number(rest.lines[0].quantity),7);assert.equal(Number(part.total)+Number(rest.total),Number(splitQ.total));
  const paymentKey=randomUUID(),payment=await post('payments',{invoice_id:inv.id,amount:'50',method:'bank'},{key:paymentKey});assert.equal((await post('payments',{invoice_id:inv.id,amount:'50',method:'bank'},{key:paymentKey})).id,payment.id);
  await post('payments',{invoice_id:inv.id,amount:'61',method:'bank'},{key:randomUUID(),expect:409});await post('payments/'+payment.id+'/reverse',{reason:'Test correction'});
  const ci=await request('documents/'+inv.id);await post('invoices/'+inv.id+'/credit-note',{version:ci.version,reason:'Credit test line',line_ids:[ci.lines[0].id]});
  const file=Buffer.from('%PDF-1.4\nSynthetic test fixture').toString('base64');
  const attach=await post('documents/'+inv.id+'/attachments',{filename:'fixture.pdf',mime_type:'application/pdf',base64:file});
  assert.equal((await request('documents/'+inv.id+'/attachments/'+attach.id)).base64,file);
  await request('documents/'+inv.id+'/attachments',{actor:'viewer',expect:403});
  await post('documents/'+inv.id+'/attachments',{filename:'wrong.png',mime_type:'image/png',base64:file},{expect:400});
  const balance=(await request('records/balances')).find(x=>x.id===inv.id);assert.equal(Number(balance.outstanding),0);assert.equal(Number(balance.credited),110);
  await post('payments',{invoice_id:inv.id,amount:'1',method:'bank'},{key:randomUUID(),expect:409});
  const supplier=await post('records/suppliers',{legal_name:'Test supplier'});
  const item=await post('records/products',{sku:'TEST-'+randomUUID(),name:'Stock item',track_stock:true,sale_price:'10',purchase_price:'5'});
  const w1=await post('records/warehouses',{code:'A',name:'Main'}),w2=await post('records/warehouses',{code:'B',name:'Secondary'});
  let po=await approveDocument(await post('documents',{kind:'purchase_order',title:'Test PO',party_id:supplier.id,lines:[{description:item.name,catalog_item_id:item.id,quantity:'10',unit_price:'5'},{description:'Another batch',catalog_item_id:item.id,quantity:'5',unit_price:'5'}]}));
  await post('purchase-orders/'+po.id+'/accept',{version:po.version});po=await request('documents/'+po.id);
  await post('purchase-orders/'+po.id+'/receive',{version:po.version,warehouse_id:w1.id,line_ids:[po.lines[0].id]});po=await request('documents/'+po.id);assert.equal(po.status,'partially_fulfilled');await post('purchase-orders/'+po.id+'/receive',{version:po.version,warehouse_id:w1.id});
  const gr=(await request('records/goodsReceipts')).find(x=>x.source_document_id===po.id);
  const bill=await post('supplier-bills',{receipt_id:gr.id,reference:'SUP-BILL-1',amount:gr.total,due_date:new Date().toISOString().slice(0,10)});
  await post('supplier-bills',{receipt_id:gr.id,reference:'SUP-BILL-DUP',amount:gr.total,due_date:new Date().toISOString().slice(0,10)},{expect:409});
  const sp=await post('supplier-bills/'+bill.id+'/pay',{amount:'5',method:'bank',reference:'SUP-PAY-1',version:bill.version});
  const sb=(await request('records/supplierBalances')).find(x=>x.id===bill.id);assert.equal(Number(sb.outstanding),Number(gr.total)-5);
  await post('supplier-payments/'+sp.id+'/reverse',{reason:'Test supplier reversal'});
  await post('stock/transfer',{item_id:item.id,from:w1.id,to:w2.id,quantity:'3',reference:randomUUID()});
  const stockQuote=await acceptedQuote(await post('documents',{kind:'quotation',title:'Stock sale',party_id:customer.id,lines:[{description:item.name,catalog_item_id:item.id,quantity:'4',unit_price:'10'}]}));
  const si=await post('quotations/'+stockQuote.id+'/invoice',{version:stockQuote.version});await post('invoices/'+si.id+'/reserve',{version:si.version,warehouse_id:w1.id,line_ids:[si.lines[0].id]});
  await post('invoices/'+si.id+'/deliver',{version:si.version,warehouse_id:w1.id,line_ids:[si.lines[0].id]});
  assert.equal(Number((await request('records/stock')).find(x=>x.warehouse_id===w1.id&&x.catalog_item_id===item.id).on_hand),8);
  const rawTransfer=async()=>fetch(base+'stock/transfer',{method:'POST',headers:{Authorization:'Bearer a','X-Workspace':tenant,'Content-Type':'application/json'},body:JSON.stringify({item_id:item.id,from:w1.id,to:w2.id,quantity:'6',reference:randomUUID()})});
  const transfers=await Promise.all([rawTransfer(),rawTransfer()]);assert.equal(transfers.filter(x=>x.ok).length,1);assert.equal(transfers.filter(x=>x.status===409).length,1);
  await post('stock/adjust',{warehouse_id:w1.id,item_id:item.id,delta:'-3',reason:'Invalid inventory correction',reference:randomUUID()},{expect:409});
  await post('stock/adjust',{warehouse_id:w1.id,item_id:item.id,delta:'1',unit_cost:'5',reason:'Test stock count correction',reference:randomUUID()});
  assert.equal(Number((await request('records/stock')).find(x=>x.warehouse_id===w1.id&&x.catalog_item_id===item.id).on_hand),3);
  const value=(await request('records/valuation')).find(x=>x.warehouse_id===w1.id&&x.catalog_item_id===item.id);assert.equal(Number(value.inventory_value),15);assert.equal(Number(value.average_unit_cost),5);
  const value2=(await request('records/valuation')).find(x=>x.warehouse_id===w2.id&&x.catalog_item_id===item.id);assert.equal(Number(value2.inventory_value),45);
  const pq=await acceptedQuote(await post('documents',{kind:'quotation',title:'Partial dispatch',party_id:customer.id,lines:[{description:item.name,catalog_item_id:item.id,quantity:'3',unit_price:'10'}]}));
  const pi=await post('quotations/'+pq.id+'/invoice',{version:pq.version});
  await post('invoices/'+pi.id+'/deliver',{version:pi.version,warehouse_id:w1.id,quantities:[{line_id:pi.lines[0].id,quantity:'1'}]});
  const pir=await request('documents/'+pi.id);
  await post('invoices/'+pi.id+'/deliver',{version:pir.version,warehouse_id:w1.id});
  assert.equal(Number((await request('records/stock')).find(x=>x.warehouse_id===w1.id&&x.catalog_item_id===item.id).on_hand),0);
  const serialItem=await post('records/products',{sku:'SER-'+randomUUID(),name:'Serialized product',track_stock:true,tracking_mode:'serial',purchase_price:'25'});
  const lot=await post('lots',{catalog_item_id:serialItem.id,code:'SERIAL-001'});
  await post('stock/adjust',{warehouse_id:w1.id,item_id:serialItem.id,delta:'1',unit_cost:'25',reason:'Missing serial test',reference:randomUUID()},{expect:409});
  await post('stock/adjust',{warehouse_id:w1.id,item_id:serialItem.id,delta:'1',unit_cost:'25',lot_id:lot.id,reason:'Opening serialized stock',reference:randomUUID()});
  await post('stock/adjust',{warehouse_id:w2.id,item_id:serialItem.id,delta:'1',unit_cost:'25',lot_id:lot.id,reason:'Duplicate serial test',reference:randomUUID()},{expect:409});
  await post('stock/transfer',{item_id:serialItem.id,from:w1.id,to:w2.id,quantity:'1',lot_id:lot.id,reference:randomUUID()});
  assert.equal(Number((await request('records/lotBalances')).find(x=>x.lot_id===lot.id&&x.warehouse_id===w2.id).on_hand),1);
  const service=await post('records/services',{sku:'S-'+randomUUID(),name:'Subscription service',sale_price:'50'});
  const sq=await acceptedQuote(await post('documents',{kind:'quotation',title:'Recurring',party_id:customer.id,lines:[{description:service.name,catalog_item_id:service.id,quantity:'1',unit_price:'50'}]}));
  const contract=await post('quotations/'+sq.id+'/recurring',{version:sq.version,start_date:new Date().toISOString().slice(0,10),interval_months:1,payment_days:30});
  await post('recurring/'+contract.id+'/generate',{version:contract.version});await post('recurring/'+contract.id+'/generate',{version:contract.version},{expect:409});
  const recInv=(await request('records/invoices')).find(x=>x.recurring_contract_id===contract.id);
  const multiKey=randomUUID(),multiBody={method:'bank',allocations:[{invoice_id:recInv.id,amount:'10'},{invoice_id:si.id,amount:'10'}]};
  const multi=await post('payments/multi',multiBody,{key:multiKey});assert.equal(Number(multi.amount),20);assert.equal((await post('payments/multi',multiBody,{key:multiKey})).id,multi.id);
  await post('payments/'+multi.id+'/reverse',{reason:'Multi payment correction'});
  const day=new Date().toISOString().slice(0,10);
  await post('targets',{period_start:day,period_end:day,target:'1000'});
  const rep=await request('reports?from='+day+'&to='+day);assert.ok(rep.targets.length===1);assert.ok(rep.metrics.some(x=>x.metric==='invoiced'));
  const auto=await request('automation');assert.equal(auto.automatic_assignment,false);await post('automation/run',{},{expect:409});
  await post('automation/settings',{version:auto.version,automatic_recurring:false,automatic_assignment:true,confirm_automatic_issuance:true});
  const pending=await post('records/leads',{title:'Automation lead',party_id:customer.id});const autoResult=await post('automation/run',{});assert.ok(autoResult.assigned>=1);
  const auditEvents=await request('audit');assert.ok(auditEvents.some(x=>x.action==='automation.run'));await request('audit',{actor:'viewer',expect:403});
  const sub=await request('subscription');assert.equal(sub.state,'unconfigured');const contrib=await request('contribution');assert.ok(contrib.some(x=>x.customer==='Test customer'));await request('contribution',{actor:'viewer',expect:403});
  const analytics=await request('analytics');assert.ok(Array.isArray(analytics.pipeline));
  const search=await request('search?q=Test%20customer',{actor:'viewer'});assert.ok(search.some(x=>x.id===customer.id));assert.ok(search.every(x=>x.resource==='organizations'));
  const preview=await post('records/organizations/import',{dry_run:true,rows:[{legal_name:'Imported customer'},{legal_name:'Test customer'}]});assert.equal(preview.valid,1);assert.equal(preview.errors.length,1);
  const imported=await post('records/organizations/import',{dry_run:false,rows:[{legal_name:'Imported customer'}]});assert.equal(imported.imported,1);
  const ft=await request('features');assert.equal(ft.ai_enabled,false);await post('mind-iq/summary',{kind:'management_summary',confirm_external_processing:true},{expect:503});
  const draft=await post('integrations',{provider:'email',action:'draft',subject:'Test message',message:'Synthetic data only'});
  await post('integrations/'+draft.id+'/review',{decision:'approve'},{expect:403});
  await post('integrations/'+draft.id+'/review',{decision:'approve'},{actor:'b'});
  assert.equal((await request('integrations/'+draft.id+'/export')).payload.subject,'Test message');
  await post('integrations/'+draft.id+'/dispatch',{confirm_external_delivery:true},{expect:503});
  const rawPay=async()=>fetch(base+'payments',{method:'POST',headers:{Authorization:'Bearer a','X-Workspace':tenant,'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({invoice_id:inv2.id,amount:'150',method:'bank'})});
  const concurrent=await Promise.all([rawPay(),rawPay()]);assert.equal(concurrent.filter(x=>x.ok).length,1);assert.equal(concurrent.filter(x=>x.status===409).length,1);
  const b2=(await request('records/balances')).find(x=>x.id===inv2.id);assert.equal(Number(b2.outstanding),50);
  const salesRole=await post('admin/roles',{name:'Own sales',permissions:['organizations:read','organizations:write','leads:read','leads:write','deals:read','deals:write'],scopes:{'organizations:read':'own','organizations:write':'own','leads:read':'own','leads:write':'own','deals:read':'own','deals:write':'own'}});
  const viewerMember=(await request('records/employees')).find(x=>x.id===members.viewer);
  await post('admin/members/'+members.viewer,{version:viewerMember.version,role_id:salesRole.id});
  assert.equal((await request('records/organizations',{actor:'viewer'})).length,0);
  const own=await post('records/organizations',{legal_name:'Own customer'},{actor:'viewer'});
  assert.equal((await request('records/organizations',{actor:'viewer'})).length,1);
  await request('records/organizations/'+customer.id,{actor:'viewer',expect:404});
  await post('records/leads',{title:'Forbidden link',party_id:customer.id},{actor:'viewer',expect:403});
  const ownLead=await post('records/leads',{title:'Own lead',party_id:own.id,estimate:'100'},{actor:'viewer'});
  assert.equal(ownLead.owner_id,members.viewer);
  await post('leads/'+ownLead.id+'/qualify',{version:ownLead.version,owner_id:members.a},{actor:'viewer',expect:403});
  await post('leads/'+ownLead.id+'/qualify',{version:ownLead.version,owner_id:members.viewer},{actor:'viewer'});
  await post('leads/'+ownLead.id+'/convert',{pipeline_id:pipe,stage_id:stage},{actor:'viewer'});
  assert.equal((await request('records/deals',{actor:'viewer'})).length,1);
  const roleEdit=(await request('admin')).roles.find(x=>x.id===salesRole.id);
  await post('admin/roles/'+salesRole.id,{version:roleEdit.version,permissions:['organizations:read'],scopes:{'organizations:read':'own'}});
  await request('records/deals',{actor:'viewer',expect:403});
  await post('admin/roles/'+salesRole.id,{version:roleEdit.version,permissions:[]},{expect:409});
  if(process.env.MINDCRM_BROWSER_TEST){
   const {chromium}=require('playwright');const browser=await chromium.launch({headless:true});try{
   const page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:3017/');await page.locator('[name=email]').fill('test@example.com');await page.locator('[name=password]').fill('test-only');await page.locator('[name=workspace]').fill(tenant);await page.locator('#signin button').click();
   await page.getByRole('heading',{name:'Business overview.'}).waitFor({timeout:15000});
   await page.locator('[data-page=organizations]').click();await page.getByRole('heading',{name:'Organizations',exact:true}).waitFor();
   await page.getByRole('button',{name:'Columns',exact:true}).click();await page.locator('#savecolumns').click();await page.locator('[data-sort=legal_name]').click();await page.locator('#create').click();await page.locator('[name=legal_name]').fill('Browser test customer');await page.locator('#form .primary').click();await page.getByText('Browser test customer',{exact:true}).first().waitFor();
   await page.keyboard.press('Control+k');await page.locator('#command').fill('Browser test customer');await page.getByRole('button',{name:'Organizations · Browser test customer'}).click();await page.locator('#dialog-title').waitFor();await page.locator('#close').click();
   await page.setViewportSize({width:390,height:844});await page.locator('#nav').click();await page.locator('[data-page=analytics]').click();await page.getByRole('heading',{name:'Business intelligence',exact:true}).waitFor();assert.equal(await page.locator('body').evaluate(e=>e.scrollWidth<=window.innerWidth+2),true);
   assert.deepEqual(errors,[]);await page.locator('#signout').click();await page.locator('#signin').waitFor();
   }finally{await browser.close();}
  }


 }finally{if(child){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),sleep(1500)]);}await admin.end();await new Promise(r=>mock.close(r));}
});
