import {createHash,randomBytes} from 'node:crypto';
import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {z} from 'zod';
import {Context,allow,audit,parse,pool,uuid} from './db';

// Legal layer API. Permissions: legal:read / legal:write for the register,
// legal:fees additionally gates every fee figure (owner/admin-visible money,
// mirroring chamber practice). Admin bypasses via permissionScope in db.ts.
const text=z.string().trim().min(1).max(250), longText=z.string().trim().min(1).max(500);
const note=z.string().max(4000), optId=uuid.nullable().optional();
const money=z.string().regex(/^\d{1,12}(\.\d{1,2})?$/,'Amount with at most 2 decimal places');
const dateStr=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(x=>!Number.isNaN(Date.parse(x+'T00:00:00Z')),'Valid date required');
const timeStr=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const optDate=dateStr.nullable().optional();

export function normalizeName(value:string){
  return value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu,' ').replace(/\s+/g,' ').trim();
}
async function canFees(c:Context){try{await allow(c,'legal:fees');return true;}catch{return false;}}
function stripFees<T extends Record<string,unknown>>(row:T,fees:boolean):T{
  if(fees)return row;const copy={...row};delete copy.fee_agreed;delete copy.fee_received;delete copy.fee_due;return copy;
}
async function guardFeeInput(c:Context,data:Record<string,unknown>){
  if(('fee_agreed' in data||'fee_received' in data)&&!(await canFees(c)))
    throw new BadRequestException('Fee fields require legal:fees permission');
}
async function tenantToday(c:Context){
  const r=await c.db.query("SELECT (now() AT TIME ZONE timezone)::date::text today,((now() AT TIME ZONE timezone)::date+1)::text tomorrow FROM mindcrm.tenants WHERE id=$1",[c.tenant]);
  return {today:r.rows[0].today as string,tomorrow:r.rows[0].tomorrow as string};
}
function paging(query:Record<string,unknown>){
  return {limit:parse(z.coerce.number().int().min(1).max(100),query.limit??50),
          offset:parse(z.coerce.number().int().min(0).max(100000),query.offset??0)};
}

// ---------------------------------------------------------------- clients
// Clients are parties (is_customer) + legal_client_profiles; see LEGAL.md.
const clientCreate=z.object({
  party_id:uuid.optional(), // convert an existing organization into a legal client
  legal_name:text.optional(),email:z.string().email().max(254).nullable().optional(),
  phone:text.nullable().optional(),address:note.nullable().optional(),
  client_type:z.enum(['individual','company','other']).optional(),
  referred_by:text.nullable().optional(),
  contact_pref:z.enum(['whatsapp','phone','email']).optional(),
  notes:note.nullable().optional(),active:z.boolean().optional()
}).strict();
const clientSelect=`SELECT p.id,p.legal_name,p.email,p.phone,p.active,p.owner_id,p.created_at,
  pr.client_type,pr.referred_by,pr.contact_pref,pr.address,pr.notes,pr.version,
  (SELECT count(*)::int FROM mindcrm.legal_cases lc WHERE lc.tenant_id=p.tenant_id AND lc.party_id=p.id) cases,
  (SELECT count(*)::int FROM mindcrm.legal_matters lm WHERE lm.tenant_id=p.tenant_id AND lm.party_id=p.id) matters,
  COALESCE((SELECT sum(greatest(lc.fee_agreed-lc.fee_received,0)) FROM mindcrm.legal_cases lc
    WHERE lc.tenant_id=p.tenant_id AND lc.party_id=p.id),0) fee_due
  FROM mindcrm.parties p JOIN mindcrm.legal_client_profiles pr
    ON pr.tenant_id=p.tenant_id AND pr.party_id=p.id`;
export async function listClients(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');const {limit,offset}=paging(query);const fees=await canFees(c);
  const params:unknown[]=[c.tenant];const where:string[]=[];
  if(query.q){params.push('%'+String(query.q).toLowerCase()+'%');
    where.push(`(lower(p.legal_name) LIKE $${params.length} OR lower(coalesce(p.phone,'')) LIKE $${params.length} OR lower(coalesce(p.email,'')) LIKE $${params.length})`);}
  if(query.client_type){params.push(parse(z.enum(['individual','company','other']),query.client_type));where.push('pr.client_type=$'+params.length);}
  if(query.active!==undefined){params.push(parse(z.coerce.boolean(),query.active));where.push('p.active=$'+params.length);}
  params.push(limit,offset);
  const r=await c.db.query(clientSelect+' WHERE p.tenant_id=$1'+(where.length?' AND '+where.join(' AND '):'')+
    ` ORDER BY p.legal_name LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  return r.rows.map((x:any)=>stripFees(x,fees));
}
export async function createClient(c:Context,body:unknown){
  await allow(c,'legal:write');const v=parse(clientCreate,body);
  let partyId:string;
  if(v.party_id){partyId=v.party_id;
    const p=(await c.db.query('SELECT id,legal_name FROM mindcrm.parties WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,partyId])).rows[0];
    if(!p)throw new NotFoundException('Party not found');
    if((await c.db.query('SELECT 1 FROM mindcrm.legal_client_profiles WHERE tenant_id=$1 AND party_id=$2',[c.tenant,partyId])).rowCount)
      throw new ConflictException('Party is already a legal client');
    await c.db.query('UPDATE mindcrm.parties SET is_customer=true WHERE tenant_id=$1 AND id=$2',[c.tenant,partyId]);
  }else{
    if(!v.legal_name)throw new BadRequestException('legal_name required (or party_id to convert an existing organization)');
    partyId=(await c.db.query(
      'INSERT INTO mindcrm.parties(tenant_id,legal_name,email,phone,is_customer,owner_id) VALUES($1,$2,$3,$4,true,$5) RETURNING id',
      [c.tenant,v.legal_name,v.email??null,v.phone??null,c.actor])).rows[0].id;
  }
  await c.db.query(`INSERT INTO mindcrm.legal_client_profiles
    (tenant_id,party_id,client_type,referred_by,contact_pref,address,notes)
    VALUES($1,$2,coalesce($3,'individual'),$4,coalesce($5,'phone'),$6,$7)`,
    [c.tenant,partyId,v.client_type??null,v.referred_by??null,v.contact_pref??null,v.address??null,v.notes??null]);
  const row=(await c.db.query(clientSelect+' WHERE p.tenant_id=$1 AND p.id=$2',[c.tenant,partyId])).rows[0];
  await audit(c,'legal.client.create','legal_client',partyId,{legal_name:row.legal_name,converted:!!v.party_id});
  const warnings=await conflictMatches(c,row.legal_name);
  return {...stripFees(row,await canFees(c)),conflict_warnings:warnings.filter(w=>w.kind==='opposite_party')};
}
export async function updateClient(c:Context,id:string,body:unknown){
  await allow(c,'legal:write');
  const {changes,version}=envelope(body,clientCreate.omit({party_id:true}));
  const old=(await c.db.query(clientSelect+' WHERE p.tenant_id=$1 AND p.id=$2',[c.tenant,id])).rows[0];
  if(!old)throw new NotFoundException('Legal client not found');
  if(version!==undefined&&old.version!==version)throw new ConflictException('Record has changed; reload');
  const partyFields=['legal_name','email','phone','active'].filter(k=>k in changes);
  if(partyFields.length)await c.db.query('UPDATE mindcrm.parties SET '+
    partyFields.map((k,i)=>k+'=$'+(i+3)).join(',')+' WHERE tenant_id=$1 AND id=$2',
    [c.tenant,id,...partyFields.map(k=>changes[k])]);
  const profileFields=['client_type','referred_by','contact_pref','address','notes'].filter(k=>k in changes);
  await c.db.query('UPDATE mindcrm.legal_client_profiles SET '+
    [...profileFields.map((k,i)=>k+'=$'+(i+3)),'version=version+1','updated_at=now()'].join(',')+
    ' WHERE tenant_id=$1 AND party_id=$2',[c.tenant,id,...profileFields.map(k=>changes[k])]);
  const row=(await c.db.query(clientSelect+' WHERE p.tenant_id=$1 AND p.id=$2',[c.tenant,id])).rows[0];
  await audit(c,'legal.client.update','legal_client',id,{changes:Object.keys(changes)});
  return stripFees(row,await canFees(c));
}
export async function deactivateClient(c:Context,id:string){
  await allow(c,'legal:write');
  const r=await c.db.query('UPDATE mindcrm.parties SET active=false WHERE tenant_id=$1 AND id=$2 AND EXISTS (SELECT 1 FROM mindcrm.legal_client_profiles pr WHERE pr.tenant_id=$1 AND pr.party_id=$2) RETURNING id,legal_name,active',[c.tenant,id]);
  if(!r.rows[0])throw new NotFoundException('Legal client not found');
  await audit(c,'legal.client.deactivate','legal_client',id,{});
  return r.rows[0];
}

// ------------------------------------------------------- generic entities
const matterCreate=z.object({title:text,party_id:optId,opposite_party:longText.nullable().optional(),
  nature:text.nullable().optional(),status:z.enum(['new','in_progress','waiting','filed','closed']).optional(),
  responsible_id:optId,opened_on:dateStr.optional(),notes:note.nullable().optional()}).strict();
const caseCreate=z.object({matter_id:optId,party_id:optId,
  court_system:z.enum(['appellate','high_court','judge_court','tribunal']),
  case_type:text.transform(x=>x.toLowerCase()),case_no:text,case_year:z.number().int().min(1900).max(2100),
  party_a:longText,party_b:longText.nullable().optional(),
  appear_for:z.enum(['party_a','party_b','other']).optional(),
  district:text.nullable().optional(),court_name:text.nullable().optional(),section_law:text.nullable().optional(),
  filing_date:optDate,next_date:optDate,next_purpose:text.nullable().optional(),
  opposite_advocate:text.nullable().optional(),instructing_advocate:text.nullable().optional(),
  status:z.enum(['running','disposed']).optional(),disposed_on:optDate,dispose_reason:note.nullable().optional(),
  fee_agreed:money.optional(),fee_received:money.optional(),
  currency:z.string().regex(/^[A-Z]{3}$/).optional(),
  tell_client:z.boolean().optional(),is_own_case:z.boolean().optional(),
  responsible_id:optId,notes:note.nullable().optional()}).strict();
const diaryCreate=z.object({case_id:optId,matter_id:optId,entry_date:dateStr,entry_time:timeStr.nullable().optional(),
  source:z.enum(['manual','listed']).optional(),purpose:text.nullable().optional(),
  court_name:text.nullable().optional(),notes:note.nullable().optional(),completed:z.boolean().optional()}).strict();
const orderCreate=z.object({case_id:uuid,matter_id:optId,order_type:text,granted_on:optDate,
  expires_on:dateStr,runs_till_next_date:z.boolean().optional(),
  status:z.enum(['active','closed']).optional(),notes:note.nullable().optional()}).strict();
const paperCreate=z.object({file_no:text,title:text.nullable().optional(),case_id:optId,party_id:optId,
  place:text.nullable().optional(),status:z.enum(['in_place','out','missing']).optional(),
  notes:note.nullable().optional()}).strict();
const documentCreate=z.object({title:text,
  doc_type:z.enum(['petition','affidavit','order','judgment','vakalatnama','deed','agreement','notice','other']).optional(),
  case_id:optId,matter_id:optId,party_id:optId,
  link_url:z.string().url().max(2000).nullable().optional(),paper_location:text.nullable().optional(),
  attachment_id:optId,is_private:z.boolean().optional(),doc_date:optDate,notes:note.nullable().optional()}).strict();

type Spec={table:string;schema:z.ZodObject<any>;select:string;search:string[];
  filters:Record<string,{column:string;schema:z.ZodTypeAny}>;order:string};
const caseRef=`lc.case_type||' '||lc.case_no||'/'||lc.case_year`;
const specs:Record<string,Spec>={
  matters:{table:'legal_matters',schema:matterCreate,order:'x.created_at DESC,x.id',
    select:`SELECT x.*,p.legal_name client_name,
      (SELECT lc.id FROM mindcrm.legal_cases lc WHERE lc.tenant_id=x.tenant_id AND lc.matter_id=x.id) case_id
      FROM mindcrm.legal_matters x LEFT JOIN mindcrm.parties p ON p.tenant_id=x.tenant_id AND p.id=x.party_id`,
    search:['x.title','x.opposite_party','p.legal_name'],
    filters:{status:{column:'x.status',schema:z.enum(['new','in_progress','waiting','filed','closed'])},
             party_id:{column:'x.party_id',schema:uuid},responsible_id:{column:'x.responsible_id',schema:uuid}}},
  cases:{table:'legal_cases',schema:caseCreate,order:'x.next_date NULLS LAST,x.created_at DESC,x.id',
    select:`SELECT x.*,p.legal_name client_name,greatest(x.fee_agreed-x.fee_received,0) fee_due
      FROM mindcrm.legal_cases x LEFT JOIN mindcrm.parties p ON p.tenant_id=x.tenant_id AND p.id=x.party_id`,
    search:['x.case_no','x.party_a','x.party_b','p.legal_name','x.opposite_advocate'],
    filters:{status:{column:'x.status',schema:z.enum(['running','disposed'])},
             court_system:{column:'x.court_system',schema:z.enum(['appellate','high_court','judge_court','tribunal'])},
             party_id:{column:'x.party_id',schema:uuid},responsible_id:{column:'x.responsible_id',schema:uuid}}},
  diary:{table:'legal_diary_entries',schema:diaryCreate,order:'x.entry_date,x.entry_time NULLS LAST,x.id',
    select:`SELECT x.*,${caseRef} case_ref,lc.court_system,lc.party_a,lc.party_b,p.legal_name client_name
      FROM mindcrm.legal_diary_entries x
      LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=x.tenant_id AND lc.id=x.case_id
      LEFT JOIN mindcrm.parties p ON p.tenant_id=x.tenant_id AND p.id=lc.party_id`,
    search:['x.purpose','lc.case_no','lc.party_a','lc.party_b'],
    filters:{case_id:{column:'x.case_id',schema:uuid},matter_id:{column:'x.matter_id',schema:uuid},
             source:{column:'x.source',schema:z.enum(['manual','listed'])},
             from:{column:'x.entry_date>=',schema:dateStr},to:{column:'x.entry_date<=',schema:dateStr}}},
  orders:{table:'legal_orders',schema:orderCreate,order:'x.expires_on,x.id',
    select:`SELECT x.*,${caseRef} case_ref,lc.court_system,(x.expires_on-current_date) days_left,
      CASE WHEN x.status<>'active' THEN 'closed' WHEN x.expires_on<current_date THEN 'overdue'
           WHEN x.expires_on=current_date THEN 'today' WHEN x.expires_on<=current_date+3 THEN 'within_3_days'
           ELSE 'ok' END alert_level
      FROM mindcrm.legal_orders x JOIN mindcrm.legal_cases lc ON lc.tenant_id=x.tenant_id AND lc.id=x.case_id`,
    search:['x.order_type','lc.case_no','lc.party_a','lc.party_b'],
    filters:{case_id:{column:'x.case_id',schema:uuid},status:{column:'x.status',schema:z.enum(['active','closed'])}}},
  'paper-files':{table:'legal_paper_files',schema:paperCreate,order:'x.place NULLS LAST,x.file_no',
    select:`SELECT x.*,${caseRef} case_ref,lc.next_date,p.legal_name client_name
      FROM mindcrm.legal_paper_files x
      LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=x.tenant_id AND lc.id=x.case_id
      LEFT JOIN mindcrm.parties p ON p.tenant_id=x.tenant_id AND p.id=x.party_id`,
    search:['x.file_no','x.title','x.place','lc.case_no','p.legal_name'],
    filters:{status:{column:'x.status',schema:z.enum(['in_place','out','missing'])},
             case_id:{column:'x.case_id',schema:uuid},party_id:{column:'x.party_id',schema:uuid},
             place:{column:'x.place',schema:text}}},
  documents:{table:'legal_documents',schema:documentCreate,order:'x.created_at DESC,x.id',
    select:`SELECT x.*,${caseRef} case_ref,p.legal_name client_name
      FROM mindcrm.legal_documents x
      LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=x.tenant_id AND lc.id=x.case_id
      LEFT JOIN mindcrm.parties p ON p.tenant_id=x.tenant_id AND p.id=x.party_id`,
    search:['x.title','lc.case_no','p.legal_name'],
    filters:{doc_type:{column:'x.doc_type',schema:z.enum(['petition','affidavit','order','judgment','vakalatnama','deed','agreement','notice','other'])},
             case_id:{column:'x.case_id',schema:uuid},matter_id:{column:'x.matter_id',schema:uuid},
             party_id:{column:'x.party_id',schema:uuid}}}
};
function spec(key:string){const s=Object.hasOwn(specs,key)?specs[key]:undefined;
  if(!s)throw new NotFoundException('Unknown legal resource');return s;}
// Accept the house envelope {version,changes} and, for tonight's frontend
// speed, a flat partial body with optional version.
function envelope(body:unknown,schema:z.ZodObject<any>){
  const raw=(body&&typeof body==='object')?body as Record<string,unknown>:{};
  if('changes' in raw){
    const v=parse(z.object({version:z.number().int().positive().optional(),
      changes:z.record(z.unknown())}).strict(),body);
    return {version:v.version,changes:parse(schema.partial().strict(),v.changes) as Record<string,unknown>};
  }
  const {version,...rest}=raw;
  return {version:version===undefined?undefined:parse(z.number().int().positive(),version),
          changes:parse(schema.partial().strict(),rest) as Record<string,unknown>};
}
export async function listEntity(c:Context,key:string,query:Record<string,unknown>){
  const s=spec(key);await allow(c,'legal:read');const {limit,offset}=paging(query);
  const params:unknown[]=[c.tenant];const where=['x.tenant_id=$1'];
  if(query.q){params.push(String(query.q).toLowerCase());
    where.push('('+s.search.map(col=>`position($${params.length} in lower(coalesce(${col},'')))>0`).join(' OR ')+')');}
  for(const [param,f] of Object.entries(s.filters)){
    if(query[param]===undefined)continue;
    params.push(parse(f.schema,query[param]));
    where.push(f.column.endsWith('>=')||f.column.endsWith('<=')
      ? f.column+'$'+params.length : f.column+'=$'+params.length);
  }
  if(key==='documents'&&c.role!=='Admin'){params.push(c.actor);
    where.push(`(NOT x.is_private OR x.owner_id=$${params.length})`);}
  params.push(limit,offset);
  const r=await c.db.query(s.select+' WHERE '+where.join(' AND ')+
    ` ORDER BY ${s.order} LIMIT $${params.length-1} OFFSET $${params.length}`,params);
  if(key==='cases'){const fees=await canFees(c);return r.rows.map((x:any)=>stripFees(x,fees));}
  return r.rows;
}
export async function createEntity(c:Context,key:string,body:unknown){
  const s=spec(key);await allow(c,'legal:write');
  const data:Record<string,unknown>={...parse(s.schema,body)};
  if(key==='cases')await guardFeeInput(c,data);
  if(key==='documents')data.owner_id=c.actor;
  const entries=Object.entries(data).filter(([,v])=>v!==undefined);
  const cols=['tenant_id',...entries.map(([k])=>k)];
  const row=(await c.db.query('INSERT INTO mindcrm.'+s.table+'('+cols.join(',')+') VALUES('+
    cols.map((_,i)=>'$'+(i+1)).join(',')+') RETURNING *',
    [c.tenant,...entries.map(([,v])=>v)])).rows[0];
  await audit(c,'legal.'+key+'.create',s.table,row.id,{});
  if(key==='diary'&&row.case_id){
    // A new diary date moves the case's next date forward (never backward).
    const moved=await c.db.query(`UPDATE mindcrm.legal_cases
      SET next_date=$3,next_purpose=coalesce($4,next_purpose),version=version+1,updated_at=now()
      WHERE tenant_id=$1 AND id=$2 AND status='running' AND (next_date IS NULL OR next_date<=$3)`,
      [c.tenant,row.case_id,row.entry_date,row.purpose]);
    if(moved.rowCount)await audit(c,'legal.cases.next_date','legal_cases',row.case_id,{next_date:row.entry_date,via:'diary'});
  }
  let result:Record<string,unknown>=row;
  if(key==='cases')result=stripFees(row,await canFees(c));
  if(key==='matters'&&row.opposite_party)
    result={...row,conflict_warnings:await conflictMatches(c,row.opposite_party)};
  if(key==='cases'&&row.party_b)
    result={...result,conflict_warnings:(await conflictMatches(c,row.party_b)).filter(w=>w.kind==='client')};
  return result;
}
export async function updateEntity(c:Context,key:string,id:string,body:unknown){
  const s=spec(key);await allow(c,'legal:write');
  const {changes,version}=envelope(body,s.schema);
  if(key==='cases')await guardFeeInput(c,changes);
  const old=(await c.db.query('SELECT * FROM mindcrm.'+s.table+' WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id])).rows[0];
  if(!old)throw new NotFoundException();
  if(key==='documents'&&old.is_private&&old.owner_id!==c.actor&&c.role!=='Admin')throw new NotFoundException();
  if(version!==undefined&&old.version!==version)throw new ConflictException('Record has changed; reload');
  const entries=Object.entries(changes).filter(([,v])=>v!==undefined);
  if(!entries.length)return key==='cases'?stripFees(old,await canFees(c)):old;
  const row=(await c.db.query('UPDATE mindcrm.'+s.table+' SET '+
    entries.map(([k],i)=>k+'=$'+(i+3)).join(',')+',version=version+1,updated_at=now()'+
    ' WHERE tenant_id=$1 AND id=$2 RETURNING *',
    [c.tenant,id,...entries.map(([,v])=>v)])).rows[0];
  await audit(c,'legal.'+key+'.update',s.table,id,{changes:Object.keys(changes)});
  return key==='cases'?stripFees(row,await canFees(c)):row;
}

// ------------------------------------------------------------ workflows
export async function fileMatter(c:Context,id:string,body:unknown){
  await allow(c,'legal:write');
  const matter=(await c.db.query('SELECT * FROM mindcrm.legal_matters WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[c.tenant,id])).rows[0];
  if(!matter)throw new NotFoundException('Matter not found');
  if(matter.status==='filed'||matter.status==='closed')throw new ConflictException('Matter is already '+matter.status);
  const data:Record<string,unknown>={...parse(caseCreate.omit({matter_id:true}),body)};
  await guardFeeInput(c,data);
  data.matter_id=id;if(data.party_id===undefined)data.party_id=matter.party_id;
  if(data.party_b===undefined&&matter.opposite_party)data.party_b=matter.opposite_party;
  const entries=Object.entries(data).filter(([,v])=>v!==undefined);
  const cols=['tenant_id',...entries.map(([k])=>k)];
  const filed=(await c.db.query('INSERT INTO mindcrm.legal_cases('+cols.join(',')+') VALUES('+
    cols.map((_,i)=>'$'+(i+1)).join(',')+') RETURNING *',
    [c.tenant,...entries.map(([,v])=>v)])).rows[0];
  const updated=(await c.db.query(`UPDATE mindcrm.legal_matters
    SET status='filed',version=version+1,updated_at=now() WHERE tenant_id=$1 AND id=$2 RETURNING *`,
    [c.tenant,id])).rows[0];
  await audit(c,'legal.matters.file','legal_matters',id,{case_id:filed.id});
  await audit(c,'legal.cases.create','legal_cases',filed.id,{via_matter:id});
  return {matter:updated,case:stripFees(filed,await canFees(c))};
}
export async function disposeCase(c:Context,id:string,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({disposed_on:dateStr.optional(),reason:note.optional()}).strict(),body??{});
  const {today}=await tenantToday(c);
  const row=(await c.db.query(`UPDATE mindcrm.legal_cases
    SET status='disposed',disposed_on=$3,dispose_reason=coalesce($4,dispose_reason),
        version=version+1,updated_at=now()
    WHERE tenant_id=$1 AND id=$2 AND status='running' RETURNING *`,
    [c.tenant,id,v.disposed_on??today,v.reason??null])).rows[0];
  if(!row){
    const exists=await c.db.query('SELECT status FROM mindcrm.legal_cases WHERE tenant_id=$1 AND id=$2',[c.tenant,id]);
    if(!exists.rowCount)throw new NotFoundException('Case not found');
    throw new ConflictException('Case is already disposed');
  }
  await audit(c,'legal.cases.dispose','legal_cases',id,{disposed_on:row.disposed_on});
  return stripFees(row,await canFees(c));
}

// ------------------------------------------------------- conflict check
type ConflictMatch={kind:string;id:string;name:string;context:string;risk:'high'|'medium'|'low';exact:boolean};
async function conflictMatches(c:Context,query:string):Promise<ConflictMatch[]>{
  const norm=normalizeName(query);if(norm.length<2)return [];
  const tokens=norm.split(' ').filter(t=>t.length>=3);
  // Match when either name contains the other, or every query token appears.
  const match=(col:string)=>`(${col}<>'' AND (position($2 in ${col})>0 OR position(${col} in $2)>0
    OR ($3::text[]<>'{}' AND (SELECT bool_and(position(tok in ${col})>0) FROM unnest($3::text[]) tok))))`;
  const partyNorm=`btrim(regexp_replace(regexp_replace(lower(p.legal_name),'[^[:alnum:] ]+',' ','g'),' +',' ','g'))`;
  const r=await c.db.query(`
    SELECT kind,id,name,context,norm FROM (
      SELECT CASE WHEN pr.party_id IS NOT NULL THEN 'client' ELSE 'party' END kind,
             p.id,p.legal_name name,
             CASE WHEN pr.party_id IS NOT NULL THEN 'existing legal client'
                  WHEN p.is_supplier THEN 'existing supplier' ELSE 'existing organization' END context,
             ${partyNorm} norm
        FROM mindcrm.parties p
        LEFT JOIN mindcrm.legal_client_profiles pr ON pr.tenant_id=p.tenant_id AND pr.party_id=p.id
       WHERE p.tenant_id=$1 AND p.active AND ${match(partyNorm)}
      UNION ALL
      SELECT 'opposite_party',m.id,m.opposite_party,
             'opposite party in matter: '||m.title||' ('||m.status||')',m.opposite_party_norm
        FROM mindcrm.legal_matters m
       WHERE m.tenant_id=$1 AND m.opposite_party IS NOT NULL AND ${match('m.opposite_party_norm')}
      UNION ALL
      SELECT 'case_party',lc.id,lc.party_a,
             'party in case '||lc.case_type||' '||lc.case_no||'/'||lc.case_year||' ('||lc.status||')',lc.party_a_norm
        FROM mindcrm.legal_cases lc WHERE lc.tenant_id=$1 AND ${match('lc.party_a_norm')}
      UNION ALL
      SELECT 'case_party',lc.id,lc.party_b,
             'party in case '||lc.case_type||' '||lc.case_no||'/'||lc.case_year||' ('||lc.status||')',lc.party_b_norm
        FROM mindcrm.legal_cases lc WHERE lc.tenant_id=$1 AND lc.party_b IS NOT NULL AND ${match('lc.party_b_norm')}
      UNION ALL
      SELECT 'opposite_advocate',lc.id,lc.opposite_advocate,
             'opposite advocate in case '||lc.case_type||' '||lc.case_no||'/'||lc.case_year,
             btrim(regexp_replace(regexp_replace(lower(lc.opposite_advocate),'[^[:alnum:] ]+',' ','g'),' +',' ','g'))
        FROM mindcrm.legal_cases lc WHERE lc.tenant_id=$1 AND lc.opposite_advocate IS NOT NULL
         AND ${match(`btrim(regexp_replace(regexp_replace(lower(lc.opposite_advocate),'[^[:alnum:] ]+',' ','g'),' +',' ','g'))`)}
    ) hits ORDER BY (norm=$2) DESC,kind,name LIMIT 50`,[c.tenant,norm,tokens]);
  return r.rows.map((x:any)=>{
    const exact=x.norm===norm;
    const containment=x.norm.includes(norm)||norm.includes(x.norm);
    const sensitive=x.kind==='opposite_party'||x.kind==='client';
    const risk:ConflictMatch['risk']=exact&&sensitive?'high'
      :(exact||(containment&&sensitive))?'medium':'low';
    return {kind:x.kind,id:x.id,name:x.name,context:x.context,risk,exact};
  });
}
export async function conflicts(c:Context,query:unknown){
  await allow(c,'legal:read');
  const q=parse(z.string().trim().min(2).max(200),query);
  const matches=await conflictMatches(c,q);
  const highest=matches.some(m=>m.risk==='high')?'high'
    :matches.some(m=>m.risk==='medium')?'medium':matches.length?'low':'none';
  return {query:q,normalized:normalizeName(q),highest_risk:highest,matches};
}

// ------------------------------------------------------------ dashboards
const caseSummary=`lc.id,lc.court_system,lc.case_type,lc.case_no,lc.case_year,lc.party_a,lc.party_b,
  lc.court_name,lc.next_date,lc.next_purpose,lc.status,p.legal_name client_name`;
export async function needsDate(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');const {limit,offset}=paging(query);
  const {today}=await tenantToday(c);
  const r=await c.db.query(`SELECT ${caseSummary},(lc.next_date IS NOT NULL AND lc.next_date<$2::date) overdue
    FROM mindcrm.legal_cases lc LEFT JOIN mindcrm.parties p ON p.tenant_id=lc.tenant_id AND p.id=lc.party_id
    WHERE lc.tenant_id=$1 AND lc.status='running' AND (lc.next_date IS NULL OR lc.next_date<$2::date)
    ORDER BY lc.next_date NULLS FIRST,lc.created_at LIMIT $3 OFFSET $4`,[c.tenant,today,limit,offset]);
  return {today,cases:r.rows};
}
export async function today(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');
  const {today:tenantDate}=await tenantToday(c);
  const date=query.date===undefined?tenantDate:parse(dateStr,query.date);
  const diary=(await c.db.query(`SELECT x.*,${caseRef} case_ref,lc.court_system,lc.party_a,lc.party_b,
      p.legal_name client_name
    FROM mindcrm.legal_diary_entries x
    LEFT JOIN mindcrm.legal_cases lc ON lc.tenant_id=x.tenant_id AND lc.id=x.case_id
    LEFT JOIN mindcrm.parties p ON p.tenant_id=x.tenant_id AND p.id=lc.party_id
    WHERE x.tenant_id=$1 AND x.entry_date=$2::date ORDER BY x.source,x.entry_time NULLS LAST,x.id`,
    [c.tenant,date])).rows;
  const casesNext=(await c.db.query(`SELECT ${caseSummary}
    FROM mindcrm.legal_cases lc LEFT JOIN mindcrm.parties p ON p.tenant_id=lc.tenant_id AND p.id=lc.party_id
    WHERE lc.tenant_id=$1 AND lc.status='running' AND lc.next_date=$2::date
    ORDER BY lc.court_system,lc.case_no LIMIT 100`,[c.tenant,date])).rows;
  const expiring=(await c.db.query(`SELECT x.*,${caseRef} case_ref,(x.expires_on-$2::date) days_left
    FROM mindcrm.legal_orders x JOIN mindcrm.legal_cases lc ON lc.tenant_id=x.tenant_id AND lc.id=x.case_id
    WHERE x.tenant_id=$1 AND x.status='active' AND x.expires_on<=$2::date+3
    ORDER BY x.expires_on LIMIT 50`,[c.tenant,date])).rows;
  const needs=(await c.db.query(`SELECT count(*)::int n FROM mindcrm.legal_cases
    WHERE tenant_id=$1 AND status='running' AND (next_date IS NULL OR next_date<$2::date)`,
    [c.tenant,date])).rows[0].n;
  const tasks=(await c.db.query(`SELECT t.id,t.title,t.due_at,t.assignee_id,p.legal_name client_name
    FROM mindcrm.tasks t LEFT JOIN mindcrm.parties p ON p.tenant_id=t.tenant_id AND p.id=t.party_id
    JOIN mindcrm.tenants tn ON tn.id=t.tenant_id
    WHERE t.tenant_id=$1 AND t.completed_at IS NULL
      AND (t.due_at AT TIME ZONE tn.timezone)::date<=$2::date
    ORDER BY t.due_at LIMIT 50`,[c.tenant,date])).rows;
  const counts=(await c.db.query(`SELECT
    (SELECT count(*)::int FROM mindcrm.legal_cases WHERE tenant_id=$1 AND status='running') running_cases,
    (SELECT count(*)::int FROM mindcrm.legal_matters WHERE tenant_id=$1 AND status IN ('new','waiting')) matters_attention,
    (SELECT count(*)::int FROM mindcrm.legal_client_profiles WHERE tenant_id=$1) clients`,[c.tenant])).rows[0];
  return {date,counts,needs_date_count:needs,
    diary_listed:diary.filter((x:any)=>x.source==='listed'),
    diary_manual:diary.filter((x:any)=>x.source==='manual'),
    cases_next_date:casesNext,expiring_orders:expiring,tasks_due:tasks};
}
export async function fees(c:Context){
  await allow(c,'legal:fees');
  const totals=(await c.db.query(`SELECT currency,sum(fee_agreed) agreed,sum(fee_received) received,
      sum(greatest(fee_agreed-fee_received,0)) due,count(*)::int cases
    FROM mindcrm.legal_cases WHERE tenant_id=$1 GROUP BY currency ORDER BY currency`,[c.tenant])).rows;
  const byClient=(await c.db.query(`SELECT p.id party_id,p.legal_name client_name,lc.currency,
      sum(lc.fee_agreed) agreed,sum(lc.fee_received) received,
      sum(greatest(lc.fee_agreed-lc.fee_received,0)) due,count(*)::int cases
    FROM mindcrm.legal_cases lc JOIN mindcrm.parties p ON p.tenant_id=lc.tenant_id AND p.id=lc.party_id
    WHERE lc.tenant_id=$1 GROUP BY p.id,p.legal_name,lc.currency
    HAVING sum(lc.fee_agreed)>0 ORDER BY due DESC LIMIT 100`,[c.tenant])).rows;
  // Aging is measured from case creation; there is no fee-due-date field yet.
  const aging=(await c.db.query(`SELECT currency,
      coalesce(sum(greatest(fee_agreed-fee_received,0)) FILTER (WHERE created_at>now()-interval '30 days'),0) current_0_30,
      coalesce(sum(greatest(fee_agreed-fee_received,0)) FILTER (WHERE created_at<=now()-interval '30 days' AND created_at>now()-interval '60 days'),0) days_31_60,
      coalesce(sum(greatest(fee_agreed-fee_received,0)) FILTER (WHERE created_at<=now()-interval '60 days' AND created_at>now()-interval '90 days'),0) days_61_90,
      coalesce(sum(greatest(fee_agreed-fee_received,0)) FILTER (WHERE created_at<=now()-interval '90 days'),0) over_90
    FROM mindcrm.legal_cases WHERE tenant_id=$1 AND fee_agreed>fee_received
    GROUP BY currency ORDER BY currency`,[c.tenant])).rows;
  return {totals,by_client:byClient,aging};
}
export async function pullList(c:Context,query:Record<string,unknown>){
  await allow(c,'legal:read');
  const {tomorrow}=await tenantToday(c);
  const date=query.date===undefined?tomorrow:parse(dateStr,query.date);
  const files=(await c.db.query(`SELECT pf.*,${caseRef} case_ref,lc.court_system,lc.court_name,
      lc.next_date,lc.next_purpose,p.legal_name client_name
    FROM mindcrm.legal_paper_files pf
    JOIN mindcrm.legal_cases lc ON lc.tenant_id=pf.tenant_id AND lc.id=pf.case_id
    LEFT JOIN mindcrm.parties p ON p.tenant_id=pf.tenant_id AND p.id=lc.party_id
    WHERE pf.tenant_id=$1 AND pf.status<>'missing'
      AND (lc.next_date=$2::date OR EXISTS (SELECT 1 FROM mindcrm.legal_diary_entries d
            WHERE d.tenant_id=pf.tenant_id AND d.case_id=pf.case_id AND d.entry_date=$2::date))
    ORDER BY pf.place NULLS LAST,pf.file_no`,[c.tenant,date])).rows;
  const groups=new Map<string,unknown[]>();
  for(const f of files){const place=f.place??'No place recorded';
    if(!groups.has(place))groups.set(place,[]);groups.get(place)!.push(f);}
  return {date,total:files.length,files,
    groups:[...groups.entries()].map(([place,groupFiles])=>({place,files:groupFiles}))};
}

// ---------------------------------------------------------- portal links
export async function createPortalLink(c:Context,partyId:string,body:unknown){
  await allow(c,'legal:write');
  const v=parse(z.object({label:text.optional(),
    expires_at:z.string().datetime({offset:true}).nullable().optional()}).strict(),body??{});
  const client=await c.db.query('SELECT 1 FROM mindcrm.legal_client_profiles WHERE tenant_id=$1 AND party_id=$2',[c.tenant,partyId]);
  if(!client.rowCount)throw new NotFoundException('Legal client not found');
  const token=randomBytes(32).toString('base64url');
  const tokenHash=createHash('sha256').update(token).digest('hex');
  const row=(await c.db.query(`INSERT INTO mindcrm.legal_client_portal_links
    (tenant_id,party_id,label,token_hash,expires_at,created_by) VALUES($1,$2,$3,$4,$5,$6)
    RETURNING id,party_id,label,expires_at,created_at`,
    [c.tenant,partyId,v.label??null,tokenHash,v.expires_at??null,c.actor])).rows[0];
  await audit(c,'legal.portal_link.create','legal_client_portal_links',row.id,{party_id:partyId,label:v.label??null});
  return {...row,token}; // raw token returned once; only its hash is stored
}
export async function listPortalLinks(c:Context,partyId:string){
  await allow(c,'legal:read');
  return (await c.db.query(`SELECT id,party_id,label,expires_at,revoked_at,last_used_at,created_at
    FROM mindcrm.legal_client_portal_links WHERE tenant_id=$1 AND party_id=$2
    ORDER BY created_at DESC LIMIT 50`,[c.tenant,partyId])).rows;
}
export async function revokePortalLink(c:Context,id:string){
  await allow(c,'legal:write');
  const row=(await c.db.query(`UPDATE mindcrm.legal_client_portal_links SET revoked_at=now()
    WHERE tenant_id=$1 AND id=$2 AND revoked_at IS NULL RETURNING id,party_id,revoked_at`,
    [c.tenant,id])).rows[0];
  if(!row){
    const exists=await c.db.query('SELECT 1 FROM mindcrm.legal_client_portal_links WHERE tenant_id=$1 AND id=$2',[c.tenant,id]);
    if(!exists.rowCount)throw new NotFoundException('Portal link not found');
    throw new ConflictException('Portal link is already revoked');
  }
  await audit(c,'legal.portal_link.revoke','legal_client_portal_links',id,{party_id:row.party_id});
  return row;
}
// Unauthenticated client-page read, resolved by token hash inside the
// SECURITY DEFINER function from migration 032. No tenant context exists here.
export async function portalView(token:string){
  const value=parse(z.string().regex(/^[A-Za-z0-9_-]{40,64}$/),token);
  const tokenHash=createHash('sha256').update(value).digest('hex');
  const r=await pool.query('SELECT mindcrm.legal_portal_view($1) view',[tokenHash]);
  if(!r.rows[0]?.view)throw new NotFoundException('Link is invalid, expired, or revoked');
  return r.rows[0].view;
}
