# Accounting & Finance — Complete Gap Audit

> **Audit date:** 2026-12-04  
> **Contract:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) §2.4, §10, financial reports, Dashboard finance KPIs, multi-currency notes  
> **Architecture:** Frontend-only (browser `localStorage` / domain stores). No Prisma, no production API, no server GL.  
> **Evidence priority:** Annex → project rules → live source → tests → historical reports (verified against code).

---

## 0. Annex scope (what is actually required)

### In scope (Technical Annex)

| Annex | Requirement |
|-------|-------------|
| §2.4 | Record receipts & payments; manage cashbox & banks; customer/supplier balances; statements; aging; financial reports |
| §10.1 | Cashbox: daily cash movement, receipts, payments, current balance, statement |
| §10.2 | Banks: manage accounts, movements, balances, **bank transfers**, statements |
| §10.3 | Customer AR: balances, payments, dues, aging, statements |
| §10.4 | Supplier AP: balances, payments, dues, aging, statements |
| التقارير المالية | Customer statement, supplier statement, cash movement, bank movement, aging |
| Dashboard | Customer/supplier balances, cash/bank movement indicators |
| Multi-currency | USD/EGP pricing & FX masters (separate pricing module — do not invent live FX feeds) |

### Out of scope / NOT in annex (do not invent)

| Topic | Classification |
|-------|----------------|
| Chart of Accounts / account hierarchy | **OUT_OF_SCOPE** — absent from annex; not present in code |
| General Ledger / Journal Entries / double-entry posting engine | **OUT_OF_SCOPE** / **BLOCKED** for production GL |
| Accounting periods / period close | **OUT_OF_SCOPE** |
| Trial Balance / Income Statement / Balance Sheet / Cash Flow | **OUT_OF_SCOPE** |
| Dedicated expense/revenue journals (beyond import costs & sales/purchase docs) | **OUT_OF_SCOPE** as standalone CoA expense module |
| Server ACID / multi-user audit / bank sync | **BLOCKED** |

---

## 1. Architecture map (source of truth)

| Entity | SoT store / selector | Persistence | Notes |
|--------|----------------------|-------------|-------|
| Cashboxes + movements | `cashboxes-store` | `azzam-marine:cashboxes:v1` | Balance mutated by posted vouchers / opening |
| Bank accounts + movements | `bank-accounts-store` | `azzam-marine:bank-accounts:v1` | Same pattern |
| Receipt / payment vouchers | `receipts-payments-store` | `azzam-marine:receipts-payments:v1` | Draft → post → void |
| Customer AR projection | `customer-ar.ts` + `finance-balances.buildCustomerBalanceRows` | Derived | Posted SI − returns − receipts |
| Supplier AP | `purchase-invoices-store.outstandingAmount` + `accounts-payable.ts` | PI store + vouchers | PO/GR do **not** create AP |
| FX rates | `exchange-rates-store` | Pricing module | Snapshot for pricing — not GL revaluation |
| Import expenses | `import-costs-store` | Purchasing | Landed cost — not GL expense |

**Rule:** Do not create a second balance engine. Extend existing selectors/stores.

---

## 2. Requirement matrix

| ID | Annex | Requirement | Existing | Files | Data source | Missing | Root cause | Required fix | FE status | Backend? | Tests |
|----|-------|-------------|----------|-------|-------------|---------|------------|--------------|-----------|----------|-------|
| TA-10-01-01 | 10.1 | Daily cash movement | Expandable movements + period filter | `cashboxes-directory.tsx`, `cashboxes-store` | Posted voucher deltas | Report pack thin | Reports page is KPI-only | Cash movement report tab | PARTIAL → fix | No | Unit + UI |
| TA-10-01-02 | 10.1 | Receipts/payments in cashbox | Voucher post → `__applyCashboxMovement` | `receipts-payments-store` | Posted vouchers | — | — | Preserve | IMPLEMENTED_UNVERIFIED | No | Existing RP tests |
| TA-10-01-03 | 10.1 | Balance & statement | Balance + movement history | cashboxes UI | Store balance | — | — | Preserve; export movements in reports | IMPLEMENTED_UNVERIFIED | No | Unit |
| TA-10-02-01 | 10.2 | Manage bank accounts | CRUD + opening | `bank-accounts-store` | localStorage | — | — | Preserve | IMPLEMENTED_UNVERIFIED | No | Unit |
| TA-10-02-02 | 10.2 | Bank movements & balances | Via vouchers | `__applyBankMovement` | Posted vouchers | — | — | Preserve | IMPLEMENTED_UNVERIFIED | No | Unit |
| TA-10-02-03 | 10.2 | **Bank transfers** & statements | Statement UI only | bank directory | — | **No transfer API/UI** | Never implemented | `transferBetweenBankAccounts` + UI | **GAP** | No | New unit |
| TA-10-03-01 | 10.3 | Customer balances / payments / dues | Balance directory + customer detail | `finance-balances`, `customer-ar` | Posted SI/returns/RP | Currency-split display weak; receipts not invoice-allocated | Sum-as-USD bias; optional SI link missing | Currency columns + optional `salesInvoiceId` | PARTIAL | No | Extend AR tests |
| TA-10-03-02 | 10.3 | Debt aging | `listArAgingRows` | `customer-ar.ts` | Credit SI − returns | **Ignores receipts** → overstated aging | Comment acknowledges gap | FIFO apply unallocated + allocated receipts | **GAP** | No | Unit |
| TA-10-03-03 | 10.3 | Customer statements | Derived statement on customer detail | `buildCustomerDerivedStatement` | Posted docs | Report route lacks statement picker | Reports workspace incomplete | Financial reports tabs | PARTIAL | No | Unit |
| TA-10-04-01 | 10.4 | Supplier balances / dues | Balance directory | `finance-balances`, PI outstanding | Posted PI − payments | Links to supplier weak; no DateRangeFilter | List polish incomplete | Links + date filter + aging panel | PARTIAL | No | Existing AP tests |
| TA-10-04-02 | 10.4 | AP aging | `listApAgingRows` on PI directory | `accounts-payable.ts` | Posted outstanding | Missing on `/supplier-balances` | UI omission | Add aging panel | PARTIAL | No | Existing |
| TA-10-04-03 | 10.4 | Supplier statements | `buildSupplierDerivedStatement` | accounts-payable + supplier tab | Posted PI+PAY | Report route incomplete | Same as AR | Reports tabs | PARTIAL | No | Unit |
| TA-02-04-01/02 | 2.4 | Record receipts/payments | RP directory create/post/void | `receipts-payments-directory` | Store | Invoice link UI for customer receipts thin; PI link exists for supplier | Form incomplete | Optional SI select; clarify labels | PARTIAL | No | Unit |
| TA-11-05 | التقارير المالية | Statements, cash/bank movement, aging | KPI cards only | `finance-reports-workspace.tsx` | `buildFinanceOverviewKpis` | **No real reports** | Placeholder-level workspace | Full report workspace from SoT | **GAP** | No | Unit selectors |
| TA-12-04…07 | Dashboard | AR/AP/cash/bank KPIs | `dashboard-metrics` → finance KPIs | `finance-balances` | Same SoT | Overdue KPI optional | — | Keep single SoT; optional overdue | PARTIAL | No | Existing |
| TA-AC-18…20 | Acceptance | Cashbox/bank/balances | Routes live | finance components | FE stores | Transfers + reports | Same gaps | Close FE gaps | PARTIAL | GL BLOCKED | — |
| CoA / GL / JE / periods / FS | — | Full ledger | **Absent** | — | — | Not annex-required | Out of scope | Document only; do not invent | OUT_OF_SCOPE | Yes for production | N/A |

---

## 3. Integrity findings

| Issue | Severity | Fix |
|-------|----------|-----|
| AR aging ignores posted receipts → invoices look fully outstanding after payment | High | Apply allocated + FIFO unallocated receipts per currency |
| Customer balance mixes currencies into one “USD” column | Medium | Show USD/EGP outstanding separately (mirror AP rows) |
| Bank transfer absent while annex lists التحويلات البنكية | High | Implement same-currency bank transfer with dual movements |
| Financial reports page ≠ annex reports | High | Build selectors + tabbed workspace |
| Draft vouchers correctly excluded from balances | OK | Preserve |
| PO/GR correctly excluded from AP | OK | Preserve |
| Dual `/supplier-payments/[id]` mock vs live RP | Low | Prefer RP deep-links; leave mock route if still referenced |

---

## 4. Implementation phases (this engagement)

1. Audit doc (this file)  
2. Bank transfers (domain + UI + tests)  
3. AR aging integrity + optional sales-invoice allocation on receipts  
4. Currency-aware customer balances  
5. Supplier balances aging + list chrome  
6. Financial reports workspace (annex set)  
7. Finance overview polish (links, overdue from aging)  
8. Regression tests + lint/typecheck/build  
9. Browser QA + completion report + traceability updates  

---

## 5. Honesty constraints

- All finance data remains **frontend-local**.  
- No claim of server ledger, bank recon sync, or multi-user ACID.  
- No Chart of Accounts / journal engine invented to “look complete.”  
- Import cost allocation stays under purchasing — not rebranded as GL expenses.
