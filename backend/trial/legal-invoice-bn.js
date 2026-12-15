/* Bangla invoice print prototype. The browser supplies shaping and PDF rendering. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MindCrmInvoicePrint=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function money(v){
    const s=String(v??'');if(!/^\d{1,12}(\.\d{1,2})?$/.test(s))throw Error('Invalid amount');
    const [n,f='']=s.split('.');return n+'.'+f.padEnd(2,'0');
  }
  function fontUrl(value){
    if(!value)return '';
    if(value.length>14000000||!/^data:font\/(?:ttf|otf|woff2);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Invalid font data URL');
    return value;
  }
  function fontDataUrl(bytes){
    if(!(bytes instanceof Uint8Array)||bytes.length<4||bytes.length>10000000)throw Error('Invalid font size');
    const sig=String.fromCharCode(...bytes.slice(0,4));
    const type=sig==='\x00\x01\x00\x00'?'ttf':sig==='OTTO'?'otf':sig==='wOF2'?'woff2':null;
    if(!type)throw Error('Expected TTF, OTF or WOFF2 font');
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',chunks=[];
    for(let n=0;n<bytes.length;n+=3){
      const v=(bytes[n]<<16)|((bytes[n+1]||0)<<8)|(bytes[n+2]||0);
      chunks.push(alphabet[(v>>18)&63]+alphabet[(v>>12)&63]+(n+1<bytes.length?alphabet[(v>>6)&63]:'=')+(n+2<bytes.length?alphabet[v&63]:'='));
    }
    return 'data:font/'+type+';base64,'+chunks.join('');
  }
  function buildInvoiceHtml(data,{fontDataUrl='',language='en'}={}){
    const i=data?.invoice;if(!i?.number||!data?.client?.name||!data?.chamber)throw Error('Chamber, client and invoice number are required');
    if(!['en','bn'].includes(language))throw Error('Unsupported language');
    const font=fontUrl(fontDataUrl),serialized=JSON.stringify(data);
    if((language==='bn'||/[\u0980-\u09ff]/.test(serialized))&&!font)throw Error('A local Bangla font is required for Bangla text');
    const currency=String(i.currency||'');if(!/^[A-Z]{3}$/.test(currency))throw Error('Invalid currency');
    const labels=language==='bn'?{title:'ফি চালান',number:'চালান নম্বর',client:'মক্কেল',date:'তারিখ',due:'পরিশোধের তারিখ',case:'মামলা',total:'মোট',paid:'পরিশোধিত',outstanding:'বকেয়া',status:'অবস্থা'}:
      {title:'Fee invoice',number:'Invoice number',client:'Client',date:'Issue date',due:'Due date',case:'Case',total:'Total',paid:'Paid',outstanding:'Outstanding',status:'Status'};
    const row=(label,value)=>value===undefined||value===null||value===''?'':'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(value)+'</td></tr>';
    const amount=v=>currency+' '+money(v);
    return '<!doctype html><html lang="'+language+'"><head><meta charset="utf-8">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; font-src data:">'+
      '<title>'+esc(labels.title)+'</title><style>'+
      (font?'@font-face{font-family:InvoiceLocal;src:url("'+font+'");font-display:block}':'')+
      '@page{size:A4;margin:18mm}*{box-sizing:border-box}body{font-family:InvoiceLocal,system-ui,sans-serif;color:#17213a;line-height:1.55;margin:0;padding:8mm}header{border-bottom:2px solid #5136b3;padding-bottom:8mm;margin-bottom:8mm}h1{margin:3mm 0}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{padding:3mm;text-align:left;vertical-align:top;border-bottom:1px solid #ccd1dc;overflow-wrap:anywhere}th{width:36%}tr{break-inside:avoid}footer{margin-top:12mm;font-size:10pt} @media print{body{padding:0;color:#000}header{border-color:#000}}'+
      '</style></head><body><header><strong>'+esc(data.chamber)+'</strong><h1>'+esc(labels.title)+'</h1></header><table>'+
      row(labels.number,i.number)+row(labels.client,data.client.name)+row(labels.case,data.case_ref)+
      row(labels.date,i.issue_date)+row(labels.due,i.due_date)+row(labels.status,i.status)+
      row(labels.total,amount(i.total))+(i.paid==null?'':row(labels.paid,amount(i.paid)))+
      (i.outstanding==null?'':row(labels.outstanding,amount(i.outstanding)))+
      '</table><footer>'+esc(i.title||'')+'</footer></body></html>';
  }
  return {buildInvoiceHtml,money,fontUrl,fontDataUrl};
});