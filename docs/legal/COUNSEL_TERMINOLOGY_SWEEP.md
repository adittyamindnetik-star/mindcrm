# Counsel terminology sweep specification

## Decision and scope

Use **Case counsel** for the advocate professionally responsible for a case. Use **Assigned member** when the record can identify a clerk, junior or other non-advocate. Confirm the chamber's role model before replacing the existing label. Counsel is a display term and grants no permission or professional status.

The companion [inventory](counsel-terminology-inventory.json) records lexical candidates at base eafe05f across Markdown under docs and backend, trial HTML/JS, legal HTML templates and both i18n dictionaries. Lines and excerpts locate the original text. It includes technical and unrelated matches for review. It is not a bulk replacement list. Historical handovers and generated artifacts retain their original meaning.

## Display map

| Existing English | Proposed English | Proposed Bangla | Review |
| --- | --- | --- | --- |
| Handler | Case counsel | মামলার দায়িত্বপ্রাপ্ত আইনজীবী | Only when the assigned person is an advocate |
| Assigned handler | Assigned member | দায়িত্বপ্রাপ্ত সদস্য | Mixed-role assignment |
| Handler name | Counsel name | আইনজীবীর নাম | Advocate-only context |
| All handlers | All counsel | সকল দায়িত্বপ্রাপ্ত আইনজীবী | Use All assigned members for mixed roles |
| No handler assigned | No counsel assigned | দায়িত্বপ্রাপ্ত আইনজীবী নির্ধারিত নেই | Check role first |
| Handler workload | Counsel workload | আইনজীবীদের কাজের হিসাব | Include unassigned bucket |
| Handler productivity | Counsel workload metrics | আইনজীবীদের কাজের পরিসংখ্যান | Avoid implying quality or performance |
| Change handler | Reassign counsel | দায়িত্বপ্রাপ্ত আইনজীবী পরিবর্তন | Explicit handover action |
| Take charge | Take charge | দায়িত্ব গ্রহণ | Keep action distinct from role label |
| Handover | Counsel handover | আইনজীবীর দায়িত্ব হস্তান্তর | Record reason and actor |
| Current handler: {{handler_name}} | Current counsel: {{handler_name}} | বর্তমান আইনজীবী: {{handler_name}} | Preserve placeholder exactly |

Bangla wording is draft for advocate review. Use the existing approved client-facing vocabulary where available. Do not replace general references to HTTP handlers, request handlers, notification handlers, or the person responsible for a non-legal task.

## Implementation handoff

1. Review each inventory candidate in context. Classify advocate-only, mixed-role, technical, historical or unrelated.
2. Update visible labels, accessible names, search hints, empty states, tooltips, print templates, notifications and report headings together in English and Bangla. Review both i18n dictionaries and the inline language map.
3. Keep API paths, `handler_id`, `handler_name`, `handler_workload`, `responsible_id`, database views and template placeholders stable. Update descriptive API prose while preserving exact code examples.
4. Update current manuals, help articles, onboarding and training. Add an explanatory note to historical documents when needed. Preserve actual audit event text.
5. Verify placeholder parity, role-specific wording, search compatibility, layout and permission checks. Ask an advocate and a Bangla reviewer to approve before rollout.

## Acceptance

Search the inventory and source again after implementation. Every remaining visible occurrence has a recorded reason. Test case drawers, One View, diary, reports, notifications, print and screen-reader labels in both languages. A mixed-role account must never be presented as a licensed advocate solely because it has an assignment.

This phase changes specifications only. No UI, API, translation source or historical record has been edited.
