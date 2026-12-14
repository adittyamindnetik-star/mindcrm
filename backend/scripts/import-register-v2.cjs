#!/usr/bin/env node
'use strict';
const fs=require('node:fs');const path=require('node:path');
const importer=require('./import-register.cjs');
function parseArgs(argv){const a={};for(let i=0;i<argv.length;i++){const k=argv[i];if(!k.startsWith('--')||!argv[i+1]||argv[i+1].startsWith('--'))throw new Error(`Invalid argument: ${k}`);a[k.slice(2)]=argv[++i];}return a;}
function preview({type,input,existing={},sheet}){if(!['clients','cases'].includes(type))throw new Error('--type must be clients or cases');const rows=importer.readInputRows(input,sheet);const base=importer.previewImport({entity:type,rows,existing});return {...base,format:'mindcrm-register-import-preview-v2',source_file:path.basename(input),source_format:path.extname(input).toLowerCase()==='.xlsx'?'xlsx':'csv',review_required:true,write_performed:false};}
function run(argv=process.argv.slice(2)){const a=parseArgs(argv);if(!a.type||!a.input)throw new Error('Usage: import-register-v2.cjs --type clients|cases --input file.csv|file.xlsx [--existing records.json] [--sheet Sheet] [--out preview.json]');const existing=a.existing?JSON.parse(fs.readFileSync(path.resolve(a.existing),'utf8')):{};const report=preview({type:a.type,input:path.resolve(a.input),existing,sheet:a.sheet});if(a.out)fs.writeFileSync(path.resolve(a.out),`${JSON.stringify(report,null,2)}\n`,{mode:0o600});else process.stdout.write(`${JSON.stringify(report,null,2)}\n`);return report;}
if(require.main===module){try{run();}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={parseArgs,preview,run};
