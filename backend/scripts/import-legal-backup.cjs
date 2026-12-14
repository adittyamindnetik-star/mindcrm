#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const {planImport}=require("../trial/legal-sync.js");
const args=process.argv.slice(2);
if(args.length!==2||args.includes("--apply")){console.error("Usage: node scripts/import-legal-backup.cjs <backup.json> <preview.json>\nPreview only. API writes require an explicitly reviewed integration.");process.exit(2);}
try{const input=fs.readFileSync(args[0],"utf8");const report=planImport(input);fs.writeFileSync(args[1],JSON.stringify(report,null,2)+"\n",{flag:"wx"});console.log(JSON.stringify(report.summary));}
catch(error){console.error(error.message);process.exit(1);}
