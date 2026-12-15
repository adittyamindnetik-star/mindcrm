# Support SLA and escalation templates

Draft operating templates. The chamber and support owner must agree coverage, channels and response targets in writing. No service commitment is created by this document.

## SLA worksheet

| Field | Agreed value |
| --- | --- |
| Support hours and time zone | {{hours_timezone}} |
| Intake channel and owner | {{channel_owner}} |
| Priority response targets | {{targets_by_priority}} |
| Update cadence | {{update_cadence}} |
| Escalation contacts | {{primary_backup_contacts}} |
| Exclusions and review date | {{exclusions_review}} |

## Triage

| Priority | Example | Route |
| --- | --- | --- |
| P1 | Suspected data disclosure, tenant isolation failure or unavailable service | Escalate immediately to incident owner and security lead |
| P2 | Core legal workflow blocked with no safe workaround | Assign engineering owner and assess affected scope |
| P3 | Degraded workflow with safe workaround | Record workaround and review in support queue |
| P4 | Question, documentation issue or enhancement | Route to support or product backlog |

These are proposed classifications. Measure response from receipt according to the agreed coverage rules. Track acknowledgment and resolution separately. Treat suspected exposure as a security incident even if only one user reports it.

## Ticket template

Ticket {{ticket_id}} · received {{time_timezone}} · priority {{priority}}
Environment and release {{environment_sha}}
Affected workflow and scope {{workflow_scope}}
Redacted reproduction {{steps}}
Request IDs {{request_ids}}
Owner / next update {{owner_update}}

Do not include client documents, credentials, fee details or raw portal links. Use the restricted incident channel for sensitive evidence.

## Escalation message

Subject: {{priority}} incident {{ticket_id}}
Observed impact: {{impact}}
First observed: {{time_timezone}}
Containment taken: {{actions}}
Decision needed: {{decision}}
Next update: {{time_timezone}}

BN: বিষয় {{priority}} ঘটনা {{ticket_id}}। প্রভাব {{impact}}। প্রথম দেখা {{time_timezone}}। গৃহীত ব্যবস্থা {{actions}}। প্রয়োজনীয় সিদ্ধান্ত {{decision}}। পরবর্তী আপডেট {{time_timezone}}।

## Customer update

We are investigating {{approved_impact_description}}. The next update is planned for {{time_timezone}}. Please use {{approved_contact}} for assistance.

BN: আমরা {{approved_impact_description}} যাচাই করছি। পরবর্তী আপডেট {{time_timezone}}-এ দেওয়ার পরিকল্পনা আছে। সহায়তার জন্য {{approved_contact}}-এ যোগাযোগ করুন।

## Closure

Record verified recovery, affected scope, resolution, follow-up owner and review date. Obtain approval before communicating sensitive incident details. Review missed targets and update the playbook.
