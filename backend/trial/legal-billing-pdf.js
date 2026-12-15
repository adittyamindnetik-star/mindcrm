/* Local PDF prototype. Built-in Helvetica supports ASCII only in this implementation. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MindCrmBillingPdf=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function ascii(value,label){
    const s=String(value??'');
    if(/[^\x20-\x7e\n]/.test(s))throw new Error(label+' contains unsupported characters. Use the browser print option with a suitable font.');
    return s;
  }
  function amount(value){
    const s=String(value??'');if(!/^\d{1,12}(\.\d{1,2})?$/.test(s))throw new Error('Invalid amount');
    const [whole,fraction='']=s.split('.');return whole+'.'+fraction.padEnd(2,'0');
  }
  function field(label,value,unicode=false){
    if(value===undefined||value===null||value==='')return [];
    const text=unicode?String(value).replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,' '):ascii(value,label);
    return [label+': '+text];
  }
  function wrap(text,width=88){
    const out=[];
    for(let line of text.split('\n')){
      while(line.length>width){let pos=line.lastIndexOf(' ',width);if(pos<1)pos=width;out.push(line.slice(0,pos));line=line.slice(pos).trimStart();}
      out.push(line);
    }
    return out;
  }
  function receiptLines(data,{unicode=false}={}){
    const f=(label,value)=>field(label,value,unicode);
    const p=data?.payment;if(!data?.receipt_no||!p||!data.client?.name)throw new Error('Receipt number, payment and client are required');
    if(!['cash','bank','cheque'].includes(p.method))throw new Error('Unsupported payment method');
    const currency=String(p.currency||'');if(!/^[A-Z]{3}$/.test(currency))throw new Error('Invalid currency');
    return ['PAYMENT RECEIPT',...f('Chamber',data.chamber),...f('Receipt',data.receipt_no),
      ...f('Client',data.client.name),...f('Received',p.received_at),...f('Method',p.method),
      ...f('Reference',p.external_reference),...f('State',p.state),
      'Amount: '+currency+' '+amount(p.amount),'',
      'Invoice allocations',...(data.allocations||[]).flatMap(a=>[
        ...f('Invoice',a.invoice_number),...f('Case',a.case_ref),
        'Allocated: '+currency+' '+amount(a.allocated_amount),''])];
  }
  function invoiceLines(data,{unicode=false}={}){
    const f=(label,value)=>field(label,value,unicode);
    const i=data?.invoice;if(!i?.number||!data.client?.name)throw new Error('Invoice number and client are required');
    const currency=String(i.currency||'');if(!/^[A-Z]{3}$/.test(currency))throw new Error('Invalid currency');
    return ['FEE INVOICE',...f('Chamber',data.chamber),...f('Invoice',i.number),
      ...f('Client',data.client.name),...f('Case',data.case_ref),...f('Issued',i.issue_date),
      ...f('Due',i.due_date),...f('Title',i.title),...f('State',i.status),
      'Total: '+currency+' '+amount(i.total),
      ...(i.paid==null?[]:['Paid: '+currency+' '+amount(i.paid)]),
      ...(i.outstanding==null?[]:['Outstanding: '+currency+' '+amount(i.outstanding)])];
  }
  const pdfString=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
  function buildPdf(kind,data){
    if(!['receipt','invoice'].includes(kind))throw new Error('Unknown document type');
    const lines=(kind==='receipt'?receiptLines(data):invoiceLines(data)).flatMap(s=>wrap(ascii(s,'Document')));
    const pages=[];for(let n=0;n<lines.length;n+=43)pages.push(lines.slice(n,n+43));
    const objects=['','<< /Type /Catalog /Pages 2 0 R >>','',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    const ids=[];
    pages.forEach((lines,index)=>{
      const id=4+index*2;ids.push(id+' 0 R');
      const content=['BT','/F1 11 Tf','14 TL','48 790 Td',
        ...lines.flatMap((s,n)=>[...(n?['T*']:[]),'('+pdfString(s)+') Tj']),
        'ET','BT','/F1 9 Tf','48 36 Td','(Page '+(index+1)+' of '+pages.length+') Tj','ET'].join('\n')+'\n';
      objects[id]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(id+1)+' 0 R >>';
      objects[id+1]='<< /Length '+content.length+' >>\nstream\n'+content+'endstream';
    });
    objects[2]='<< /Type /Pages /Kids ['+ids.join(' ')+'] /Count '+pages.length+' >>';
    let pdf='%PDF-1.4\n';const offsets=[0];
    for(let i=1;i<objects.length;i++){offsets.push(pdf.length);pdf+=i+' 0 obj\n'+objects[i]+'\nendobj\n';}
    const xref=pdf.length;
    pdf+='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
    for(let i=1;i<objects.length;i++)pdf+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
    pdf+='trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
    return new TextEncoder().encode(pdf);
  }
  return {buildPdf,receiptLines,invoiceLines};
});
