/* Preview only. No network requests or storage access. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MindCrmLegalImportMapper=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const collections=['clients','matters','cases','orders','files','docs','diary'];
  const paths={clients:'clients',matters:'matters',cases:'cases',orders:'orders',files:'paper-files',docs:'documents',diary:'diary'};
  const norm=v=>String(v??'').normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
  const str=v=>typeof v==='string'?v.trim():'';
  const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
  const choice=(v,values)=>Object.hasOwn(values,norm(v))?values[norm(v)]:undefined;
  const statuses={running:'running',disposed:'disposed'};
  const systems={appellate:'appellate',high_court:'high_court',judge_court:'judge_court',tribunal:'tribunal'};
  const matterStatus={'new':'new','in progress':'in_progress','waiting':'waiting','filed':'filed','closed':'closed'};
  const docTypes=Object.fromEntries(['petition','affidavit','order','judgment','vakalatnama','deed','agreement','notice','other'].map(x=>[x,x]));
  function planBackupImport(input,{includeFees=false,existingIds={}}={}){
    const obj=typeof input==='string'?JSON.parse(input):input;
    if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new TypeError('Expected a workspace backup object');
    if(obj.kind&&obj.kind!=='workspace-backup')throw new TypeError('Unsupported backup kind');
    const db=obj.db||obj.mindlegal||obj;
    if(!db||typeof db!=='object'||Array.isArray(db)||!Array.isArray(db.clients)||!Array.isArray(db.cases))throw new TypeError('Clients and cases arrays are required');
    const items=[],errors=[],unsupported=[],seen=new Map(),keys=new Set();
    for(const name of collections){
      if(db[name]===undefined)continue;
      if(!Array.isArray(db[name])){errors.push({collection:name,reason:'Expected an array'});continue;}
      for(const row of db[name]){
        const id=typeof row?.id==='string'?row.id.trim():'';
        if(!id)continue;
        const key=name+':'+id;
        if(keys.has(key))errors.push({collection:name,localId:id,reason:'Duplicate local ID'});
        keys.add(key);
      }
    }
    const duplicateIds=new Set(errors.filter(e=>e.localId).map(e=>e.collection+':'+e.localId));
    for(const name of collections){
      if(!Array.isArray(db[name]))continue;
      db[name].forEach((r,index)=>{
        if(!r||typeof r!=='object'||Array.isArray(r)){errors.push({collection:name,index,reason:'Expected an object'});return;}
        const id=str(r.id),key=name+':'+id,issues=[],refs={},payload={};
        if(!id)issues.push('Missing local ID');
        if(duplicateIds.has(key))issues.push('Duplicate local ID');
        const put=(field,value)=>{if(value!==undefined&&value!==null&&value!=='')payload[field]=value;};
        const required=(field,value)=>{if(!str(value))issues.push('Missing '+field);else if(str(value).length>250)issues.push('Too long '+field);else put(field,str(value));};
        const putDate=(field,value,required=false)=>{if(!value){if(required)issues.push('Missing '+field);return;}if(!date(value))issues.push('Invalid '+field);else put(field,value);};
        const ref=(field,collection,value,required=false)=>{
          if(!value){if(required)issues.push('Missing '+field);return;}
          const k=collection+':'+String(value);
          if(existingIds[k]){if(!uuid.test(existingIds[k]))issues.push('Invalid server ID for '+field);else put(field,existingIds[k]);}
          else if(keys.has(k)&&!duplicateIds.has(k))refs[field]=k;
          else issues.push('Unresolved '+field);
        };
        switch(name){
          case 'clients':
            required('legal_name',r.name);put('phone',str(r.phone));put('email',str(r.email));
            if(r.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email))issues.push('Invalid email');
            if(r.type){const v=choice(r.type,{individual:'individual',company:'company',other:'other'});if(v)put('client_type',v);else issues.push('Review client type');}
            if(r.pref){const v=choice(r.pref,{whatsapp:'whatsapp',email:'email','phone call':'phone',phone:'phone'});if(v)put('contact_pref',v);else issues.push('Review contact preference');}
            put('referred_by',str(r.referred));put('notes',str(r.notes));break;
          case 'matters':
            required('title',r.title);ref('party_id','clients',r.client);put('opposite_party',str(r.opposite));put('nature',str(r.nature));
            if(r.status){const v=choice(r.status,matterStatus);if(v)put('status',v);else issues.push('Review matter status');}
            putDate('opened_on',r.opened);break;
          case 'cases':{
            const system=choice(r.court,systems);if(system)put('court_system',system);else issues.push('Unknown court system');
            required('case_type',r.type);required('case_no',String(r.no??''));
            const year=Number(r.year);if(!Number.isInteger(year)||year<1900||year>2100)issues.push('Invalid case_year');else put('case_year',year);
            if(!str(r.petitioner)||str(r.petitioner).length>500)issues.push('Invalid party_a');else put('party_a',str(r.petitioner));
            if(str(r.respondent).length>500)issues.push('Invalid party_b');else put('party_b',str(r.respondent));
            ref('party_id','clients',r.client);ref('matter_id','matters',r.matter);
            const side=choice(r.side,{petitioner:'party_a',plaintiff:'party_a',appellant:'party_a',respondent:'party_b',defendant:'party_b',other:'other'});
            if(side)put('appear_for',side);else if(r.side)issues.push('Review party side');
            put('district',str(r.district));put('court_name',str(r.bench));put('section_law',str(r.section));
            put('instructing_advocate',str(r.instructed));put('opposite_advocate',str(r.oppAdv));
            putDate('filing_date',r.filed);putDate('next_date',r.next);put('next_purpose',str(r.purpose));
            if(r.status){const v=choice(r.status,statuses);if(v)put('status',v);else issues.push('Review case status');}
            if(typeof r.tell==='boolean')put('tell_client',r.tell);if(typeof r.own==='boolean')put('is_own_case',r.own);
            if(includeFees)for(const [src,dst] of [['feeAgreed','fee_agreed'],['feeReceived','fee_received']]){
              if(r[src]===undefined||r[src]===null||r[src]==='')continue;
              const v=String(r[src]);if(!/^\d{1,12}(\.\d{1,2})?$/.test(v))issues.push('Invalid '+dst);else put(dst,v);
            }
            break;}
          case 'orders':
            ref('case_id','cases',r.case,true);required('order_type',r.type);putDate('granted_on',r.granted);putDate('expires_on',r.expires,true);put('notes',str(r.note));break;
          case 'files':
            required('file_no',r.no);ref('case_id','cases',r.case);ref('party_id','clients',r.client);put('place',str(r.place));
            if(r.status){const v=choice(r.status,{'in place':'in_place',out:'out',missing:'missing'});if(v)put('status',v);else issues.push('Review file status');}break;
          case 'docs':
            required('title',r.title);ref('case_id','cases',r.case);ref('party_id','clients',r.client);ref('matter_id','matters',r.matter);
            if(r.type)put('doc_type',choice(r.type,docTypes)||'other');
            if(typeof r.priv==='boolean')put('is_private',r.priv);else issues.push('Review document privacy');
            put('paper_location',str(r.place));putDate('doc_date',r.date);
            if(r.link)issues.push('Review document link manually');break;
          case 'diary':
            ref('case_id','cases',r.case);ref('matter_id','matters',r.matter);
            if(!r.case&&!r.matter)issues.push('Review diary association');
            putDate('entry_date',r.date||r.entry_date,true);put('purpose',str(r.purpose));put('source','manual');break;
        }
        const fingerprint=name==='cases'?[payload.court_system,norm(payload.case_type),norm(payload.case_no),payload.case_year].join('|'):
          name==='clients'?[norm(payload.legal_name),norm(payload.phone)].join('|'):null;
        if(fingerprint){const fp=name+':'+fingerprint;if(seen.has(fp))issues.push('Possible duplicate of '+seen.get(fp));else seen.set(fp,id||String(index));}
        items.push({key:id?key:null,collection:name,index,path:'/legal/'+paths[name],payload,refs,issues});
      });
    }
    for(const [name,value] of Object.entries(db))if(!collections.includes(name)&&Array.isArray(value)&&value.length)unsupported.push({collection:name,count:value.length,reason:'Manual review required; no automatic mapping'});
    return {dryRun:true,items,errors,unsupported};
  }
  function materialize(item,resolvedIds={}){
    if(item.issues.length)throw new Error('Item requires review');
    const payload={...item.payload};
    for(const [field,key] of Object.entries(item.refs)){
      const id=resolvedIds[key];if(typeof id!=='string'||!uuid.test(id))throw new Error('Unresolved server ID: '+key);
      payload[field]=id;
    }
    return payload;
  }
  return {planBackupImport,materialize};
});
