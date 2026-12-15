/* Standalone read-only preview. The host supplies an authenticated legal-api client. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.MindCrmDiaryClientsPreview=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function validDate(date){
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
    const d=new Date(date+'T00:00:00Z');
    return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===date;
  }
  function createController(api,{pageSize=50,onChange=()=>{}}={}){
    if(!api?.routes||!Number.isInteger(pageSize)||pageSize<1||pageSize>100)throw new TypeError('Invalid configuration');
    let generation=0,abort=null,disposed=false,state={page:'diary',status:'idle'};
    async function load(page,{date='',view='day',q='',offset=0,clientId=''}={}){
      if(disposed)throw new Error('Preview disposed');
      if(!['diary','clients','history'].includes(page)||!['day','week','month'].includes(view)||
        (date&&!validDate(date))||!Number.isInteger(offset)||offset<0||offset>100000||
        (page==='history'&&!uuid.test(clientId)))throw new TypeError('Invalid preview query');
      q=String(q).trim().slice(0,250);
      const current=++generation;abort?.abort();abort=new AbortController();
      state={page,date,view,q,offset,clientId,status:'loading'};onChange(state);
      try{
        const signal=abort.signal;
        let data;
        if(page==='diary')data=await api.routes.getLegalDiary({query:{view,...(date?{date}:{})},signal});
        else if(page==='clients')data=await api.routes.getLegalClients({query:{limit:pageSize,offset,...(q?{q}:{})},signal});
        else data=await api.routes.getLegalClientsIdHistory({params:{id:clientId},signal});
        if(page==='diary'&&!Array.isArray(data?.entries)||
          page==='clients'&&!Array.isArray(data)||
          page==='history'&&(!data?.client||!data?.summary))throw new Error('Unexpected response');
        if(disposed||current!==generation)return;
        state={...state,status:'ready',data};onChange(state);
      }catch(error){
        if(disposed||current!==generation)return;
        state={page,date,view,q,offset,clientId,status:error?.status===401?'session':error?.status===403?'denied':'error'};
        onChange(state);
      }
    }
    function dispose(){disposed=true;++generation;abort?.abort();state={page:'diary',status:'idle'};}
    return {load,dispose,getState:()=>state,pageSize};
  }
  function render(state,pageSize=50){
    const {page,status,date='',view='day',q='',offset=0}=state;
    const nav='<nav aria-label="Preview pages">'+['diary','clients'].map(p=>
      '<button type="button" data-page="'+p+'" aria-pressed="'+(page===p||page==='history'&&p==='clients')+'">'+
      (p==='diary'?'Diary':'Clients')+'</button>').join('')+'</nav>';
    if(status==='idle'||status==='loading')return nav+'<p role="status">Loading records…</p>';
    if(status!=='ready')return nav+'<p role="alert">'+
      (status==='session'?'Sign in again.':status==='denied'?'Access denied.':'Unable to load records.')+
      '</p><button type="button" data-retry>Retry</button>';
    if(page==='diary'){
      const form='<form data-diary><label>Date <input type="date" name="date" value="'+escape(date)+'"></label>'+
        '<label>View <select name="view">'+['day','week','month'].map(v=>'<option value="'+v+'" '+(v===view?'selected':'')+'>'+v+'</option>').join('')+
        '</select></label><button>Apply</button></form>';
      const rows=state.data.entries.map(r=>'<li>'+[r.entry_date,r.entry_time,r.court_name,r.case_ref,r.purpose].map(v=>escape(v||'—')).join(' · ')+'</li>').join('');
      return nav+form+'<p role="status">'+state.data.entries.length+' entries · '+escape(state.data.from)+' – '+escape(state.data.to)+'</p>'+
        (rows?'<ul>'+rows+'</ul>':'<p>No diary entries in this range.</p>');
    }
    if(page==='clients'){
      const rows=state.data.map(r=>{
        const id=r.client_id||r.id;
        return '<li>'+escape(r.client_name||r.legal_name||'Client')+
          (typeof id==='string'&&uuid.test(id)?' <button type="button" data-client="'+id+'">View history</button>':'')+'</li>';
      }).join('');
      return nav+'<form data-clients><label>Search clients <input name="q" value="'+escape(q)+'"></label><button>Search</button></form>'+
        (rows?'<ul>'+rows+'</ul>':'<p>No matching clients on this page.</p>')+
        '<button type="button" data-prev '+(offset===0?'disabled':'')+'>Previous</button> '+
        '<button type="button" data-next '+(state.data.length<pageSize||offset+pageSize>100000?'disabled':'')+'>Next</button>';
    }
    if(page==='history'){
      const s=state.data.summary;
      return nav+'<h2>'+escape(state.data.client.client_name||'Client')+'</h2><dl>'+
        [['Cases',s.cases_total],['Running',s.running],['Disposed',s.disposed],['Upcoming hearings',s.hearings_upcoming]]
          .map(([label,value])=>'<dt>'+label+'</dt><dd>'+escape(value??'—')+'</dd>').join('')+'</dl>';
    }
    return nav;
  }
  function mount(element,api,options={}){
    const controller=createController(api,{...options,onChange:s=>{element.innerHTML=render(s,controller.pageSize);options.onChange?.(s);}});
    function click(e){
      const b=e.target.closest('button');if(!b||!element.contains(b)||b.disabled)return;
      const s=controller.getState();
      if(b.dataset.page)void controller.load(b.dataset.page);
      else if(b.dataset.client)void controller.load('history',{clientId:b.dataset.client});
      else if(b.hasAttribute('data-retry'))void controller.load(s.page,s);
      else if(b.hasAttribute('data-prev'))void controller.load('clients',{q:s.q,offset:Math.max(0,s.offset-controller.pageSize)});
      else if(b.hasAttribute('data-next'))void controller.load('clients',{q:s.q,offset:s.offset+controller.pageSize});
    }
    function submit(e){
      const form=e.target;
      if(form.matches('[data-diary]')){e.preventDefault();void controller.load('diary',{date:form.elements.date.value,view:form.elements.view.value});}
      else if(form.matches('[data-clients]')){e.preventDefault();void controller.load('clients',{q:form.elements.q.value});}
    }
    element.addEventListener('click',click);element.addEventListener('submit',submit);void controller.load('diary');
    return ()=>{controller.dispose();element.removeEventListener('click',click);element.removeEventListener('submit',submit);element.innerHTML='';};
  }
  return {validDate,createController,render,mount};
});
