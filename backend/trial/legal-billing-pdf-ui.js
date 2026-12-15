(function(){
  'use strict';
  const el=id=>document.getElementById(id);
  const samples={
    receipt:{receipt_no:'RC-EXAMPLE',chamber:'Example Chamber',client:{name:'Fictional Client'},payment:{amount:'1250.00',currency:'BDT',method:'bank',received_at:'2026-12-15',state:'recorded'},allocations:[{invoice_number:'IN-EXAMPLE',allocated_amount:'1250.00',case_ref:'Example case'}]},
    invoice:{chamber:'Example Chamber',client:{name:'Fictional Client'},case_ref:'Example case',invoice:{number:'IN-EXAMPLE',currency:'BDT',total:'1250.00',paid:'0.00',outstanding:'1250.00',issue_date:'2026-12-15',title:'Example professional fee',status:'issued'}}
  };
  function sample(){el('data').value=JSON.stringify(samples[el('kind').value],null,2);el('status').textContent='Fictional sample loaded.';}
  function read(){return [el('kind').value,JSON.parse(el('data').value)];}
  el('sample').onclick=sample;el('kind').onchange=sample;
  el('download').onclick=()=>{
    try{
      const [kind,data]=read(),bytes=MindCrmBillingPdf.buildPdf(kind,data);
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const a=document.createElement('a');a.href=url;a.download=kind+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      el('status').textContent='PDF generated locally.';
    }catch(e){el('status').textContent=e.message;}
  };
  el('print').onclick=()=>{
    try{
      const [kind,data]=read();
      // Browser printing uses installed fonts for Unicode text.
      const lines=kind==='receipt'?MindCrmBillingPdf.receiptLines(data,{unicode:true}):MindCrmBillingPdf.invoiceLines(data,{unicode:true});
      el('print-sheet').textContent=lines.join('\n');window.print();
    }catch(e){el('status').textContent=e.message;}
  };
  sample();
})();
