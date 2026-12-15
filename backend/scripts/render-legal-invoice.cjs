#!/usr/bin/env node
'use strict';
// Optional local Chromium renderer. Install Playwright and its Chromium separately.
const fs=require('node:fs/promises');
const {buildInvoiceHtml,fontDataUrl}=require('../trial/legal-invoice-bn.js');
async function main(){
  const [input,fontPath,output,language='bn']=process.argv.slice(2);
  if(!input||!fontPath||!output)throw Error('Usage: node render-legal-invoice.cjs input.json font.ttf output.pdf [bn|en]');
  const stat=await fs.stat(fontPath);if(stat.size>10000000)throw Error('Font exceeds 10 MB');
  const data=JSON.parse(await fs.readFile(input,'utf8'));
  const html=buildInvoiceHtml(data,{fontDataUrl:fontDataUrl(await fs.readFile(fontPath)),language});
  const {chromium}=require('playwright');
  const browser=await chromium.launch({headless:true});
  try{
    const context=await browser.newContext();await context.route('**/*',route=>route.abort());
    const page=await context.newPage();await page.setContent(html,{waitUntil:'load'});
    await page.evaluate(async()=>{
      const fonts=await document.fonts.load('16px InvoiceLocal','বাংলা');
      if(!fonts.length)throw Error('Font failed to load');
      await document.fonts.ready;
    });
    const pdf=await page.pdf({format:'A4',preferCSSPageSize:true,printBackground:true});
    const file=await fs.open(output,'wx');
    try{await file.writeFile(pdf);}finally{await file.close();}
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});