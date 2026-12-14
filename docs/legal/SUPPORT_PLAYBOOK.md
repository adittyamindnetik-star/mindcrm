# MindCRM Legal support playbook

**Status:** Proposed pilot model. This is not a contractual SLA and does not assert staffed support or an existing public status page. Set coverage, named staff and commitments in the pilot agreement before promising them.

## Support channel and ticket minimum

Offer a chamber-approved support address/form and urgent escalation path. Do not accept client names, case facts, fees, documents, tokens or passwords in tickets. Request workspace ID, affected role, screen/route, approximate Asia/Dhaka time, browser/device, expected vs observed behavior, sanitized request ID and whether others are affected.

For possible data/access incidents, stop routine troubleshooting and follow incident response. Never request shared login or production database dump. Use a synthetic workspace or redact screenshots.

## Proposed pilot response targets

Targets are **planning proposals only**, start during agreed coverage, and mean human acknowledgement/triage—not resolution. Confirm coverage and publish final terms before pilot.

| Priority | Example | Initial response target (proposed) | Triage / escalation |
|---|---|---:|---|
| P1 — Security/privacy or broad outage | Suspected cross-tenant exposure, unauthorized fee visibility, portal token leak, production unavailable to all users | 1 staffed hour | Notify security + chamber owner immediately; contain access/disable affected route or sender; preserve minimal audit evidence. |
| P2 — Critical workflow blocked | Most users cannot open cases/diary or save; report/export compromised | 4 staffed hours | Support lead → application owner; privacy-safe workaround; status update. |
| P3 — Limited impact | One user's access, import preview error, notification draft issue while core service works | 1 business day | Support → module owner; collect sanitized steps and exact role. |
| P4 — How-to / improvement | Training question, wording or feature request | 2 business days | Support → product owner; track without promising a date. |

A Bangladesh pilot could publish Sunday–Thursday business hours in Asia/Dhaka, public holidays and an after-hours P1 path. **Confirm exact hours/staffing with the pilot chamber**; none are promised here.

## Ticket workflow

1. **Acknowledge:** assign ID, priority, owner and next-update time; do not repeat sensitive details.
2. **Scope:** identify tenant, roles, module, start time, last known good state, release and whether data may be exposed/altered.
3. **Contain:** for suspected privacy/access issue, disable the narrowest capability, revoke sessions/tokens if needed and preserve evidence under the incident owner. Do not delete evidence.
4. **Reproduce safely:** use synthetic data and least-privileged account; redact screenshots.
5. **Communicate:** state known impact, workaround and next update. Mark estimates as estimates; never disclose another chamber's data.
6. **Resolve:** record fix/version, correction/restore steps, verification and approver.
7. **Close:** ask requester to confirm; document root cause and follow-up. Schedule a blameless review after P1/P2.

## Escalation

- **Chamber contact:** first-line report; confirms staff impact/client communication.
- **Support lead:** ticket ownership, priority, updates and handoff.
- **Application/operator owner:** deployment, database, jobs, provider and recovery.
- **Security/privacy owner:** suspected access, confidentiality, credentials or retention.
- **External provider:** hosting, identity, email/SMS/WhatsApp; share only necessary redacted evidence.
- **Counsel/chamber principal:** client notification, privilege, professional duties and retention decisions.

If a primary owner misses an agreed P1 response target, page the documented backup. Keep current contacts in a restricted internal sheet, not this public playbook.

## Status page design

Show overall state and separate components for sign-in, application, database, files, notifications and cause-list job. Publish incident start, last/next update, affected component, concise user action and resolution summary. Use plain language and timezone labels; retain maintenance/incident history.

Never expose tenant names, client/case facts, fees, internal hostnames, secrets, exploit details or raw provider payloads. During a suspected privacy incident, publish only generic service status after incident owner/counsel approves wording. Do not mark operational only because the landing page responds.

## P1 incident checklist

- Name incident commander and private coordination channel.
- Capture time, version, request ID and symptom with minimal data.
- Restrict affected user/role/token/provider path; preserve logs and evidence.
- Determine scope with tenant-scoped checks, not broad diagnostic exports.
- Restore from verified backup only with owner approval and recorded plan.
- Security owner/counsel assess notification duties; no blanket legal deadline is asserted.
- Confirm fix with negative access tests and monitor recurrence.
- Record actions, decision owner and unresolved risk.

## Operational indicators

Track ticket count by priority, time-to-acknowledge, time-to-mitigate, reopen rate, recurring error, update timeliness and accidental sensitive-data tickets. Set numerical objectives only after measuring a pilot baseline.

**Unverified:** support staffing/hours/contacts, status-page hosting, provider contracts, response capacity, SLA availability and legal notification duties. This document creates no uptime or customer-support guarantee.