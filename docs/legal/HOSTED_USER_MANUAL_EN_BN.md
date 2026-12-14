# MindCRM Legal hosted user guide / MindCRM Legal হোস্টেড ব্যবহার নির্দেশিকা

**Status / অবস্থা:** Operator guide for a hosted deployment. The supplied repository branch adds an isolated sign-in page, API client, import preview and smoke checks; it does not wire the protected `legal.html` UI to the hosted API. Confirm which screens and actions are enabled in your deployment before using this guide as a live workflow. / এটি হোস্টেড স্থাপনার জন্য নির্দেশিকা। এই শাখায় আলাদা সাইন-ইন পৃষ্ঠা, API client, import preview ও smoke check যোগ হয়েছে; সুরক্ষিত `legal.html`-কে hosted API-তে যুক্ত করা হয়নি। ব্যবহারের আগে আপনার স্থাপনায় কোন স্ক্রিন ও কাজ চালু আছে তা নিশ্চিত করুন।

## English

### 1. Sign in and choose a workspace
Open the chamber's approved HTTPS address. Enter your account email and password. Select only a workspace for which the administrator has granted access. Your displayed role comes from the membership resolver; it is informational, while the server enforces permissions. Sign out on shared devices. When the session expires, sign in again. Never share passwords, access tokens or one-time links.

### 2. Find a client or case
Use the configured client/case search or board. Confirm the client identity and case number, court and year before changing a record. Use the case handler shown by the chamber as the person responsible for next action; contact the owner if the assignment is unclear. The server may paginate results, so use search/filters rather than assuming one screen contains every record.

### 3. Diary and hearing preparation
Review today's diary and upcoming dates. Confirm the court, courtroom/bench label and purpose against the official cause list or court record. Treat a fetched cause-list entry as a suggestion until an authorized person confirms it. Check the case file, deadlines and document checklist before the hearing. Record the result and next step only after the responsible advocate verifies the order.

### 4. Client file, documents and checklist
Open the authorized client/case page, then review attached metadata and checklist items. A file/locker reference is a location aid; it does not establish that the paper original is present. Record missing papers accurately and request them through an approved channel. Do not upload identity documents or sensitive evidence unless the workspace has an approved access and retention policy.

### 5. Fees and payments
Only users with fee permission should see quotations, invoices, outstanding balances or receipts. Confirm the client, case, currency, amount and due date before issuing a document. Record actual receipt only after funds are confirmed. Available chamber methods are **cash, bank and cheque**. Enter a reference for bank/cheque where the chamber's process requires one. Partial payment does not mean the invoice is fully paid. Reconcile receipts against the chamber's accounting records; ask the owner to correct reversals or allocation errors.

### 6. Reminders and notifications
Check consent, recipient number/address, language, date/time and message content before preparing a reminder. A draft or queued notification is not proof of sending or delivery. Use only channels configured and approved for the workspace. Do not send confidential case details in a reminder. Record delivery failure and follow the chamber's alternate contact process.

### 7. Reports and history
Choose a report period and filters that match the question. Check that the current user has permission to view fee data before exporting. Verify totals against the underlying case/invoice records. Client history and activity notes are sensitive; access them only for chamber work and avoid putting passwords, credentials or unnecessary personal data in notes.

### 8. Import a local backup
First export and safely preserve the original `mindlegal` JSON backup. Generate a preview with:
`node backend/scripts/import-legal-backup.cjs backup.json preview.json`.
Review counts, missing fields, duplicate flags and unsupported collections. Match cases using court, case type, number and year; a client name match alone is not identity verification. Resolve each ambiguous match with the workspace owner. The preview CLI makes no API writes. The library importer only writes after explicit confirmation and still cannot guarantee a multi-row transaction. Import a small batch, reconcile counts, and preserve a record of decisions. Tasks, holidays and team data are reported as local-only in this version.

### 9. Privacy and help
Lock your device when away. Do not export fee data to personal storage. Report suspected wrong-workspace access, lost devices, unexpected session activity or misdirected reminders to the chamber owner immediately. Record only the information necessary for legal work. Ask the administrator to revoke access when a staff member leaves.

### Known deployment checks
- The hosted UI/API wiring and the workspace resolver are deployment-specific and must be confirmed.
- The user interface must not be treated as the permission boundary; API authorization is authoritative.
- Reminder delivery providers, supported channels, portal links, retention periods, backups and support contacts vary by deployment.
- No hosted URL or live deployment was supplied for this guide.

## বাংলা

### ১. সাইন-ইন ও ওয়ার্কস্পেস নির্বাচন
চেম্বারের অনুমোদিত HTTPS ঠিকানা খুলুন। অ্যাকাউন্টের ইমেইল ও পাসওয়ার্ড দিন। প্রশাসক যে ওয়ার্কস্পেসে প্রবেশাধিকার দিয়েছেন শুধু সেটিই নির্বাচন করুন। প্রদর্শিত ভূমিকা সদস্যপদ যাচাইকারী উৎস থেকে আসে; এটি তথ্যের জন্য, অনুমতির চূড়ান্ত সিদ্ধান্ত সার্ভার দেয়। অন্যের ডিভাইসে কাজ শেষে সাইন-আউট করুন। সেশন মেয়াদ শেষ হলে আবার সাইন-ইন করুন। পাসওয়ার্ড, access token বা একবার ব্যবহারযোগ্য লিংক কাউকে দেবেন না।

### ২. ক্লায়েন্ট বা মামলা খোঁজা
চালু থাকা ক্লায়েন্ট/মামলা অনুসন্ধান বা বোর্ড ব্যবহার করুন। তথ্য বদলানোর আগে ক্লায়েন্টের পরিচয় এবং মামলার নম্বর, আদালত ও সাল মিলিয়ে নিন। পরবর্তী কাজের দায়িত্ব চেম্বারে দেখানো মামলা-দায়িত্বপ্রাপ্ত ব্যক্তির। দায়িত্ব স্পষ্ট না হলে মালিক/প্রধান আইনজীবীর সঙ্গে নিশ্চিত করুন। তালিকা একাধিক পাতায় থাকতে পারে; একটি স্ক্রিনে সব রেকর্ড আছে ধরে নেবেন না।

### ৩. ডায়েরি ও শুনানির প্রস্তুতি
আজকের ডায়েরি ও আসন্ন তারিখ দেখুন। আদালত, কোর্টরুম/বেঞ্চের নাম এবং শুনানির উদ্দেশ্য সরকারি cause list বা আদালতের নথির সঙ্গে মিলিয়ে নিন। অনুমোদিত ব্যক্তি নিশ্চিত না করা পর্যন্ত সংগ্রহ করা cause-list তথ্যকে প্রাথমিক তথ্য হিসেবে ধরুন। শুনানির আগে মামলা-ফাইল, সময়সীমা ও কাগজপত্রের checklist দেখুন। দায়িত্বপ্রাপ্ত আইনজীবী আদেশ যাচাই করার পরেই ফলাফল ও পরবর্তী পদক্ষেপ লিখুন।

### ৪. ক্লায়েন্ট ফাইল, নথি ও checklist
অনুমোদিত ক্লায়েন্ট/মামলার পৃষ্ঠা খুলে সংযুক্ত নথির তথ্য ও checklist দেখুন। ফাইল/লকারের উল্লেখ কেবল কাগজ কোথায় রাখা হয়েছে তা খুঁজতে সাহায্য করে; এতে মূল কাগজ সেখানে আছে প্রমাণ হয় না। অনুপস্থিত কাগজের তথ্য সঠিকভাবে লিখুন এবং অনুমোদিত মাধ্যমে তা চান। ওয়ার্কস্পেসে প্রবেশাধিকার ও সংরক্ষণ নীতি অনুমোদিত না থাকলে পরিচয়পত্র বা সংবেদনশীল প্রমাণ আপলোড করবেন না।

### ৫. ফি ও পেমেন্ট
ফি দেখার অনুমতিপ্রাপ্ত ব্যবহারকারীরাই quotation, invoice, বকেয়া বা receipt দেখবেন। নথি দেওয়ার আগে ক্লায়েন্ট, মামলা, মুদ্রা, পরিমাণ ও পরিশোধের তারিখ যাচাই করুন। টাকা পাওয়া নিশ্চিত হওয়ার পরেই receipt লিখুন। চেম্বারে ব্যবহৃত পদ্ধতি: **নগদ, ব্যাংক ও চেক**। চেম্বারের নিয়মে দরকার হলে ব্যাংক/চেকের রেফারেন্স লিখুন। আংশিক পেমেন্ট মানে invoice সম্পূর্ণ পরিশোধ নয়। হিসাবের নথির সঙ্গে receipt মিলিয়ে নিন; ফেরত/বাতিল বা বরাদ্দে ভুল থাকলে মালিককে জানান।

### ৬. রিমাইন্ডার ও নোটিফিকেশন
রিমাইন্ডার তৈরির আগে সম্মতি, প্রাপকের নম্বর/ঠিকানা, ভাষা, তারিখ/সময় ও বার্তার লেখা যাচাই করুন। draft বা queued অবস্থা পাঠানো বা পৌঁছানোর প্রমাণ নয়। ওয়ার্কস্পেসে অনুমোদিত ও চালু থাকা মাধ্যমই ব্যবহার করুন। রিমাইন্ডারে মামলার গোপন তথ্য লিখবেন না। পাঠানো ব্যর্থ হলে তা নথিবদ্ধ করে চেম্বারের বিকল্প যোগাযোগ পদ্ধতি অনুসরণ করুন।

### ৭. রিপোর্ট ও ইতিহাস
প্রশ্নের সঙ্গে মিল রেখে রিপোর্টের সময়সীমা ও filter নির্বাচন করুন। ফি-সংক্রান্ত তথ্য export করার আগে ব্যবহারকারীর অনুমতি আছে কি না নিশ্চিত করুন। মোট হিসাব মূল মামলা ও invoice-এর সঙ্গে মিলিয়ে নিন। ক্লায়েন্টের ইতিহাস ও activity note সংবেদনশীল; শুধু চেম্বারের কাজে দেখুন এবং নোটে পাসওয়ার্ড, পরিচয়-তথ্য বা অপ্রয়োজনীয় ব্যক্তিগত তথ্য লিখবেন না।

### ৮. স্থানীয় backup import
প্রথমে মূল `mindlegal` JSON backup export করে নিরাপদে সংরক্ষণ করুন। preview তৈরি করুন:
`node backend/scripts/import-legal-backup.cjs backup.json preview.json`
মোট সংখ্যা, অনুপস্থিত field, duplicate চিহ্ন ও সমর্থিত নয় এমন collection পর্যালোচনা করুন। আদালত, মামলার ধরন, নম্বর ও সাল দিয়ে মামলা মিলিয়ে দেখুন; শুধু ক্লায়েন্টের নাম পরিচয় যাচাই নয়। দ্ব্যর্থক মিলের সিদ্ধান্ত ওয়ার্কস্পেসের মালিকের সঙ্গে নিন। CLI preview কোনো API write করে না। লাইব্রেরি importer-এ স্পষ্ট অনুমতি দিলেও একাধিক row একসঙ্গে সফল হবে এমন নিশ্চয়তা নেই। ছোট batch দিয়ে শুরু করে সংখ্যা মিলিয়ে সিদ্ধান্তের রেকর্ড রাখুন। এই সংস্করণে task, holiday ও team তথ্য local-only হিসেবে দেখানো হয়।

### ৯. গোপনীয়তা ও সহায়তা
ডিভাইস ছেড়ে গেলে lock করুন। ফি-সংক্রান্ত তথ্য ব্যক্তিগত storage-এ export করবেন না। ভুল ওয়ার্কস্পেসে প্রবেশ, ডিভাইস হারানো, অস্বাভাবিক session activity বা ভুল প্রাপকের কাছে reminder গেলে সঙ্গে সঙ্গে চেম্বার মালিককে জানান। আইনি কাজের জন্য যতটুকু দরকার ততটুকু তথ্যই লিখুন। কোনো কর্মী চলে গেলে প্রশাসককে তার প্রবেশাধিকার প্রত্যাহার করতে বলুন।

### স্থাপনা সম্পর্কে যাচাইযোগ্য বিষয়
- Hosted UI/API সংযোগ এবং workspace resolver প্রতিটি স্থাপনার জন্য আলাদা; চালু আছে কি না নিশ্চিত করুন।
- UI-তে বোতাম লুকানোই অনুমতি নিয়ন্ত্রণ নয়; API-এর authorization-ই চূড়ান্ত।
- Reminder provider, অনুমোদিত মাধ্যম, portal link, retention, backup ও support contact স্থাপনাভেদে বদলায়।
- এই নির্দেশিকার জন্য কোনো hosted URL বা live deployment দেওয়া হয়নি।

**বাংলা পরিভাষা:** এই বাংলা পাঠটি প্রাথমিক অনুবাদ; বাংলাদেশি আইনজীবী/সম্পাদক দিয়ে ব্যবহারের আগে পরিভাষা পর্যালোচনা করান।
