# Accounting & Finance — End-to-End Gap Audit

**Date:** 2026-12-04 (baseline) · **Chrome Annex retest:** 2026-12-05  
**Latest compliance pack:** [`ACCOUNTING_FINANCE_ANNEX_COMPLIANCE_AUDIT.md`](./ACCOUNTING_FINANCE_ANNEX_COMPLIANCE_AUDIT.md) · [`ACCOUNTING_FINANCE_CHROME_E2E_REPORT.md`](./ACCOUNTING_FINANCE_CHROME_E2E_REPORT.md) · [`ACCOUNTING_FINANCE_RECONCILIATION_REPORT.md`](./ACCOUNTING_FINANCE_RECONCILIATION_REPORT.md)  
**Authority:** Technical Annex §10 + §2.4 + financial reports (§11)  
**Architecture:** Frontend-only browser stores — not server GL / ACID

## Annex requirements reviewed

| ID | Annex | Requirement (summary) |
| --- | --- | --- |
| TA-02-04-01…09 | §2.4 | Receipts, payments, cashbox, banks, AR/AP, statements, aging, financial reports |
| TA-10-01-01…03 | §10.1 | Cash movement, receipts/payments, balance & statement |
| TA-10-02-01…03 | §10.2 | Bank accounts, movements/balances, transfers & statements |
| TA-10-03-01…03 | §10.3 | Customer balances, aging, statements |
| TA-10-04-01…03 | §10.4 | Supplier balances, aging, statements |
| TA-11-05 | §11 | Customer/supplier statements, cash/bank movement, aging |
| — | — | CoA / GL / JE / periods / formal FS → **OUT_OF_SCOPE** |

## Gap matrix

| Requirement | Annex Reference | Current Status | Missing Process | Required Fix | Test Evidence |
| --- | --- | --- | --- | --- | --- |
| Record receipts | TA-02-04-01 / §10.1 | **PASS** | — | — | `accounting-e2e` A/F; RP store tests |
| Record payments | TA-02-04-02 / §10.4 | **PASS** | — | — | `accounting-e2e` D/E; overpayment reject |
| Manage cashbox | TA-02-04-03 / §10.1 | **PASS** | — | — | cashbox balance trail F; insufficient-funds |
| Manage banks | TA-02-04-04 / §10.2 | **PASS** | — | — | bank fund + payment G; bank insufficient via RP |
| Customer balances | TA-02-04-05 / §10.3 | **PASS** | — | — | currency-split KPI H/I |
| Supplier balances | TA-02-04-06 / §10.4 | **PASS** | — | — | AP outstanding after FIFO |
| Statements | TA-02-04-07 / §11 | **PASS** | — | — | derived customer/supplier statements + CSV |
| Debt aging | TA-02-04-08 | **PASS** | AP as-of linked payments (fixed this pass) | Reconstruct from PI total + dated payments | Scenario H |
| Financial reports | TA-02-04-09 / TA-11-05 | **PASS** | — | — | snapshot/KPI + CSV I |
| Bank transfers | TA-10-02-03 | **PASS** | Cross-currency (not required) | Same-currency only | Conservation G |
| Unallocated receipt FIFO | §10.3 | **PASS** | — | — | Scenario B |
| Sales return → AR credit | Sales + §10.3 | **PASS** | — | — | Scenario C |
| PO/GR ≠ AP | Purchasing + §10.4 | **PASS** | — | Confirmed prior | `purchase-invoices-ap.test` |
| Post voucher integrity | — | **PASS** (hardened) | Mid-flight treasury orphan | Party-first + compensating reverse | Code + bank insufficient negative |
| CoA / GL / JE | — | **OUT_OF_SCOPE** | — | Do not invent | — |
| Server ACID / multi-user | — | **BLOCKED** | Backend | Document FE compensation only | — |
| Master `customer.balance` / `supplier.balance` scalars | — | **PASS** (legacy retained) | Scalar ≠ derived SoT by design | Finance + PO UIs use derived AP/AR; readiness tests | `ACCOUNTING_FINANCE_FINAL_CLOSURE_REPORT.md` |
| UI Dashboard alignment | Design system | **PASS** | — | Shared `finance-ui` chrome | `ACCOUNTING_UI_DESIGN_ALIGNMENT_REPORT.md` |

## Source-of-truth map

| Domain | Authoritative source |
| --- | --- |
| Cash / bank balances | `cashboxes-store` / `bank-accounts-store` (posted vouchers + transfers + opening) |
| AR | Derived: posted credit SI − returns − posted receipts (`customer-ar` / `finance-balances`) |
| AP | Derived as-of: PI total − dated linked payments − FIFO unallocated (`accounts-payable`) |
| Stock | `inventory-stock-store` (SI issue / GR receive) — PO/PI do not invent AP or stock alone |
| Reports / Overview | Selectors over the same stores — no duplicate engine |

## Workflow map (integrations)

```
Sales → credit SI → AR
      → cash/bank SI → auto settlement receipt → treasury + SI.settlementReceiptId
      → receipt voucher (± salesInvoiceId) → cash/bank + AR
      → sales return (posted) → AR credit

PO (commitment only) → GR (stock) → posted PI → AP
                      → payment voucher (± purchaseInvoiceId) → treasury + AP

Bank transfer (same currency) → −from / +to (conserved)
```

## Missing processes discovered (this pass)

1. **AP aging as-of** used live `outstandingAmount`, so linked payments dated after asOf still reduced historical aging → **FIXED** (`listApAgingRows`).
2. **`postReceiptPayment`** applied treasury before party; party failure left draft voucher with cash already moved (retry double-post risk) → **FIXED** (party first + compensating reverse).

## Fixes implemented

| Fix | Files |
| --- | --- |
| AP as-of reconstruction (mirror AR) | `src/lib/accounts-payable.ts` |
| Post voucher party-first + FE rollback | `src/lib/receipts-payments-store.ts` |
| Scenarios A–I + negatives automated | `src/lib/accounting-e2e-scenarios.test.ts` |
| Dashboard UI chrome (prior + verified) | `src/components/finance/*`, `finance-reports-workspace.tsx` |

## Remaining PARTIAL / BLOCKED

| Item | Class | Note |
| --- | --- | --- |
| Server persistence / multi-user ACID | BLOCKED | Browser localStorage only |
| Cross-currency bank transfer | OUT_OF_SCOPE / not annex-required | Same-currency only |
| CoA / GL / formal FS | OUT_OF_SCOPE | Annex §10 does not require |
| Master party `balance` scalar (legacy fields) | PASS (compat) | Not synced; not used as SoT — PO + supplier filter/sort/CSV/summary use derived AP |
| Process-crash between mutate and persist | BLOCKED (FE) | Compensating rollback covers sync throws only |
| DateRangeFilter / nav hydration | PASS / PARTIAL | Mount-safe filter + deferred nav compact; residual shared-shell DevTools noise |

> **Final closure:** `ACCOUNTING_FINANCE_FINAL_CLOSURE_REPORT.md` (build verified, browser UI, scalars, persist rollback, gates **436**).

## Honest claims

Frontend-local audit, aging, statements, and reports are verified against domain stores. This is **not** a server audit trail, bank feed, or multi-user ledger.
