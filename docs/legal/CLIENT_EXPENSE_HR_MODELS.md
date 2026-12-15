# Client expenses and HR data model specification

Draft for chamber, payroll and counsel review. These are proposed models, not deployed tables or API contracts. Keep client disbursements separate from chamber operating expenses, professional fees and payroll.

## Client expense register

| Record | Proposed fields | Rules |
| --- | --- | --- |
| Expense | tenant_id, id, client_id, case_id nullable, category, incurred_on, description, amount_paisa, currency, paid_by, payment_method, receipt_ref, status, version | BDT amounts as integer poisha, positive; cash/bank/cheque only. Case and client must belong to the same tenant and relationship. |
| Evidence | id, expense_id, private_object_key, checksum, uploaded_by, created_at | Private storage and permission check per download. Do not store public URLs. |
| Approval | id, expense_id, actor_id, decision, reason, decided_at, version | Separate submitter and approver where staffing permits. Record exception approval. |
| Recovery | id, expense_id, invoice_id, amount_paisa, idempotency_key, state | Recover only approved amounts; prevent duplicate allocation and recovery above remaining amount. |

States are draft → submitted → approved or rejected. Corrections after approval use a linked reversal and replacement with an audit trail. Track paid and reimbursed separately. An approved expense does not automatically create an invoice. Require explicit finance permission and a reviewed allocation before billing a client. Restrict sensitive narratives and redact logs.

## HR and payroll

| Record | Proposed fields | Rules |
| --- | --- | --- |
| Staff profile | tenant_id, id, member_id nullable, employment_type, start_on, end_on, work_location, classification_review, status | Separate login identity from employment. Limit access to authorized HR staff. |
| Compensation version | staff_id, effective_from, effective_to, base_paisa, components, approved_by, source_ref | No overlapping effective periods. Record approved components and eligibility. |
| Attendance | staff_id, work_date, hours_minutes, overtime_minutes, source, approved_by | Time zone Asia/Dhaka. Preserve original evidence and corrections. |
| Leave policy version | jurisdiction, coverage_class, leave_type, effective_from, entitlement_rule_ref, carry_rule_ref, reviewer | Rules require counsel approval and effective dates. |
| Leave request / ledger | staff_id, type, from_on, to_on, units, status, policy_version, approver, ledger_event | Pending requests do not debit balance. Approvals and reversals post immutable ledger events. |
| Payroll run / line | period, policy_version, staff_id, gross_paisa, deductions_paisa, net_paisa, calculation_snapshot, status | Freeze inputs and rules before approval. Net equals gross less approved deductions. Reconcile separately from payment. |
| Payroll payment | run_line_id, method, amount_paisa, reference, paid_on, idempotency_key | Cash/bank/cheque only. Partial payments and reversals retain references. |

Proposed controls include tenant isolation, HR-only salary access, audit of reads and changes, effective-dated policy approval, decimal-safe arithmetic, and idempotent posting. Treat payroll, bank details and identity documents as restricted. Store only required bank identifiers. Separate preparation, approval and payment release.

## Calculation and acceptance

Use an approved policy snapshot for each run. Compute gross from eligible components and approved attendance. Compute statutory withholding from the applicable reviewed tax rules and deductions from authorized inputs. Reject missing policy versions, overlapping periods and negative net without review. Define rounding at each component and final total in the approved policy. Show calculation explanations and reconcile payment totals to the approved run.

Test mid-period joiners and leavers, unpaid leave, overlapping leave, corrected attendance, retroactive pay, duplicate posting, concurrent approvals, withheld access and reversals. No automatic tax filing or payment is included.
