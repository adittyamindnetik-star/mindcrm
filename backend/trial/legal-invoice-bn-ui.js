(function(){
  'use strict';
  const el=id=>document.getElementById(id);
  el('data').value=JSON.stringify({chamber:'নমুনা চেম্বার',client:{name:'কাল্পনিক মক্কেল'},case_ref:'নমুনা মামলা ১২/২০২৬',
    invoice:{number:'IN-EXAMPLE',currency:'BDT',total:'1250.00',paid:'0.00',outstanding:'1250.00',issue_date:'2026-12-15'}},null,2);
  let ready=false,generation=0;
  function invalidate(){generation++;ready=false;el('print').disabled=true;}
  for(const id of ['font','language','data'])el(id).addEventListener('input',invalidate);
  el('preview').onclick=async()=>{
    invalidate();const current=generation;
    try{
      const file=el('font').files[0];
      if(file&&file.size>10000000)throw Error('Font exceeds 10 MB');
      const fontDataUrl=file?MindCrmInvoicePrint.fontDataUrl(new Uint8Array(await file.arrayBuffer())):'';
      const html=MindCrmInvoicePrint.buildInvoiceHtml(JSON.parse(el('data').value),{fontDataUrl,language:el('language').value});
      if(current!==generation)return;
      const frame=el('sheet');
      frame.onload=async()=>{
        try{
          if(fontDataUrl){const loaded=await frame.contentDocument.fonts.load('16px InvoiceLocal','বাংলা');if(!loaded.length)throw Error('Font could not be loaded');}
          await frame.contentDocument.fonts.ready;
          if(current!==generation)return;
          ready=true;el('print').disabled=false;el('status').textContent='Preview ready. Check shaping and amounts.';
        }catch(e){el('status').textContent=e.message;}
      };
      frame.srcdoc=html;
    }catch(e){el('status').textContent=e.message;}
  };
  el('print').onclick=()=>{if(ready){el('sheet').contentWindow.focus();el('sheet').contentWindow.print();}};
})();