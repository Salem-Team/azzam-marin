# Accounting — Advanced Quality Audit

> **Date:** 2026-12-04  
> **Annex scope:** §2.4 / §10 / financial reports / dashboard finance KPIs  
> **OUT_OF_SCOPE:** CoA, Journal Entries, GL, period close, formal FS  

## Priority findings

| Pri | ID | Finding | Fix |
|-----|-----|---------|-----|
| P0 | Q-01 | Cash/bank settlement receipts lack `salesInvoiceId` → FIFO steals credit AR | Pass SI id on settle |
| P0 | Q-02 | AR/AP KPIs sum USD+EGP labeled as USD | Split currency KPIs |
| P0 | Q-03 | Overdue ratios use mixed-currency totals | Per-currency overdue |
| P1 | Q-04 | Voucher post ignores cashbox/bank currency | Reject mismatch |
| P1 | Q-05 | Supplier payments column currency-blind | Split USD/EGP |
| P1 | Q-06 | Unlinked supplier payments vs PI outstanding unclear | Badge + PI deep-link CTA |
| P1 | Q-07 | Supplier detail statement USD-only / no href | Currency + links |
| P1 | Q-08 | Statement tables omit currency / mix running balance | Currency column |
| P2 | Q-09 | Dashboard period only affects sales/purchases KPIs | Honest helper label |
| P2 | Q-10 | Quick actions lack create/transfer deep-links | Query params |
| P2 | Q-11 | Balance list DateRangeFilter only ages | Label as aging filter |
| P2 | Q-12 | Aging invoice # not drillable; movement refs weak | Links |
| P2 | Q-13 | Receipts date raw ISO; recent status not i18n | Format + i18n |
| P2 | Q-14 | Reports aging no as-of date | As-of control |
| P3 | Q-15 | Duplicate bucketLabel helpers | Shared helper |

## Non-goals
CoA / JE / GL / Trial Balance formal reconciliation — OUT_OF_SCOPE.
