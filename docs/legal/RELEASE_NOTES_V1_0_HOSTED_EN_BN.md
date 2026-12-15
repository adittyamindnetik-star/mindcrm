# MindCRM Legal v1.0 · hosted release notes draft

Release candidate notes for the hosted configuration. Deployment status and availability must be confirmed by the release owner. This document does not indicate a production launch.

## English

### Chamber workflows

- One View brings the case register, client, assigned member, next hearing, file location, checklist and next action into a shared view.
- The court diary and case records support hearing review. Cause-list matching depends on source availability and the chamber's review.
- Matters support intake and conflict checks. Case activity and handover records help authorized staff review changes.
- Fee quotations, invoices and partial cash, bank or cheque payments use permission-controlled billing workflows.
- Reminder drafts support English and Bangla. Review the recipient and content before using an approved sending channel.
- Reports provide filtered views for authorized users. Confirm the scope and fee visibility before sharing.

### Hosted setup

The runbook covers Render with a PostgreSQL database and Supabase Auth. Supabase Postgres and Neon are alternative database targets subject to compatibility testing. Confirm the deployed commit, health, configuration and authenticated legal smoke checks in the target environment.

### Known limits

Portal gateways, expanded HR and payroll, calendar sync, client expenses and AI summaries have design and review material. Their availability requires separate implementation and approval. No live gateway or AI service is enabled by these notes. Verify backups, RLS and fee privacy before handling real chamber data.

## বাংলা

### চেম্বারের কাজ

- One View-এ মামলা, মক্কেল, দায়িত্বপ্রাপ্ত সদস্য, পরবর্তী শুনানি, ফাইলের অবস্থান, নথির তালিকা ও পরবর্তী কাজ দেখা যায়।
- আদালতের ডায়েরি ও মামলার রেকর্ড শুনানি পর্যালোচনায় সহায়তা করে। কার্যতালিকা মেলানো উৎসের প্রাপ্যতা ও চেম্বারের যাচাইয়ের ওপর নির্ভর করে।
- নতুন বিষয় গ্রহণ ও স্বার্থের সংঘাত যাচাই করা যায়। কার্যক্রম ও হস্তান্তরের রেকর্ড অনুমোদিত কর্মীরা পর্যালোচনা করতে পারেন।
- অনুমতি অনুযায়ী ফি কোটেশন, ইনভয়েস এবং নগদ, ব্যাংক বা চেকে আংশিক পরিশোধের হিসাব রাখা যায়।
- ইংরেজি ও বাংলায় রিমাইন্ডারের খসড়া তৈরি করা যায়। অনুমোদিত মাধ্যমে পাঠানোর আগে প্রাপক ও বার্তা যাচাই করুন।
- অনুমোদিত ব্যবহারকারীরা ফিল্টার দিয়ে প্রতিবেদন দেখতে পারেন। শেয়ারের আগে পরিসর ও ফি দেখার অনুমতি যাচাই করুন।

### হোস্টেড সেটআপ

রানবুকে Render, PostgreSQL ও Supabase Auth ব্যবহারের নির্দেশনা আছে। Supabase Postgres ও Neon বিকল্প ডেটাবেস, যার জন্য সামঞ্জস্য পরীক্ষা প্রয়োজন। লক্ষ্য পরিবেশে কমিট, স্বাস্থ্য, কনফিগারেশন ও লগইনসহ লিগ্যাল পরীক্ষা যাচাই করুন।

### সীমাবদ্ধতা

পোর্টাল গেটওয়ে, বর্ধিত HR ও বেতন, ক্যালেন্ডার সিঙ্ক, মক্কেলের খরচ ও AI সারাংশের নকশা এবং পর্যালোচনার উপকরণ আছে। চালুর জন্য পৃথক বাস্তবায়ন ও অনুমোদন প্রয়োজন। বাস্তব তথ্য ব্যবহারের আগে ব্যাকআপ, RLS ও ফি দেখার অনুমতি যাচাই করুন।

## Release owner checklist

Record {{release_sha}}, {{environment}}, {{verification_date}}, {{reviewer}} and {{known_issues}}. Publish only after verifying the integrated build and approving the release wording. Bangla copy requires advocate review.
