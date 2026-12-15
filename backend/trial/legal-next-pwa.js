/* Registration is limited to the preview page. Updates wait for an explicit refresh. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else {root.MindCrmNextPwa=api;root.addEventListener('load',()=>api.register(root));}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  async function register(env){
    if(!env.isSecureContext||!env.navigator?.serviceWorker)return {status:'unavailable'};
    const sw=env.navigator.serviceWorker;
    try{
      const registration=await sw.register('./legal-next-sw.js',{scope:'./'});
      const doc=env.document;
      function offerUpdate(){
        if(!registration.waiting||!doc||doc.getElementById('legal-next-update'))return;
        const box=doc.createElement('div');box.id='legal-next-update';box.setAttribute('role','status');
        box.style.cssText='position:fixed;bottom:16px;right:16px;z-index:10000;padding:12px;background:#111a31;color:#fff;border-radius:8px';
        const button=doc.createElement('button');button.type='button';button.textContent='Refresh preview';
        button.addEventListener('click',()=>{
          sw.addEventListener('controllerchange',()=>env.location.reload(),{once:true});
          registration.waiting?.postMessage({type:'ACTIVATE_PREVIEW_UPDATE'});
        });
        box.append('A preview update is ready. ',button);doc.body.append(box);
      }
      offerUpdate();
      registration.addEventListener('updatefound',()=>{
        const installing=registration.installing;
        installing?.addEventListener('statechange',()=>{if(installing.state==='installed'&&sw.controller)offerUpdate();});
      });
      return {status:'registered',registration};
    }catch(error){return {status:'failed',error};}
  }
  return {register};
});
