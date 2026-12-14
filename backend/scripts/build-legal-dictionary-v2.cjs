#!/usr/bin/env node
'use strict';
const fs=require('node:fs');const path=require('node:path');
const source=path.join(__dirname,'../data/i18n-bn.json');const output=path.join(__dirname,'../data/i18n-bn-v2.json');
const nouns=[
 ['client_record','client record','ক্লায়েন্টের নথি'],['case_file','case file','মামলার নথি'],['matter_record','matter record','বিষয়ের নথি'],['hearing','hearing','শুনানি'],['diary_entry','diary entry','ডায়েরি এন্ট্রি'],['paper_folder','paper folder','কাগজের ফাইল'],['locker_record','locker record','লকারের নথি'],['court_order','court order','আদালতের আদেশ'],['case_document','case document','মামলার নথি'],['checklist','document checklist','নথির যাচাইতালিকা'],['invoice','invoice','ইনভয়েস'],['payment_receipt','payment receipt','পেমেন্ট রসিদ'],['retainer','retainer record','রিটেইনারের নথি'],['fee_reminder','fee reminder','ফি অনুস্মারক'],['notification','notification','বিজ্ঞপ্তি'],['client_consent','client consent record','ক্লায়েন্টের সম্মতির নথি'],['report','report','প্রতিবেদন'],['register_import','register import preview','রেজিস্টার আমদানির প্রিভিউ'],['bench_label','bench label','বেঞ্চের নাম'],['court_holiday','court holiday entry','আদালতের ছুটির এন্ট্রি']
];
const actions=[['view','View','দেখুন'],['open','Open','খুলুন'],['review','Review','পর্যালোচনা করুন'],['update','Update','হালনাগাদ করুন'],['print','Print','মুদ্রণ করুন'],['export','Export','রপ্তানি করুন'],['search','Search','খুঁজুন'],['confirm','Confirm','নিশ্চিত করুন'],['archive','Archive','আর্কাইভে রাখুন'],['reopen','Reopen','পুনরায় খুলুন']];
function build(){const base=JSON.parse(fs.readFileSync(source,'utf8'));base.schema_version=2;base.source_revision='legal/deep-build-10-phase-67';base.review_status='Expanded draft; advocate and native-language review required before production.';base.strings={...base.strings};for(const [id,en,bn] of nouns)for(const [verb,verbEn,verbBn] of actions){const key=`v2.${id}.${verb}`;base.strings[key]={en:`${verbEn} ${en}`,bn:`${bn} ${verbBn}`,review_status:'native-speaker and advocate review required'};}
const extras={
 'v2.hearing.reminder':'Hearing for {{case_no}} is scheduled on {{hearing_date}}.|{{case_no}} মামলার শুনানি {{hearing_date}} তারিখে নির্ধারিত।',
 'v2.payment.balance':'Outstanding balance: {{amount}} {{currency}}.|বকেয়া: {{amount}} {{currency}}।',
 'v2.documents.missing':'{{count}} required documents are still missing.|এখনও {{count}}টি প্রয়োজনীয় নথি পাওয়া যায়নি।',
 'v2.import.preview':'Preview {{row_count}} rows before confirming the import.|আমদানি নিশ্চিত করার আগে {{row_count}}টি সারির প্রিভিউ দেখুন।',
 'v2.cases.handler':'Current handler: {{handler_name}}.|বর্তমান দায়িত্বপ্রাপ্ত: {{handler_name}}।',
 'v2.consent.updated':'Notification preference updated on {{updated_date}}.|বিজ্ঞপ্তির পছন্দ {{updated_date}} তারিখে হালনাগাদ হয়েছে।',
 'v2.diary.today':'{{hearing_count}} hearings are listed for {{date}}.|{{date}} তারিখে {{hearing_count}}টি শুনানি তালিকাভুক্ত।',
 'v2.reports.asOf':'Report calculated as of {{as_of_date}}.|প্রতিবেদন {{as_of_date}} তারিখ পর্যন্ত হিসাব করা হয়েছে।',
 'v2.conflict.review':'Review possible name matches before opening a matter.|নতুন বিষয় খোলার আগে সম্ভাব্য নামের মিল পর্যালোচনা করুন।',
 'v2.offline.notice':'Offline mode: changes are not sent to the server.|অফলাইন অবস্থা: পরিবর্তন সার্ভারে পাঠানো হয়নি।',
 'v2.portal.revoked':'This client portal link is no longer available.|এই ক্লায়েন্ট পোর্টাল লিংকটি আর সক্রিয় নেই।',
 'v2.backup.checksum':'Backup checksum verified: {{checksum}}.|ব্যাকআপের চেকসাম যাচাই হয়েছে: {{checksum}}।'
};
for(const [key,value] of Object.entries(extras)){const [en,bn]=value.split('|');base.strings[key]={en,bn,review_status:'native-speaker and advocate review required'};}
base.glossary=[...base.glossary,{en:'Retainer',bn:'রিটেইনার',review:'Review whether the chamber prefers a transliteration or a plain-language description of advance/ongoing fees.'},{en:'Consent withdrawal',bn:'সম্মতি প্রত্যাহার',review:'Confirm wording used for client permission to stop reminders.'},{en:'Case aging',bn:'মামলার সময়কাল',review:'Avoid implying a judgment about case quality or delay responsibility.'},{en:'Collection efficiency',bn:'আদায়ের অনুপাত',review:'Confirm this means recorded receipts divided by billed amount; do not imply payment likelihood.'}];
base.formatting={...base.formatting,numbers:'Use bn-BD localized numerals in Bangla labels and prose when selected; preserve ASCII UUIDs, case references, phone numbers, checksums, and API values.',rtl:'Bangla uses left-to-right script. Preserve the existing LTR application layout; isolate mixed Bangla/English case references with bidi-safe spans and test punctuation in browsers.',review:'Every v2 entry is a draft. Advocate/native-speaker review is required for court terminology, client notices, and legally consequential wording.'};
return base;}
if(require.main===module){const data=build();fs.writeFileSync(output,`${JSON.stringify(data,null,2)}\n`);process.stdout.write(`Wrote ${Object.keys(data.strings).length} bilingual strings to ${output}\n`);}
module.exports={build};
