import {z} from 'zod';
import {BadRequestException,NotFoundException,ConflictException,ForbiddenException} from '@nestjs/common';
import {Context,allow,audit,parse,uuid,permissionScope,ownerPredicate,assertOwner,Scope} from './db';
const text=z.string().trim().min(1).max(250), note=z.string().max(4000), optId=uuid.nullable().optional();
export const decimal=z.string().regex(/^\d{1,12}(\.\d{1,4})?$/);
const money=decimal.refine(x=>/^\d+(\.\d{1,2})?$/.test(x),'Maximum 2 decimal places');
const active=z.boolean().optional();
type Spec={table:string;where?:string;create?:z.ZodObject<any>;fixed?:Record<string,unknown>;write?:string};
const catalog={sku:text,name:text,description:note.optional(),unit:text.optional(),sale_price:money.optional(),purchase_price:money.optional(),track_stock:z.boolean().optional(),tracking_mode:z.enum(['none','lot','serial']).optional(),reorder_level:decimal.optional(),active};
const party={legal_name:text,email:z.string().email().max(254).optional(),phone:text.optional(),website:z.string().url().max(500).optional(),tax_id:text.optional(),active};
const contact={party_id:uuid,full_name:text,designation:text.optional(),active};
const docs=(kind:string):Spec=>({table:'documents',where:"kind='"+kind+"'"});
export const resources:Record<string,Spec>={
 employees:{table:'members'},products:{table:'catalog_items',where:"kind='product' AND sellable",create:z.object(catalog).strict(),fixed:{kind:'product',sellable:true,purchasable:true}},
 services:{table:'catalog_items',where:"kind='service' AND sellable",create:z.object({...catalog,track_stock:z.literal(false).optional(),tracking_mode:z.literal('none').optional()}).strict(),fixed:{kind:'service',sellable:true,track_stock:false}},
 sbu:{table:'business_units',create:z.object({name:text,description:note.optional()}).strict()},
 organizations:{table:'parties',where:'is_customer',create:z.object(party).strict(),fixed:{is_customer:true}},
 contacts:{table:'contacts',where:"EXISTS (SELECT 1 FROM mindcrm.parties p WHERE p.tenant_id=contacts.tenant_id AND p.id=contacts.party_id AND p.is_customer)",create:z.object(contact).strict()},
 sources:{table:'lead_sources',create:z.object({name:text,description:note.optional()}).strict()},
 leads:{table:'leads',create:z.object({title:text,party_id:optId,contact_id:optId,source_id:optId,owner_id:optId,estimate:money.optional(),next_follow_up_at:z.string().datetime({offset:true}).nullable().optional()}).strict()},
 deals:{table:'deals',where:"closed_at IS NULL"},
 won:{table:'deals',where:"EXISTS (SELECT 1 FROM mindcrm.pipeline_stages s WHERE s.tenant_id=deals.tenant_id AND s.id=deals.stage_id AND s.outcome='won')"},
 lost:{table:'deals',where:"EXISTS (SELECT 1 FROM mindcrm.pipeline_stages s WHERE s.tenant_id=deals.tenant_id AND s.id=deals.stage_id AND s.outcome='lost')"},
 quotations:docs('quotation'),invoices:docs('invoice'),creditNotes:docs('credit_note'),receipts:{table:'payments'},refunds:{table:'customer_refunds'},challans:docs('challan'),
 purchaseProducts:{table:'catalog_items',where:'purchasable',create:z.object(catalog).strict(),fixed:{kind:'product',sellable:true,purchasable:true}},
 suppliers:{table:'parties',where:'is_supplier',create:z.object(party).strict(),fixed:{is_supplier:true}},
 supplierContacts:{table:'contacts',where:"EXISTS (SELECT 1 FROM mindcrm.parties p WHERE p.tenant_id=contacts.tenant_id AND p.id=contacts.party_id AND p.is_supplier)",create:z.object(contact).strict()},
 purchaseOrders:docs('purchase_order'),goodsReceipts:docs('goods_receipt'),supplierBills:{table:'supplier_bills'},supplierPayments:{table:'supplier_payments'},supplierBalances:{table:'supplier_balances'},internalRequisitions:docs('internal_requisition'),externalRequisitions:docs('external_requisition'),
 pipelines:{table:'pipelines'},stages:{table:'pipeline_stages'},recurring:{table:'recurring_contracts'},reservations:{table:'stock_reservations'},warehouses:{table:'warehouses',create:z.object({code:text,name:text,branch_id:optId}).strict()},departments:{table:'departments',create:z.object({name:text}).strict()},branches:{table:'branches',create:z.object({name:text,address:note.optional()}).strict()},channels:{table:'contact_channels',create:z.object({contact_id:uuid,kind:z.enum(['email','phone','mobile']),label:text.optional(),value:text,is_primary:z.boolean().optional()}).strict()},balances:{table:'invoice_balances'},stock:{table:'stock_on_hand'},valuation:{table:'inventory_valuation'},stockMovements:{table:'stock_movements'},lots:{table:'stock_lots'},lotBalances:{table:'lot_balances'},stockReturns:{table:'stock_returns'},approvals:{table:'approval_requests'},targets:{table:'sales_targets'},tasks:{table:'tasks',create:z.object({title:text,lead_id:optId,deal_id:optId,party_id:optId,assignee_id:uuid,due_at:z.string().datetime({offset:true})}).strict()}
};
function spec(key:string){const s=Object.hasOwn(resources,key)?resources[key]:undefined;if(!s)throw new NotFoundException('Unknown resource');return s;}

const scopeFields:Record<string,string>={organizations:'owner_id',suppliers:'owner_id',leads:'owner_id',deals:'owner_id',won:'owner_id',lost:'owner_id',tasks:'assignee_id',quotations:'owner_id',invoices:'owner_id',creditNotes:'owner_id',purchaseOrders:'owner_id',challans:'owner_id',internalRequisitions:'owner_id',externalRequisitions:'owner_id'};
export const scopedReadKeys=Object.keys(scopeFields);
export const scopedWriteKeys=['organizations','suppliers','leads','tasks','deals'];
async function scopeFor(c:Context,key:string,action:'read'|'write'){const scope=await permissionScope(c,key+':'+action);if(scope!=='all'&&!(action==='read'?scopedReadKeys:scopedWriteKeys).includes(key))throw new ForbiddenException('Scope not supported for this resource');return scope;}
function predicate(c:Context,key:string,scope:Scope,params:unknown[]){if(scope==='all')return 'TRUE';params.push(c.actor);return ownerPredicate(scope,scopeFields[key],params.length);}
async function scopedLinks(c:Context,key:string,scope:Scope,data:Record<string,unknown>){
 if(scope==='all')return;
 const links:{key:string;table:string;owner:string}[]=key==='leads'?[{key:'party_id',table:'parties',owner:'owner_id'}]:key==='tasks'?[{key:'party_id',table:'parties',owner:'owner_id'},{key:'lead_id',table:'leads',owner:'owner_id'},{key:'deal_id',table:'deals',owner:'owner_id'}]:[];
 for(const link of links){if(!data[link.key])continue;const row=(await c.db.query('SELECT '+link.owner+' owner FROM mindcrm.'+link.table+' WHERE tenant_id=$1 AND id=$2',[c.tenant,data[link.key]])).rows[0];if(!row)throw new ForbiddenException('Linked record unavailable');await assertOwner(c,scope,row.owner);}
}
export async function list(c:Context,key:string,limit:unknown,offset:unknown){
 const s=spec(key);const scope=await scopeFor(c,key,'read');
 const l=parse(z.coerce.number().int().min(1).max(100),limit??50),o=parse(z.coerce.number().int().min(0).max(100000),offset??0);
 const order=s.table==='lot_balances'?'warehouse_id,lot_id':['stock_on_hand','inventory_valuation'].includes(s.table)?'warehouse_id,catalog_item_id':['invoice_balances','supplier_balances'].includes(s.table)?'id':'created_at DESC,id';
 const params:unknown[]=[c.tenant,l,o];const where=predicate(c,key,scope,params);
 const r=await c.db.query('SELECT * FROM mindcrm.'+s.table+' WHERE tenant_id=$1'+(s.where?' AND ('+s.where+')':'')+' AND ('+where+') ORDER BY '+order+' LIMIT $2 OFFSET $3',params);
 return r.rows;
}
export async function create(c:Context,key:string,body:unknown){
 const s=spec(key);const scope=await scopeFor(c,key,'write');if(!s.create)throw new BadRequestException('Use a business command for this resource');
 const data:Record<string,unknown>={...parse(s.create,body),...s.fixed};
 if(key==='organizations'||key==='suppliers')data.owner_id=c.actor;
 if(key==='leads'){if(scope!=='all'&&!data.owner_id)data.owner_id=c.actor;data.status=data.owner_id?'assigned':'new';}
 const assignee=key==='leads'?data.owner_id:key==='tasks'?data.assignee_id:null;if(assignee&&!(await c.db.query('SELECT 1 FROM mindcrm.members WHERE tenant_id=$1 AND id=$2 AND active',[c.tenant,assignee])).rowCount)throw new BadRequestException('Active assignee required');
 if(scope!=='all')await assertOwner(c,scope,data[scopeFields[key]] as string|undefined);
 await scopedLinks(c,key,scope,data);
 if(key==='contacts'||key==='supplierContacts'){const flag=key==='contacts'?'is_customer':'is_supplier';const r=await c.db.query('SELECT 1 FROM mindcrm.parties WHERE tenant_id=$1 AND id=$2 AND '+flag+' AND active',[c.tenant,data.party_id]);if(!r.rowCount)throw new BadRequestException('Choose an active matching party');}
 const entries=Object.entries(data).filter(([,v])=>v!==undefined);const cols=['tenant_id',...entries.map(([k])=>k)];
 const r=await c.db.query('INSERT INTO mindcrm.'+s.table+'('+cols.join(',')+') VALUES('+cols.map((_,i)=>'$'+(i+1)).join(',')+') RETURNING *',[c.tenant,...entries.map(([,v])=>v)]);
 await audit(c,key+'.create',s.table,r.rows[0].id,r.rows[0]);return r.rows[0];
}

const editable=new Set(['organizations','suppliers','contacts','supplierContacts','products','services','purchaseProducts','sbu','sources','leads','tasks','warehouses','departments','branches']);
export async function update(c:Context,key:string,id:string,body:unknown){
 const s=spec(key);const scope=await scopeFor(c,key,'write');
 if(!editable.has(key)||!s.create)throw new BadRequestException('This resource requires a dedicated command');
 const envelope=parse(z.object({version:z.number().int().positive(),changes:z.record(z.unknown())}).strict(),body);
 const changes:Record<string,unknown>=parse(s.create.partial().strict(),envelope.changes);
 const r=await c.db.query('SELECT * FROM mindcrm.'+s.table+' WHERE tenant_id=$1 AND id=$2'+(s.where?' AND ('+s.where+')':'')+' FOR UPDATE',[c.tenant,id]);
 const old=r.rows[0];if(!old)throw new NotFoundException();if(scope!=='all'){const field=scopeFields[key];await assertOwner(c,scope,old[field]);if(field in changes)await assertOwner(c,scope,changes[field] as string|null);}
 if(old.version!==envelope.version)throw new ConflictException('Record has changed; reload');
 await scopedLinks(c,key,scope,{...old,...changes});
 if(key==='leads'&&old.status==='converted')throw new ConflictException('Converted lead is locked');
 if('tracking_mode' in changes&&changes.tracking_mode!==old.tracking_mode)throw new ConflictException('Tracking mode is set at product creation');
 if('track_stock' in changes&&changes.track_stock!==old.track_stock)throw new ConflictException('Stock tracking cannot change through generic edit');
 if('sku' in changes&&changes.sku!==old.sku)throw new ConflictException('SKU is immutable');
 if('party_id' in changes&&['contacts','supplierContacts'].includes(key)&&changes.party_id!==old.party_id)throw new ConflictException('Contact party is immutable');
 if(key==='tasks'&&changes.assignee_id&&!(await c.db.query('SELECT 1 FROM mindcrm.members WHERE tenant_id=$1 AND id=$2 AND active',[c.tenant,changes.assignee_id])).rowCount)throw new BadRequestException('Active assignee required');
 if(key==='leads'&&changes.owner_id){const a=await c.db.query('SELECT 1 FROM mindcrm.members WHERE tenant_id=$1 AND id=$2 AND active',[c.tenant,changes.owner_id]);if(!a.rowCount)throw new BadRequestException('Active owner required');}
 if(key==='leads'&&'owner_id' in changes){changes.status=changes.owner_id?'assigned':'new';}
 const entries=Object.entries(changes).filter(([,v])=>v!==undefined);
 if(!entries.length)return old;
 const updated=(await c.db.query('UPDATE mindcrm.'+s.table+' SET '+entries.map(([k],i)=>k+'=$'+(i+3)).join(',')+',version=version+1 WHERE tenant_id=$1 AND id=$2 RETURNING *',[c.tenant,id,...entries.map(([,v])=>v)])).rows[0];
 await audit(c,key+'.update',s.table,id,{before:old,after:updated});return updated;
}

const searchFields:Record<string,string>={organizations:'legal_name',suppliers:'legal_name',contacts:'full_name',supplierContacts:'full_name',products:'name',purchaseProducts:'name',services:'name',leads:'title',deals:'title',won:'title',lost:'title',quotations:'title',invoices:'title',creditNotes:'title',purchaseOrders:'title',challans:'title',internalRequisitions:'title',externalRequisitions:'title'};
export async function globalSearch(c:Context,input:unknown){
 const q=parse(z.string().trim().min(2).max(100),input);const hits:unknown[]=[];
 for(const [key,field] of Object.entries(searchFields)){
  let scope:Scope;try{scope=await scopeFor(c,key,'read')}catch(e){if(e instanceof ForbiddenException)continue;throw e;}
  const s=spec(key);const extra=s.table==='documents'?' OR position(lower($2) in lower(number))>0':'';
  const params:unknown[]=[c.tenant,q];const where=predicate(c,key,scope,params);const r=await c.db.query('SELECT id,'+field+' AS label'+(s.table==='documents'?',number':'')+' FROM mindcrm.'+s.table+' WHERE tenant_id=$1'+(s.where?' AND ('+s.where+')':'')+' AND ('+where+') AND (position(lower($2) in lower('+field+'))>0'+extra+') ORDER BY created_at DESC LIMIT 5',params);
  hits.push(...r.rows.map(x=>({...x,resource:key})));
 }
 return hits.slice(0,50);
}
export async function one(c:Context,key:string,id:string){const s=spec(key);const scope=await scopeFor(c,key,'read');if(['stock_on_hand','inventory_valuation','lot_balances','invoice_balances','supplier_balances'].includes(s.table))throw new BadRequestException('Use list for derived records');const params:unknown[]=[c.tenant,id];const where=predicate(c,key,scope,params);const r=await c.db.query('SELECT * FROM mindcrm.'+s.table+' WHERE tenant_id=$1 AND id=$2'+(s.where?' AND ('+s.where+')':'')+' AND ('+where+')',params);if(!r.rowCount)throw new NotFoundException();return r.rows[0];}
const importable=new Set(['organizations','suppliers','products','purchaseProducts','services','sources','sbu','contacts','supplierContacts','leads','warehouses','departments','branches']);
export async function importRecords(c:Context,key:string,body:unknown){
 const s=spec(key);await allow(c,key+':write');if(!importable.has(key)||!s.create)throw new BadRequestException('Import is not supported for this module');
 const v=parse(z.object({dry_run:z.boolean(),rows:z.array(z.record(z.unknown())).min(1).max(100)}).strict(),body);
 await c.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[c.tenant+':import:'+s.table]);
 const field=['organizations','suppliers'].includes(key)?'legal_name':s.table==='catalog_items'?'sku':s.table==='contacts'?'full_name':key==='leads'?'title':key==='warehouses'?'code':'name';
 const normalized=(x:string)=>x.trim().toLowerCase();
 const errors:{row:number;message:string}[]=[];let valid=0;
 // Validate actual inserts and all foreign keys/constraints in a rollback-only
 // savepoint. The entire batch is committed only if all rows succeed.
 await c.db.query('SAVEPOINT import_batch');
 for(const [i,raw] of v.rows.entries()){
  const check=s.create.safeParse(raw);if(!check.success){errors.push({row:i+2,message:check.error.issues.map(x=>x.path.join('.')+': '+x.message).join('; ')});continue;}
  const data=check.data;
  await c.db.query('SAVEPOINT import_row');
  try{
   const label=normalized(String(data[field]));const params:unknown[]=[c.tenant,label];
   let extra='';
   if(s.table==='contacts'||key==='leads'){params.push(data.party_id??null);extra=' AND party_id IS NOT DISTINCT FROM $3::uuid';}
   if((await c.db.query('SELECT 1 FROM mindcrm.'+s.table+' WHERE tenant_id=$1 AND lower(btrim('+field+'))=$2'+extra+' LIMIT 1',params)).rowCount)throw new ConflictException('Duplicate '+field);
   await create(c,key,data);valid++;await c.db.query('RELEASE SAVEPOINT import_row');
  }catch(e:any){await c.db.query('ROLLBACK TO SAVEPOINT import_row');await c.db.query('RELEASE SAVEPOINT import_row');
   if(e instanceof BadRequestException||e instanceof ConflictException||e instanceof ForbiddenException)errors.push({row:i+2,message:e.message});
   else if(['23503','23505','23514','23502','22P02','22003'].includes(e?.code))errors.push({row:i+2,message:'Invalid reference, duplicate or database constraint violation'});
   else throw e;
  }
 }
 if(v.dry_run||errors.length){await c.db.query('ROLLBACK TO SAVEPOINT import_batch');await c.db.query('RELEASE SAVEPOINT import_batch');return {dry_run:v.dry_run,valid,errors,imported:0};}
 await c.db.query('RELEASE SAVEPOINT import_batch');return {dry_run:false,valid,errors:[],imported:valid};
}
