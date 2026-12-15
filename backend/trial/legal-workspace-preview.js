/* Standalone read-only preview. Supply a legal-api.js client from a verified session. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.MindCrmWorkspacePreview=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const validPage=p=>p==='board'||p==='cases';
  function createController(api,{pageSize=50,onChange=()=>{}}={}){
    if(!api?.routes||!Number.isInteger(pageSize)||pageSize<1||pageSize>100)throw new TypeError('Invalid preview configuration');
    let generation=0,abort=null,disposed=false;
    let state={page:'board',q:'',offset:0,status:'idle',rows:[]};
    async function load(page='board',q='',offset=0){
      if(disposed)throw new Error('Preview disposed');
      if(!validPage(page)||!Number.isInteger(offset)||offset<0||offset>100000)throw new TypeError('Invalid page');
      q=String(q).trim().slice(0,250);
      const current=++generation;
      abort?.abort();abort=new AbortController();
      state={page,q,offset,status:'loading',rows:[]};onChange(state);
      try{
        const query={limit:pageSize,offset,...(q?{q}:{})};
        const options={query,signal:abort.signal};
        const data=page==='board'
          ?await api.routes.getLegalBoard(options)
          :await api.routes.getLegalResource({...options,params:{resource:'cases'}});
        if(!Array.isArray(data))throw new Error('Unexpected response');
        if(current!==generation||disposed)return;
        state={page,q,offset,status:'ready',rows:data};onChange(state);
      }catch(error){
        if(current!==generation||disposed)return;
        const status=error?.status===401?'session':error?.status===403?'denied':'error';
        state={page,q,offset,status,rows:[]};onChange(state);
      }
    }
    function dispose(){disposed=true;++generation;abort?.abort();state={page:'board',q:'',offset:0,status:'idle',rows:[]};}
    return {load,dispose,getState:()=>state,pageSize};
  }
  function render(state,pageSize=50){
    const {page,q,offset,status}=state;
    if(!validPage(page))throw new TypeError('Invalid page');
    const nav=['board','cases'].map(p=>'<button type="button" data-page="'+p+'" aria-pressed="'+(p===page)+'">'+(p==='board'?'One View':'Cases')+'</button>').join('');
    const head='<nav aria-label="Legal preview pages">'+nav+'</nav><form data-search><label>Search cases <input name="q" value="'+escape(q)+'"></label><button>Search</button></form>';
    if(status==='idle'||status==='loading')return head+'<p role="status">Loading workspace records…</p>';
    if(status!=='ready'){
      const msg=status==='session'?'Sign in again to continue.':status==='denied'?'Workspace access denied.':'Unable to load records.';
      return head+'<p role="alert">'+msg+'</p><button type="button" data-retry>Retry</button>';
    }
    const rows=state.rows.map(r=>{
      const ref=r.case_ref||[r.case_type,r.case_no,r.case_year].filter(Boolean).join(' ');
      return '<tr><td><details><summary>'+escape(ref||'Case')+'</summary><p>'+escape(r.party_a||'—')+' / '+escape(r.party_b||'—')+'</p><p>'+escape(r.next_action||'—')+'</p></details></td>'+
        [r.client_name,r.court_name||r.court_system,r.next_date,r.handler_name,r.status].map(v=>'<td>'+escape(v||'—')+'</td>').join('')+'</tr>';
    }).join('');
    return head+'<p role="status">'+state.rows.length+' cases on this page · Page '+(Math.floor(offset/pageSize)+1)+'</p>'+
      (rows?'<table><caption>Case register</caption><thead><tr>'+['Case','Client','Court','Next date','Counsel','Status'].map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table>':'<p>No matching cases on this page.</p>')+
      '<button type="button" data-prev '+(offset===0?'disabled':'')+'>Previous</button> <button type="button" data-next '+(state.rows.length<pageSize||offset+pageSize>100000?'disabled':'')+'>Next</button>';
  }
  function mount(element,api,options={}){
    const controller=createController(api,{...options,onChange:state=>{element.innerHTML=render(state,controller.pageSize);options.onChange?.(state);}});
    function click(event){
      const b=event.target.closest('button');if(!b||!element.contains(b)||b.disabled)return;
      const s=controller.getState();
      if(b.dataset.page)void controller.load(b.dataset.page,'',0);
      else if(b.hasAttribute('data-retry'))void controller.load(s.page,s.q,s.offset);
      else if(b.hasAttribute('data-prev'))void controller.load(s.page,s.q,Math.max(0,s.offset-controller.pageSize));
      else if(b.hasAttribute('data-next'))void controller.load(s.page,s.q,s.offset+controller.pageSize);
    }
    function submit(event){
      if(!event.target.matches('[data-search]'))return;
      event.preventDefault();void controller.load(controller.getState().page,event.target.elements.q.value,0);
    }
    element.addEventListener('click',click);element.addEventListener('submit',submit);
    void controller.load();
    return ()=>{controller.dispose();element.removeEventListener('click',click);element.removeEventListener('submit',submit);element.innerHTML='';};
  }
  return {createController,render,mount};
});
