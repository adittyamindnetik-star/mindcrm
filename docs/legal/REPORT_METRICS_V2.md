# Legal report metrics v2

Standalone pure functions are in `backend/src/legal-report-metrics.cjs` and are
not wired to report routes.

| Metric | Definition | Guardrails |
|---|---|---|
| Aging | Outstanding invoice balance grouped by currency and days past due: not due, 1–30, 31–60, 61–90, over 90. | Uses explicit `asOf` and `due_on`; paid, void and zero-balance items are omitted. |
| Handler productivity | Completed due actions ÷ due actions, grouped by handler; assigned cases and raw counts remain visible. | No denominator returns `null`; it is not a quality or performance judgment. |
| Cause-list hit rate | Confirmed matches ÷ cases checked against lists. | “Possible” matches are reported separately and never count as hits. |
| Collection efficiency | Amount received ÷ billed amount, grouped by currency. | Voided/cancelled invoices excluded; zero billed returns `null`. |

Money inputs are decimal strings with up to two fractional digits and are
aggregated in integer minor units. Reports must state the as-of date and
currency. Do not compare handler rates without context, case mix, leave, or
data-quality review. No route or database query is included in this module.
