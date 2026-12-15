/* Read-only Diary and Clients preview. No local persistence. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MindCrmNextDirectory=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list=v=>Array.isArray(v)?v:[];
  const validId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  function createDirectory({getApi,onChange=()=>{},limit=50}){
    let diary={date:'',view:'day',status:'idle'},clients={q:'',offset:0,status:'idle'},history={status:'idle'};
    const versions={diary:0,clients:0,history:0};
    function reset(){
      for(const k of Object.keys(versions))versions[k]++;
      diary={date:'',view:'day',status:'idle'};clients={q:'',offset:0,status:'idle'};history={status:'idle'};
    }
    async function load(kind){
      const api=getApi();if(!api)return;
      const state=kind==='diary'?diary:kind==='clients'?clients:history;
      const version=++versions[kind];state.status='loading';onChange(kind);
      try{
        let data;
        if(kind==='diary'){
          const query={view:state.view,...(state.date?{date:state.date}:{})};
          data=await api.routes.getLegalDiary({query});
          if(!Array.isArray(data?.entries))throw Error('Invalid diary response');
        }else if(kind==='clients'){
          data=await api.routes.getLegalClients({query:{limit,offset:state.offset,...(state.q?{q:state.q}:{})}});
          if(!Array.isArray(data))throw Error('Invalid clients response');
        }else{
          data=await api.routes.getLegalClientsIdHistory({params:{id:state.id}});
          if(!data?.client)throw Error('Invalid history response');
        }
        if(version!==versions[kind])return;
        state.status='ready';state.data=data;
      }catch{
        if(version!==versions[kind])return;
        state.status='error';delete state.data;
      }
      onChange(kind);
    }
    function setDiary(date,view){
      if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid date');
      if(!['day','week','month'].includes(view))throw Error('Invalid view');
      versions.diary++;diary={date,view,status:'idle'};
    }
    function setClients(q,offset=0){
      versions.clients++;versions.history++;clients={q:String(q||'').trim(),offset:Math.max(0,Math.floor(offset)),status:'idle'};history={status:'idle'};
    }
    function openHistory(id){
      if(!validId(id))throw Error('Invalid client ID');
      versions.history++;history={id,status:'idle'};return load('history');
    }
    function closeHistory(){versions.history++;history={status:'idle'};onChange('clients');}
    return {reset,load,setDiary,setClients,openHistory,closeHistory,states:()=>({diary,clients,history}),limit};
  }
  function renderDiary(s){
    const d=s.data||{},date=s.date||d.date||'';
    const controls='<div class="row"><label>Diary date <input type="date" data-dir-date value="'+esc(date)+'"></label> '+
      '<label>View <select data-dir-view>'+['day','week','month'].map(v=>'<option value="'+v+'" '+(s.view===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div>';
    if(s.status!=='ready')return controls+status(s.status,'diary');
    const rows=list(d.entries);
    return controls+'<p class="mut">'+esc(d.from)+' – '+esc(d.to)+' · '+rows.length+' entries</p>'+
      (rows.length?'<div class="table-wrap"><table><caption>Court diary</caption><thead><tr><th scope="col">Date / time</th><th scope="col">Case</th><th scope="col">Court</th><th scope="col">Purpose</th><th scope="col">Handler</th><th scope="col">Source</th></tr></thead><tbody>'+
        rows.map(r=>'<tr><td>'+esc(r.entry_date)+' '+esc(r.entry_time)+'</td><td>'+esc(r.case_ref||r.matter_title||'—')+'</td><td>'+esc(r.court_name||'—')+'</td><td>'+esc(r.purpose||'—')+'</td><td>'+esc(r.handler_name||'—')+'</td><td>'+esc(r.source)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="empty">No entries in this range.</p>');
  }
  function status(s,kind){
    return s==='error'?'<p role="alert">Could not load records. <button data-dir-retry="'+kind+'">Retry</button></p>':'<p role="status">Loading workspace records…</p>';
  }
  function renderClients(s,h,limit){
    if(s.status!=='ready')return status(s.status,'clients');
    const rows=list(s.data);
    let html='<p class="mut">Read-only client directory · page '+(Math.floor(s.offset/limit)+1)+'</p>'+
      (rows.length?'<ul>'+rows.map(c=>'<li>'+esc(c.legal_name||c.client_name||'—')+
        (validId(c.id)?' <button data-dir-history="'+esc(c.id)+'">View history</button>':'')+'</li>').join('')+'</ul>':'<p class="empty">No matching clients.</p>')+
      '<button data-dir-offset="'+Math.max(0,s.offset-limit)+'" '+(!s.offset?'disabled':'')+'>Previous</button> '+
      '<button data-dir-offset="'+(s.offset+limit)+'" '+(rows.length<limit?'disabled':'')+'>Next</button>';
    if(h.id){
      html+='<section class="card"><h2>Client history</h2><button data-dir-close>Close history</button>';
      if(h.status!=='ready')html+=status(h.status,'history');
      else {
        const d=h.data;
        html+='<h3>'+esc(d.client.legal_name||d.client.client_name)+'</h3><p>'+esc(d.summary_text||'')+'</p>'+
          '<h3>Cases</h3><ul>'+list(d.cases).map(k=>'<li>'+esc([k.case_type,k.case_no,k.case_year].filter(Boolean).join(' '))+' · '+esc(k.status)+'</li>').join('')+'</ul>'+
          '<h3>Next actions</h3><ul>'+list(d.next_actions).map(a=>'<li>'+esc(a.case_ref)+' · '+esc(a.next_action)+'</li>').join('')+'</ul>';
      }
      html+='</section>';
    }
    return html;
  }
  return {createDirectory,renderDiary,renderClients,validId};
});