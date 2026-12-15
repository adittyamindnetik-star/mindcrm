# Legal RBAC design · English and বাংলা

Proposed chamber role bundles. Review with the workspace owner and security lead before applying. Role names are display labels and do not establish professional qualifications. Do not change permissions through this document.

## Current enforcement

Authentication and active workspace membership are checked in db.ts. The Admin role bypasses permission checks. Legal routes use legal:read, legal:write and legal:fees. The legal allow helper requires all scope; own/team labels do not establish case-level legal access. Migration 032 grants legal read/write to Member in existing workspaces and withholds fees. Review actual role grants for each workspace.

The admin permission registry must be checked before provisioning custom legal bundles. At this snapshot admin.ts builds its selectable list from resources and explicit names, with no explicit legal permission names. Verify whether the intended legal permissions can be assigned through the supported interface. Do not assume the UI can assign them. Existing broad Member access and Admin bypass need explicit review.

## Proposed permission matrix

R = legal:read, W = legal:write, F = legal:fees. A = all scope. Audit access is separate. A dash means no grant. These are candidate bundles, subject to server support and approval.

| Role · ভূমিকা | R | W | F | Administration and audit · প্রশাসন ও অডিট |
| --- | --- | --- | --- | --- |
| Workspace Admin · ওয়ার্কস্পেস প্রশাসক | All | All | All via bypass | Manage members and roles. Restrict to trusted administrators |
| Counsel · দায়িত্বপ্রাপ্ত আইনজীবী | All | All | — | No member administration |
| Junior · জুনিয়র | All | All | — | No member administration |
| Clerk · কেরানি | All | All | — | Review broad write access before approval |
| Finance · হিসাব কর্মকর্তা | All | — | All | Billing writes may also require legal:write and commercial permissions |
| Audit reviewer · নিরীক্ষক | All | — | — | Consider audit:read only after reviewing its workspace-wide exposure |

## Boundaries

- These legal grants can expose all legal records in the workspace. For matter-specific access, implement and test server-side case ACLs first. Do not rely on hidden buttons or labels.
- Fee access is separate from ordinary legal reads. Review notification templates, exports, portal views and reports for indirect fee disclosure.
- Separate role administration, fee approval and routine entry where staffing permits. Require owner approval for privilege changes. Revoke access on departure and review grants periodically.
- Invitation creation and revocation require Admin. Invitations cannot assign Admin. Check the role at claim time and review changes to the role after invitation creation.

## বাংলা

এই তালিকা প্রস্তাবিত ভূমিকা নির্ধারণের জন্য। বর্তমান API-তে Admin অনুমতি যাচাই এড়িয়ে যেতে পারে। লিগ্যাল অনুমতি পুরো ওয়ার্কস্পেসে প্রযোজ্য হতে পারে। নিজস্ব মামলা বা দলের ভিত্তিতে সীমা কার্যকর আছে ধরে নেবেন না। ফি দেখার অনুমতি আলাদাভাবে অনুমোদন করুন। কর্মী বদলালে প্রবেশাধিকার প্রত্যাহার ও অডিট যাচাই করুন।

## Acceptance

Test with separate fictional users and two workspaces. Verify denied writes, fee redaction, revoked membership, role changes and invitation claim. Test every route including exports and notifications. Record actual grants and exceptions before pilot approval.

## বাংলা অনুমতি তালিকা

এটি প্রস্তাবিত তালিকা। অনুমোদনের আগে বর্তমান API ও প্রকৃত ভূমিকার অনুমতি যাচাই করুন। পূর্ণ অর্থ হলো পুরো ওয়ার্কস্পেসে অনুমতি। ড্যাশ মানে প্রস্তাবিত অনুমতি নেই।

| ভূমিকা | legal:read | legal:write | legal:fees | প্রশাসন ও নিরীক্ষা |
| --- | --- | --- | --- | --- |
| ওয়ার্কস্পেস প্রশাসক | পূর্ণ | পূর্ণ | Admin ব্যতিক্রমের মাধ্যমে | সদস্য ও ভূমিকা পরিচালনা |
| দায়িত্বপ্রাপ্ত আইনজীবী | পূর্ণ | পূর্ণ | — | সদস্য পরিচালনা নয় |
| জুনিয়র | পূর্ণ | পূর্ণ | — | সদস্য পরিচালনা নয় |
| কেরানি | পূর্ণ | পূর্ণ | — | বিস্তৃত লেখার অনুমতি পৃথকভাবে পর্যালোচনা করুন |
| হিসাব কর্মকর্তা | পূর্ণ | — | পূর্ণ | বিল লেখার জন্য অতিরিক্ত অনুমতি লাগতে পারে |
| নিরীক্ষক | পূর্ণ | — | — | audit:read দেওয়ার আগে পরিসর পর্যালোচনা করুন |

বর্তমান legal অনুমতি মামলা অনুযায়ী সীমিত বলে ধরে নেবেন না। কেরানি ও জুনিয়রের জন্য পূর্ণ লেখার অনুমতি বেশি বিস্তৃত হলে তা দেবেন না। ভূমিকা অনুযায়ী পরীক্ষা, অনুমোদন ও পুনঃপর্যালোচনা করুন।
