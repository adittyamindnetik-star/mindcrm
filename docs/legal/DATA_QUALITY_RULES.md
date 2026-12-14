# Chamber data quality rules

`backend/src/legal-data-quality.cjs` provides standalone pure validators; it is
not connected to routes, imports, or forms.

| Field | Rule | Limit |
|---|---|---|
| Bangladesh phone | Normalize Bengali digits and common separators; accept local `01XXXXXXXXX` or international `+8801XXXXXXXXX` shape. | Does not verify carrier assignment, ownership, or reachability. |
| Case number | Unicode letters/numbers with the source reference preserved; reject control/markup characters and overlong input. | No universal court number format is asserted. |
| Date | Real ISO `YYYY-MM-DD`; Bengali digits can be normalized before parsing. | Not a limitation-period or court-deadline calculator. |
| Money | Non-negative decimal string, optional thousands separators, up to two fractional digits. | No currency conversion, fee authorization, or settlement proof. |
| Receipt method | Accept only cash, bank, cheque and their listed Bangla aliases. | Payment status still requires reconciliation and chamber confirmation. |

These checks improve input consistency only. Human review and current source
documents remain necessary; successful validation is not evidence that a phone,
case reference, date, or amount is factually correct.
