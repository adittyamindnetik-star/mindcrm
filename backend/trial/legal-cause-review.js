/* Standalone cause-list review prototype. Live mode requires an injected API client. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
  else {root.MindCrmCauseReview=api;root.addEventListener('DOMContentLoaded',()=>api.mount(root));}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function sourceLink(value){
    try{const u=new URL(value);return u.protocol==='https:'&&(u.hostname==='supremecourt.gov.bd'||u.hostname.endsWith('.supremecourt.gov.bd'))?u.href:null;}catch{return null;}
  }
  function controller(api,{onChange=()=>{},limit=20}={}){
    let state={status:'idle',matches:[],total:0,offset:0,message:''},generation=0;
    const get=()=>state;
    const update=v=>{state={...state,...v};onChange(state);};
    async function load(offset=0){
      if(state.status==='deciding')return;
      const g=++generation;update({status:'loading',offset,message:''});
      try{
        const data=await api.request('GET','/legal/cause-list/confirm',{query:{limit,offset}});
        if(g!==generation)return;
        if(!Array.isArray(data?.matches)||!Number.isInteger(data.total))throw new Error('Unexpected response');
        update({status:'ready',matches:data.matches,total:data.total,disclaimer:data.disclaimer||''});
      }catch{if(g===generation)update({status:'error',matches:[],message:'Queue could not be loaded.'});}
    }
    async function decide(id,decision){
      if(state.status!=='ready'||!['confirm','reject'].includes(decision)||!state.matches.some(m=>m.id===id&&m.status==='pending'))throw new Error('Invalid decision');
      ++generation;update({status:'deciding',message:''});
      try{
        const result=await api.request('POST','/legal/cause-list/confirm/'+encodeURIComponent(id),{body:{decision}});
        update({status:'ready',matches:state.matches.filter(m=>m.id!==id),total:Math.max(0,state.total-1),
          message:decision==='confirm'?(result.diary_created?'Confirmed. Diary entry created.':'Confirmed. Check the diary for the existing entry.'):'Rejected.'});
      }catch(error){
        // A failed response may follow a successful write. Require a refresh before another decision.
        update({status:'error',matches:[],message:error?.status===409?'Already reviewed. Refresh the queue.':'Decision outcome unknown. Refresh before retrying.'});
      }
    }
    return {get,load,decide,limit};
  }
  function card(m){
    const link=sourceLink(m.source_url);
    const p=globalThis.MindCrmCauseRehearsal?.diaryPreview(m);
    const preview=p?'<details><summary>Diary preview / ডায়েরি প্রিভিউ</summary><p>'+
      esc(p.may_create?'Confirmation may create a listed diary entry.':'A diary entry is already linked.')+
      '</p><p>'+esc(p.entry_date||'—')+' · '+esc(p.court_name||'—')+' · '+esc(p.purpose||'—')+
      '</p><p>'+esc(p.notes)+'</p><p>Server rules determine the final outcome.</p></details>':'';
    return '<article class="card"><h2>'+esc(m.case_type)+' '+esc(m.our_case_no)+'/'+esc(m.our_case_year)+'</h2>'+
      '<p>Client: '+esc(m.client_name||'—')+' · '+esc(m.party_a)+' / '+esc(m.party_b)+'</p>'+
      '<h3>Listed entry</h3><p>'+esc(m.list_date)+' · '+esc(m.court_label||m.division)+' · '+esc(m.bench_label||'')+'</p>'+
      '<p>'+esc(m.case_cell_raw||[m.case_type_raw,m.case_no,m.case_year].join(' '))+'</p>'+
      '<p>Match reason: '+esc(m.reason||'—')+'</p>'+
      (link?'<p><a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">Open court source</a></p>':'<p>Source link unavailable or unverified.</p>')+
      preview+'<div class="actions"><button data-id="'+esc(m.id)+'" data-decision="confirm">Confirm / নিশ্চিত করুন</button>'+
      '<button data-id="'+esc(m.id)+'" data-decision="reject">Reject / বাতিল করুন</button></div></article>';
  }
  function mount(env){
    const doc=env.document,main=doc.getElementById('queue'),status=doc.getElementById('status');
    const cfg=env.MINDCRM_CAUSE_REVIEW;let api;
    if(cfg?.api){api=cfg.api;doc.getElementById('mode').textContent='Connected review · decisions change server records';}
    else{
      doc.getElementById('mode').textContent='Fictional preview · decisions stay in memory';
      api=env.MindCrmCauseRehearsal.createFakeCauseApi([{id:'preview-1',status:'pending',
        tier:'fuzzy',case_id:'example-case',case_type:'Example petition',our_case_no:'12',our_case_year:2026,
        client_name:'Fictional client',party_a:'Example A',party_b:'Example B',list_date:'2026-12-16',
        court_label:'Illustrative court',case_cell_raw:'Example petition 12/2026',reason:'Illustrative number match'}]);
    }
    let c;
    function draw(s){
      status.textContent=s.message||s.disclaimer||'';
      main.innerHTML=s.status==='loading'?'<p>Loading…</p>':s.status==='error'?'<p>Refresh the queue to continue.</p>':
        s.matches.length?s.matches.map(card).join(''):'<p>No pending entries on this page.</p>';
      if(s.status==='deciding')main.querySelectorAll('button').forEach(b=>b.disabled=true);
      doc.getElementById('prev').disabled=s.status!=='ready'||s.offset===0;
      doc.getElementById('next').disabled=s.status!=='ready'||s.offset+c.limit>=s.total;
      doc.getElementById('count').textContent=s.total+' pending';
    }
    c=controller(api,{onChange:draw});
    main.addEventListener('click',async event=>{
      const b=event.target.closest('[data-decision]');if(!b||c.get().status!=='ready')return;
      if(!env.confirm(b.dataset.decision==='confirm'?'Confirm this match? A diary entry may be created.':'Reject this match?'))return;
      try{await c.decide(b.dataset.id,b.dataset.decision);}catch{status.textContent='Review is no longer available. Refresh the queue.';}
    });
    doc.getElementById('refresh').onclick=()=>c.load(0);
    doc.getElementById('prev').onclick=()=>c.load(Math.max(0,c.get().offset-c.limit));
    doc.getElementById('next').onclick=()=>c.load(c.get().offset+c.limit);
    c.load();
  }
  return {controller,card,sourceLink,mount};
});
