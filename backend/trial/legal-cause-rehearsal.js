/* In-memory cause-list API and advisory diary preview. No network access. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MindCrmCauseRehearsal=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const copy=v=>JSON.parse(JSON.stringify(v));
  function diaryPreview(m){
    if(!m||m.status!=='pending')return null;
    return {case_id:m.case_id||null,entry_date:m.list_date||null,source:'listed',
      purpose:m.heading||null,court_name:m.court_label||m.bench_label||null,
      notes:'Cause list serial '+(m.serial_no??'—')+' ('+(m.tier||'unrecorded')+' match)',
      may_create:!m.diary_entry_id};
  }
  function createFakeCauseApi(seed){
    const matches=copy(seed),diary=[],audit=[];
    async function request(method,path,options={}){
      if(method==='GET'&&path==='/legal/cause-list/confirm'){
        const {limit=20,offset=0}=options.query||{};
        const pending=matches.filter(m=>m.status==='pending');
        return copy({total:pending.length,matches:pending.slice(offset,offset+limit)});
      }
      const prefix='/legal/cause-list/confirm/';
      if(method!=='POST'||!path.startsWith(prefix))throw Object.assign(Error('Not found'),{status:404});
      const id=decodeURIComponent(path.slice(prefix.length)),m=matches.find(x=>x.id===id);
      if(!m)throw Object.assign(Error('Not found'),{status:404});
      if(m.status!=='pending')throw Object.assign(Error('Already reviewed'),{status:409});
      const decision=options.body?.decision;
      if(!['confirm','reject'].includes(decision))throw Object.assign(Error('Invalid decision'),{status:400});
      let created=false;
      if(decision==='confirm'){
        const preview=diaryPreview(m);
        if(preview.may_create){m.diary_entry_id='fake-diary-'+(diary.length+1);diary.push({...preview,id:m.diary_entry_id});created=true;}
      }
      m.status=decision==='confirm'?'confirmed':'rejected';
      audit.push({id,decision,diary_created:created});
      return copy({...m,diary_created:created});
    }
    return {request,inspect:()=>copy({diary,audit})};
  }
  return {diaryPreview,createFakeCauseApi};
});