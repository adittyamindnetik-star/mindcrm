'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {buildInvoiceHtml,fontDataUrl,money}=require('../trial/legal-invoice-bn.js');
const data={chamber:'Example',client:{name:'A <script>'},invoice:{number:'IN-1',currency:'BDT',total:'1250',paid:'0',outstanding:'1250'}};
test('renders escaped A4 invoice fields',()=>{
  const html=buildInvoiceHtml(data);assert.ok(html.includes('A &lt;script&gt;'));assert.ok(html.includes('size:A4'));assert.equal(money('2.5'),'2.50');
});
test('Bangla requires a local font and rejects remote font URLs',()=>{
  assert.throws(()=>buildInvoiceHtml(data,{language:'bn'}));
  assert.throws(()=>buildInvoiceHtml({...data,chamber:'চেম্বার'}));
  assert.throws(()=>buildInvoiceHtml(data,{fontDataUrl:'https://example.test/font.ttf'}));
  const font=fontDataUrl(new Uint8Array([79,84,84,79]));
  const html=buildInvoiceHtml({...data,chamber:'চেম্বার'},{language:'bn',fontDataUrl:font});
  assert.ok(html.includes('ফি চালান'));assert.ok(html.includes('data:font/otf;base64,'));
});
test('rejects invalid amounts and font signatures',()=>{
  assert.throws(()=>money('-1'));assert.throws(()=>money('1.234'));
  assert.throws(()=>fontDataUrl(new Uint8Array([1,2,3,4])));
});