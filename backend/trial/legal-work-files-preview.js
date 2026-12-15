/* Standalone prototype. Supply an authenticated MindCrmLegalApi client. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.MindCrmWorkFilesPreview=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function createController(api,{onChange=()=>{},limit=50}={}){
    if(!api?.routes||!Number.isInteger(limit)||limit<1||limit>100)throw new TypeError('Invalid configuration');
    let generation=0,abort,disposed=false,state={page:'work',status:'idle'};
    async function load(page,{q='',offset=0,caseId='',status=''}={}){
      if(disposed)throw new Error('Disposed');
      if(!['work','files','documents','checklist'].includes(page)||!Number.isInteger(offset)||offset<0||offset>100000||
        (caseId&&!uuid.test(caseId))||(page==='checklist'&&!caseId)||
        (status&&!(page==='files'&&['in_place','out','missing'].includes(status))))throw new TypeError('Invalid query');
      q=String(q).trim().slice(0,250);
      const current=++generation;abort?.abort();abort=new AbortController();
      state={page,q,offset,caseId,status:'loading',filterStatus:status};onChange(state);
      const signal=abort.signal;
      try{
        const query={limit,offset,...(q?{q}:{}),...(caseId?{case_id:caseId}:{})};
        let data;
        if(page==='work')data=await api.routes.getLegalBoard({query:{limit,offset,...(q?{q}:{})},signal});
        if(page==='files')data=await api.routes.getLegalFileRegister({query:{limit,offset,...(q?{q}:{}),...(status?{status}:{})},signal});
        if(page==='documents')data=await api.routes.getLegalResource({params:{resource:'documents'},query,signal});
        if(page==='checklist')data=await api.routes.getLegalCasesIdChecklist({params:{id:caseId},signal});
        const rows=page==='files'?data?.files:page==='work'?(Array.isArray(data)?data:data?.rows):data;
        if(!Array.isArray(rows))throw new Error('Unexpected response');
        if(disposed||current!==generation)return;
        state={...state,status:'ready',rows};onChange(state);
      }catch(error){
        if(disposed||current!==generation)return;
        state={...state,status:error?.status===401?'session':error?.status===403?'denied':'error'};onChange(state);
      }
    }
    function dispose(){disposed=true;++generation;abort?.abort();}
    return {load,dispose,getState:()=>state,limit};
  }
  function render(s,limit=50){
    const nav=['work','files','documents'].map(p=>'<button type="button" data-page="'+p+'" aria-pressed="'+(s.page===p)+'">'+p+'</button>').join('');
    let html='<nav aria-label="Work and files preview">'+nav+'</nav>';
    if(s.status!=='ready')return html+'<p role="'+(['idle','loading'].includes(s.status)?'status':'alert')+'">'+
      (s.status==='session'?'Sign in again':s.status==='denied'?'Access denied':s.status==='error'?'Unable to load':'Loading…')+'</p>'+
      (['error','session','denied'].includes(s.status)?'<button data-retry>Retry</button>':'');
    html+='<form data-search><label>Search <input name="q" value="'+escape(s.q)+'"></label>'+
      (s.page==='files'?'<label>Status <select name="status">'+['','in_place','out','missing'].map(v=>'<option value="'+v+'" '+(s.filterStatus===v?'selected':'')+'>'+escape(v||'All')+'</option>').join('')+'</select></label>':'')+
      '<button>Search</button></form>';
    const rows=s.rows.map(r=>{
      const id=r.case_id||r.id;
      const label=s.page==='work'?[r.case_no,r.client_name,r.next_action,r.next_action_due]:
        s.page==='files'?[r.file_no,r.title,r.place,r.status]:s.page==='documents'?[r.title,r.doc_type,r.paper_location]:[r.label,r.status];
      return '<li>'+label.map(v=>escape(v||'—')).join(' · ')+
        (s.page==='work'&&typeof id==='string'&&uuid.test(id)?' <button data-checklist="'+id+'">Checklist</button>':'')+'</li>';
    }).join('');
    return html+(rows?'<ul>'+rows+'</ul>':'<p>No records found.</p>')+(s.page==='checklist'?'':'<button data-prev '+(s.offset===0?'disabled':'')+'>Previous</button> <button data-next '+(s.rows.length<limit?'disabled':'')+'>Next</button>');
  }
  function mount(element,api){
    const c=createController(api,{onChange:s=>{element.innerHTML=render(s,c.limit);}});
    function click(e){
      const b=e.target.closest('button');if(!b||!element.contains(b)||b.disabled)return;
      const s=c.getState();
      if(b.dataset.page)void c.load(b.dataset.page);
      else if(b.dataset.checklist)void c.load('checklist',{caseId:b.dataset.checklist});
      else if(b.hasAttribute('data-retry'))void c.load(s.page,{...s,status:s.filterStatus});
      else if(b.hasAttribute('data-prev')||b.hasAttribute('data-next'))void c.load(s.page,{q:s.q,caseId:s.caseId,status:s.filterStatus,offset:Math.max(0,s.offset+(b.hasAttribute('data-next')?c.limit:-c.limit))});
    }
    function submit(e){if(!e.target.matches('[data-search]'))return;e.preventDefault();const s=c.getState();
      void c.load(s.page,{q:e.target.elements.q.value,status:e.target.elements.status?.value||'',caseId:s.caseId});}
    element.addEventListener('click',click);element.addEventListener('submit',submit);void c.load('work');
    return ()=>{c.dispose();element.removeEventListener('click',click);element.removeEventListener('submit',submit);element.innerHTML='';};
  }
  return {createController,render,mount};
});
