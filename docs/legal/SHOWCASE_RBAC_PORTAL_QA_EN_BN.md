# Showcase Q&A · access and client dashboard

Use these answers with a verified staging build. State which features are available in the exact release. Do not show real client records, tokens or credentials.

## Who can see the whole chamber? / পুরো চেম্বারের তথ্য কে দেখতে পারেন?

EN — Access depends on workspace membership and permissions. Admin currently bypasses permission checks. Legal read access can cover all legal records in the workspace. Matter-specific access needs separate implementation and testing.

BN — ওয়ার্কস্পেস সদস্যতা ও অনুমতির ওপর প্রবেশাধিকার নির্ভর করে। বর্তমান Admin অনুমতি যাচাই এড়িয়ে যেতে পারেন। লিগ্যাল রিড অনুমতিতে পুরো ওয়ার্কস্পেসের রেকর্ড দেখা যেতে পারে। নির্দিষ্ট মামলার সীমার জন্য পৃথক বাস্তবায়ন ও পরীক্ষা প্রয়োজন।

## Can a junior see fees? / জুনিয়র কি ফি দেখতে পারেন?

EN — Fee access has a separate legal:fees permission. Review actual grants and test the board, reports, notifications and portal with a restricted account. We cannot confirm complete fee privacy from the role name alone.

BN — ফি দেখার জন্য আলাদা legal:fees অনুমতি আছে। প্রকৃত অনুমতি দেখে সীমিত অ্যাকাউন্ট দিয়ে বোর্ড, রিপোর্ট, বার্তা ও পোর্টাল পরীক্ষা করুন। শুধু ভূমিকার নাম থেকে সম্পূর্ণ গোপনীয়তা নিশ্চিত করা যায় না।

## How are members invited? / সদস্যকে কীভাবে আমন্ত্রণ জানাই?

EN — An authorized Admin can create an invitation when the feature is enabled. The invited person must use the confirmed email and claim the invitation. Check expiry, role and audit evidence. Admin invitations are restricted.

BN — সুবিধাটি চালু থাকলে অনুমোদিত Admin আমন্ত্রণ তৈরি করতে পারেন। আমন্ত্রিত ব্যক্তিকে নিশ্চিত ইমেইল দিয়ে আমন্ত্রণ গ্রহণ করতে হবে। মেয়াদ, ভূমিকা ও অডিট যাচাই করুন। Admin ভূমিকার আমন্ত্রণ সীমিত।

## Can clients see all documents? / মক্কেল কি সব নথি দেখতে পারেন?

EN — The existing portal view returns selected case status, dates and fee due for cases marked for client sharing. The expanded document dashboard is a proposal requiring separate controls and testing. Confirm the actual link scope before sharing.

BN — বর্তমান পোর্টালে মক্কেলের জন্য চিহ্নিত মামলার অবস্থা, তারিখ ও বকেয়া ফি দেখা যেতে পারে। বর্ধিত নথি ড্যাশবোর্ডের জন্য পৃথক নিয়ন্ত্রণ ও পরীক্ষা প্রয়োজন। শেয়ারের আগে লিংকের পরিসর যাচাই করুন।

## What if a link is lost? / লিংক হারালে কী করব?

EN — Ask the chamber to revoke the link and review access. Existing links can have no expiry, so check configuration and test revocation before the pilot. Do not forward the link in support messages.

BN — চেম্বারকে লিংক বাতিল ও প্রবেশের ইতিহাস যাচাই করতে বলুন। বর্তমান লিংকে মেয়াদ না-ও থাকতে পারে। পাইলটের আগে সেটিং ও বাতিল পরীক্ষা করুন। সহায়তার বার্তায় লিংক পাঠাবেন না।

## Can clients pay online? / মক্কেল কি অনলাইনে পরিশোধ করতে পারেন?

EN — Gateway integration is a proposal pending provider approval and sandbox verification. Existing chamber payment records use cash, bank or cheque. Confirm the available process with the owner.

BN — গেটওয়ে সংযোগের জন্য প্রদানকারীর অনুমোদন ও স্যান্ডবক্স পরীক্ষা বাকি। বর্তমান চেম্বার পেমেন্ট রেকর্ডে নগদ, ব্যাংক বা চেক ব্যবহার হয়। মালিকের সঙ্গে উপলব্ধ পদ্ধতি যাচাই করুন।

## Presenter follow-up

Record unanswered questions without client details. Assign a reviewer and response date. Refer to the [RBAC design](RBAC_DESIGN_EN_BN.md) and [portal security tests](CLIENT_DASHBOARD_SECURITY_TEST_SPEC.md) for evidence requirements.
