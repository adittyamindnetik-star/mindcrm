/* Standalone Supabase session adapter. Tokens remain owned by the Supabase client. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MindCrmAuthSession=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function createSessionAdapter({supabase,authorizeWorkspace,now=()=>Date.now(),refreshSkewMs=60000,onChange=()=>{}}){
    if(!supabase?.auth?.getSession||!supabase.auth.refreshSession||typeof authorizeWorkspace!=='function')
      throw new TypeError('Supabase auth and workspace authorization are required');
    let workspace=null,userId=null,epoch=0,switchSeq=0,refreshing=null,disposed=false;
    const snapshot=()=>({workspaceId:workspace,userId,connected:!!userId&&!!workspace,epoch});
    function changed(){onChange(snapshot());}
    function clear(){workspace=null;userId=null;epoch++;switchSeq++;refreshing=null;changed();}
    function observe(session){
      const id=session?.user?.id||null;
      if(id!==userId){if(userId)switchSeq++;workspace=null;userId=id;epoch++;refreshing=null;changed();}
    }
    const subscription=supabase.auth.onAuthStateChange?.((event,session)=>{
      if(disposed)return;
      if(event==='SIGNED_OUT')clear();else observe(session);
    })?.data?.subscription;
    async function getSession(){
      if(disposed)throw Error('Adapter disposed');
      const before=epoch;
      const result=await supabase.auth.getSession();
      if(before!==epoch||disposed)throw Error('Session context changed');
      if(result?.error||!result?.data?.session){clear();throw Error('Sign in required');}
      const session=result.data.session;
      if(!session.access_token||!session.user?.id){clear();throw Error('Sign in required');}
      observe(session);
      const start=epoch;
      if(!Number.isFinite(session.expires_at)||session.expires_at*1000<=now()+refreshSkewMs){
        if(!refreshing){
          const promise=(async()=>{
            const refreshed=await supabase.auth.refreshSession();
            const s=refreshed?.data?.session;
            if(refreshed?.error||!s?.access_token||s.user?.id!==session.user.id||
              !Number.isFinite(s.expires_at)||s.expires_at*1000<=now())throw Error('Session expired');
            return s;
          })();
          refreshing=promise;
          promise.finally(()=>{if(refreshing===promise)refreshing=null;}).catch(()=>{});
        }
        try{
          const fresh=await refreshing;
          if(start!==epoch||disposed)throw Error('Session context changed');
          return {data:{session:fresh},error:null};
        }catch(e){if(start===epoch)clear();throw e;}
      }
      if(start!==epoch||disposed)throw Error('Session context changed');
      return {data:{session},error:null};
    }
    async function selectWorkspace(id){
      if(typeof id!=='string'||!id.trim())throw Error('Workspace required');
      const selection=++switchSeq;epoch++;workspace=null;changed();
      const {data}=await getSession();
      if(selection!==switchSeq||disposed)throw Error('Session context changed');
      const start=epoch;
      const allowed=await authorizeWorkspace(id,data.session.user.id);
      if(start!==epoch||selection!==switchSeq||disposed)throw Error('Session context changed');
      if(!allowed)throw Error('Workspace access denied');
      workspace=id;changed();return snapshot();
    }
    function getWorkspaceId(){if(!workspace)throw Error('Choose a workspace');return workspace;}
    function scopedFetch(fetchImpl){
      if(typeof fetchImpl!=='function')throw TypeError('fetch required');
      return async(input,options={})=>{
        const start=epoch,ws=workspace;
        const headers=options.headers||{};
        const sent=typeof headers.get==='function'?headers.get('X-Workspace'):headers['X-Workspace']||headers['x-workspace'];
        if(!ws||sent!==ws)throw Error('Workspace context changed');
        const response=await fetchImpl(input,options);
        if(start!==epoch||ws!==workspace||disposed)throw Error('Workspace context changed');
        return response;
      };
    }
    async function signOut(){
      clear();const result=await supabase.auth.signOut?.();if(result?.error)throw result.error;
    }
    function dispose(){disposed=true;subscription?.unsubscribe();clear();}
    return {getSession,selectWorkspace,getWorkspaceId,scopedFetch,signOut,dispose,snapshot};
  }
  return {createSessionAdapter};
});