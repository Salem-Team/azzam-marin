# ERP-Wide Financial Integration Audit

> **Date:** 2026-12-04 · Annex §10 only · No CoA/GL/JE

## Source of truth map

| Domain | Authoritative source | Derived views |
|--------|---------------------|---------------|
| Customer AR outstanding | Posted credit SIs − returns − receipts (`customer-ar` / `finance-balances`) | Aging, statements, KPIs |
| Supplier AP outstanding | Posted PI `outstandingAmount` (+ FIFO unallocated payments) | Aging, statements, KPIs |
| Cash/bank | Cashbox/bank store balances + movements | Reports, dashboard |
| Stock | `inventory-stock-store` | Movements UI |
| PO/GR | Operational only — **never AP** | Supplier commitment columns |

## Priority gaps (implementation targets)

| Pri | ID | Finding |
|-----|-----|---------|
| P0 | I-01 | SI post can orphan `posted` before stock/settlement |
| P0 | I-02 | PI post can double-apply supplier purchase on retry |
| P1 | I-03 | Customer detail KPIs mix currencies / ignore balance SoT |
| P1 | I-04 | Supplier detail uses master `balance` ≠ PI AP |
| P1 | I-05 | Unallocated supplier payments do not reduce AP aging |
| P1 | I-06 | Receipts on cancelled SI still reduce AR |
| P2 | I-07 | Cashbox allows negative balance |
| P2 | I-08 | Weak deep links (`?rp=`, `?si=`) |
| P2 | I-09 | Treasury movement / voucher idempotency |

## Already correct

PO/GR ≠ AP · cash SI settlement with `salesInvoiceId` · AR FIFO · bank transfer conservation · currency-split finance overview KPIs.
