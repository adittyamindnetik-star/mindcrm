/* Read-only API preview for One View and Cases. The host supplies its auth client. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else {root.MindCrmNextUi=api;root.addEventListener('load',()=>{root.LegalNextUi=api.install(root);render();});}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const rows=value=>Array.isArray(value)?value:Array.isArray(value?.rows)?value.rows:Array.isArray(value?.items)?value.items:[];
  function createPreview({api,onChange=()=>{},pageSize=50}){
    const states={board:{status:'idle',offset:0},cases:{status:'idle',offset:0}};
    const generations={board:0,cases:0};
    function state(kind){return states[kind];}
    function reset(kind){generations[kind]++;states[kind]={status:'idle',offset:0};}
    async function load(kind,q='',offset=0){
      if(!Object.hasOwn(states,kind))throw new TypeError('Unknown preview page');
      const key=JSON.stringify([q,offset]),previous=states[kind];
      if(previous.key===key&&['loading','ready'].includes(previous.status))return previous;
      const generation=++generations[kind];
      states[kind]={status:'loading',key,offset};onChange(kind);
      try{
        const query={limit:pageSize,offset,...(q?{q}:{})};
        const result=kind==='board'
          ? await Promise.all([api.routes.getLegalBoard({query}),api.routes.getLegalClientsBoard({query})])
          : [await api.routes.getLegalResource({params:{resource:'cases'},query})];
        if(generation!==generations[kind])return states[kind];
        states[kind]={status:'ready',key,offset,records:rows(result[0]),clients:kind==='board'?rows(result[1]):[]};
      }catch(error){
        if(generation!==generations[kind])return states[kind];
        states[kind]={status:'error',key,offset,message:error?.status===401?'Your session expired. Sign in again.':'The workspace could not be loaded. Check access and try again.'};
      }
      onChange(kind);return states[kind];
    }
    return {state,load,reset,pageSize};
  }
  function renderPage(kind,state,pageSize=50){
    if(!state||state.status==='idle'||state.status==='loading')return '<p role="status">Loading workspace records…</p>';
    if(state.status==='error')return `<div class="empty" role="alert">${escapeHtml(state.message)} <button class="btn ghost" data-next-retry="${kind}">Retry</button></div>`;
    const records=state.records||[],clients=state.clients||[];
    const label=r=>r.case_ref||[r.case_type,r.case_no,r.case_year].filter(Boolean).join(' ');
    const table=records.length?`<div class="table-wrap"><table><caption>${kind==='board'?'Case overview':'Case register'}</caption><thead><tr><th scope="col">Case</th><th scope="col">Client</th><th scope="col">Court</th><th scope="col">Next date</th><th scope="col">Handler</th><th scope="col">Status</th></tr></thead><tbody>${records.map(r=>`<tr><td>${escapeHtml(label(r))}<details><summary>Case details</summary><p>${escapeHtml(r.party_a)} / ${escapeHtml(r.party_b)}</p><p>${escapeHtml(r.next_action)}</p></details></td><td>${escapeHtml(r.client_name||'—')}</td><td>${escapeHtml(r.court_name||r.court_system||'—')}</td><td>${escapeHtml(r.next_date||'—')}</td><td>${escapeHtml(r.handler_name||'—')}</td><td>${escapeHtml(r.status||'—')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">No matching cases on this page.</p>';
    const overview=kind==='board'?`<div class="grid"><div class="card kpi"><b>${records.length}</b><span>Cases on this page</span></div><div class="card kpi"><b>${clients.length}</b><span>Clients on this page</span></div></div><h2>Clients</h2>${clients.length?`<ul>${clients.map(c=>`<li>${escapeHtml(c.client_name||c.legal_name||'—')} · ${escapeHtml(c.running_cases??0)} running cases</li>`).join('')}</ul>`:'<p class="empty">No matching clients on this page.</p>'}<h2>Cases</h2>`:'';
    return `<p class="mut">Read-only API preview · page ${Math.floor(state.offset/pageSize)+1}</p>${overview}${table}<div class="formfoot"><button class="btn ghost" data-next-page="${kind}" data-offset="${Math.max(0,state.offset-pageSize)}" ${state.offset===0?'disabled':''}>Previous</button> <button class="btn ghost" data-next-page="${kind}" data-offset="${state.offset+pageSize}">Next</button></div>`;
  }
  function install(env){
    const doc=env.document;let preview=null,query='',timer;
    const message=()=>'<div class="empty" role="status">Connect a configured chamber session to read live records.</div>';
    const view=kind=>{
      if(!preview)return message();
      const s=preview.state(kind);
      if(s.status==='idle')Promise.resolve().then(()=>preview?.load(kind,query,0));
      return renderPage(kind,s,preview.pageSize);
    };
    // The preview page exposes VIEWS and render as classic script bindings.
    VIEWS.command=()=>view('board');VIEWS.cases=()=>view('cases');
    function refresh(){if(page==='command'||page==='cases')render();}
    function connect(){
      const button=doc.getElementById('legal-next-connect');
      if(preview){preview=null;if(button)button.textContent='Connect API preview';
        const status=doc.getElementById('legal-next-status');if(status)status.textContent='API preview disconnected.';refresh();return;}
      const cfg=env.MINDCRM_LEGAL_PREVIEW;
      if(!cfg?.supabase?.auth?.getSession||!cfg.getWorkspaceId||!env.MindCrmLegalApi){
        const status=doc.getElementById('legal-next-status');if(status)status.textContent='Configure a chamber session and workspace to connect.';return;
      }
      const api=env.MindCrmLegalApi.createLegalApi({...cfg,onSessionExpired:()=>{
        preview=null;if(button)button.textContent='Connect API preview';
        const status=doc.getElementById('legal-next-status');if(status)status.textContent='Session expired. Sign in again.';refresh();
      }});
      preview=createPreview({api,onChange:refresh});if(button)button.textContent='Disconnect API preview';
      const status=doc.getElementById('legal-next-status');if(status)status.textContent='Read-only API preview connected.';refresh();
    }
    function search(value){query=String(value||'').trim();clearTimeout(timer);timer=setTimeout(()=>{if(preview){preview.reset('board');preview.reset('cases');}refresh();},250);}
    doc.addEventListener('click',event=>{
      const b=event.target.closest?.('[data-next-page],[data-next-retry]');if(!b||!preview)return;
      const kind=b.dataset.nextPage||b.dataset.nextRetry;
      if(b.dataset.nextRetry)preview.reset(kind);
      preview.load(kind,query,Number(b.dataset.offset||0));
    });
    return {connect,search};
  }
  return {createPreview,renderPage,escapeHtml,install};
});
