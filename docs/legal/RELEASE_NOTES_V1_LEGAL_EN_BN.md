# MindCRM Legal v1.0 — candidate release notes (EN / বাংলা)

**Status: internal draft, not a published release.** Version 1.0 is a proposed notes pack, not a claim that a v1.0 release is deployed or production-ready. Before publishing, compare with the exact release commit, enabled API routes, role permissions and tested hosting/data path. Remove or qualify any line that the released build does not support.

## English

### MindCRM Legal — version 1.0

A chamber-focused workspace concept for organizing client, matter, case and hearing work. The legal trial interface groups workflows for overview, diary, court lists, cases, matters, work, clients/files, chamber operations and reports.

### Candidate capabilities shown in the trial interface

- Browse a local chamber demo workspace with sample client, case, matter, order, task, document, file, holiday, notification and team records.
- Review daily work, hearing dates, case details, client information and file/checklist context in the trial UI.
- Prepare printable views and locally manage demo preferences such as theme and language.
- Connect API action can load clients, cases, matters and orders from /v1/legal, using a bearer token and workspace UUID supplied in the browser prompt.
- Backend reference documents describe legal endpoints for case/client boards, diary, matters/cases, conflict search, checklists, handlers, reminders, notification drafts, case timeline, history, reports, billing and cause-list review.

### Important limitations at the inspected baseline

- The trial UI still initializes its main workspace object from localStorage key mindlegal and falls back to seeded demo records. It is not, by itself, a production tenant/auth boundary.
- Current Connect API code fetches only clients, cases, matters and orders, then writes those results into the browser's local workspace. It does not prove full API-backed writes or migration for all pages.
- Tasks, holidays, parts of activity, files/documents and team UI need explicit mapping or verified routes; undocumented API paths must not be assumed.
- API documentation labels itself reference material and asks teams to verify the deployed build. Production route registration, identity-session integration, access controls and migrations must be confirmed.
- Notifications may create drafts/manual send links; no external WhatsApp/SMS/email sending is promised by this release note.
- A local trial dataset, UI controls or a report output do not guarantee accurate legal records, court updates, deadlines, outcomes, availability or data recovery.

### Before real chamber data

Complete identity/workspace checks, runtime-role RLS tests, fee privacy tests, backup/restore rehearsal, private file access review, retention/deletion terms, import reconciliation and a human-reviewed pilot agreement. Keep provider messaging in dry-run until separately approved. No court affiliation or legal advice is claimed.

## বাংলা

### MindCRM Legal — সংস্করণ ১.০

**অবস্থা: অভ্যন্তরীণ খসড়া; প্রকাশিত রিলিজ নয়।** সংস্করণ ১.০ একটি প্রস্তাবিত রিলিজ-নোটস খসড়া; এটি ১.০ রিলিজ চালু, উৎপাদন-প্রস্তুত বা প্রকাশিত—এমন দাবি করে না। প্রকাশের আগে নির্দিষ্ট রিলিজ কমিট, সক্রিয় API রুট, ব্যবহারকারীর অনুমতি এবং হোস্টিং/তথ্য ব্যবস্থাপনা যাচাই করুন। বাস্তব রিলিজে সমর্থিত নয় এমন বাক্য বাদ দিন বা সীমাবদ্ধতা স্পষ্ট করুন।

### ট্রায়াল ইন্টারফেসে দেখানো সম্ভাব্য সুবিধা

- নমুনা ক্লায়েন্ট, বিষয়, মামলা, আদেশ, কাজ, নথি, ফাইল, ছুটি, নোটিফিকেশন ও দলের তথ্যসহ স্থানীয় চেম্বার ডেমো ওয়ার্কস্পেস দেখা।
- ট্রায়াল UI-তে দৈনিক কাজ, শুনানির তারিখ, মামলার বিবরণ, ক্লায়েন্ট তথ্য এবং ফাইল/checklist-সংক্রান্ত তথ্য দেখা।
- প্রিন্টযোগ্য ভিউ ব্যবহার এবং থিম/ভাষার মতো ডেমো পছন্দ স্থানীয়ভাবে রাখা।
- Connect API ব্যবস্থা ব্রাউজারে দেওয়া bearer token ও workspace UUID ব্যবহার করে /v1/legal থেকে ক্লায়েন্ট, মামলা, বিষয় ও আদেশ আনতে পারে।
- ব্যাকএন্ড রেফারেন্স নথিতে মামলা/ক্লায়েন্ট বোর্ড, ডায়েরি, বিষয়/মামলা, conflict search, checklist, handler, reminder, notification draft, case timeline, history, report, billing ও cause-list review-এর API রুট বর্ণিত আছে।

### পরিদর্শিত বেসলাইনের গুরুত্বপূর্ণ সীমাবদ্ধতা

- ট্রায়াল UI-এর প্রধান ওয়ার্কস্পেস mindlegal localStorage থেকে শুরু হয় এবং না থাকলে নমুনা ডেটা তৈরি করে। এটি নিজে উৎপাদন ব্যবস্থার tenant/auth সুরক্ষা নয়।
- বর্তমান Connect API কোড শুধু ক্লায়েন্ট, মামলা, বিষয় ও আদেশ আনে এবং ব্রাউজারের স্থানীয় ওয়ার্কস্পেসে লেখে। সব পৃষ্ঠার API-ভিত্তিক পড়া/লেখা বা ডেটা স্থানান্তর এর দ্বারা প্রমাণিত হয় না।
- কাজ, ছুটি, কার্যকলাপের কিছু অংশ, ফাইল/নথি এবং দল-সংক্রান্ত UI-এর জন্য আলাদা ম্যাপিং বা যাচাই করা রুট দরকার; নথিভুক্ত নয় এমন API পথ ধরে নেওয়া যাবে না।
- API নথি নিজেকে রেফারেন্স হিসেবে চিহ্নিত করে এবং চালু build-এর সঙ্গে যাচাই করতে বলে। উৎপাদন রুট, পরিচয়-সেশন, প্রবেশাধিকার ও migration নিশ্চিত করতে হবে।
- নোটিফিকেশন খসড়া বা ম্যানুয়াল পাঠানোর লিংক তৈরি হতে পারে; এই রিলিজ-নোটে WhatsApp/SMS/email স্বয়ংক্রিয়ভাবে পাঠানোর প্রতিশ্রুতি নেই।
- স্থানীয় ট্রায়াল ডেটা, UI বোতাম বা রিপোর্ট আইনি নথির নির্ভুলতা, আদালতের হালনাগাদ তথ্য, সময়সীমা, মামলার ফল, সেবা সচলতা বা তথ্য পুনরুদ্ধারের নিশ্চয়তা দেয় না।

### বাস্তব চেম্বার তথ্য ব্যবহারের আগে

পরিচয় ও workspace যাচাই, runtime role দিয়ে RLS পরীক্ষা, ফি গোপনীয়তা, backup/restore মহড়া, ব্যক্তিগত ফাইল প্রবেশাধিকার, সংরক্ষণ/মুছে ফেলার শর্ত, import reconciliation এবং মানব-পর্যালোচিত pilot agreement সম্পন্ন করুন। আলাদা অনুমোদন না হওয়া পর্যন্ত messaging provider dry-run-এ রাখুন। কোনো আদালতের সঙ্গে সংযুক্তি বা আইনি পরামর্শের দাবি করা হচ্ছে না।

## Publication checklist

- [ ] Release owner compares every statement with tagged/committed release and deployed environment.
- [ ] API connect scope and actual auth flow match the notes.
- [ ] Features shown only in local demo are labeled as demo, not live service.
- [ ] English and Bangla are reviewed for factual equivalence by a fluent advocate/editor.
- [ ] Accessibility, export, privacy and fee visibility claims have evidence.
- [ ] Known limitations, support contact, version date and upgrade/rollback instructions are added.
- [ ] Remove “candidate” language only after the owner formally approves the release.

**Unverified:** v1.0 tag/date, deployed build, production auth, route wiring, database/backup state, feature entitlements, localization review, hosting uptime and all customer usage/results.