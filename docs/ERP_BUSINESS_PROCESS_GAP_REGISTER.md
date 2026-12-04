# ERP Business Process Gap Register — Chrome QA

**Date:** 2026-12-04 (final operational quality closure)  
**Companion:** [`REAL_USER_CHROME_QA_REPORT.md`](./REAL_USER_CHROME_QA_REPORT.md) · [`FINAL_OPERATIONAL_QUALITY_CLOSURE_REPORT.md`](./FINAL_OPERATIONAL_QUALITY_CLOSURE_REPORT.md)  
**Source of truth:** Arabic [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md)

Status: **PASS** · **PARTIAL** · **FAIL** · **MISSING** · **BLOCKED** · **OUT_OF_SCOPE**

---

## 1. Defect register

| Defect ID | Module | Workflow | Browser steps | Expected | Actual (pre-fix) | Severity | Root cause | Files | Fix | Regression | Final |
|-----------|--------|----------|---------------|----------|-------------------|----------|------------|-------|-----|------------|-------|
| DEF-01 | Inventory | Stock adjustments Receive | Receive → Save → list | Shows +10 | Empty list | **High** | Report filtered `type: adjustment` only | `inventory-operations.ts`, `stock-adjustments-directory.tsx` | `types` + `workspaceOnly` | `inventory-operations.test.ts` | **PASS** |
| DEF-02 | Finance | Customer balances hydrate | Open balances after create | QA row + totals | Seed-only / hydration mismatch | **High** | Sync store read vs SSR HTML | `use-client-mounted.ts`, balances directories | Mount gate | Chrome retest | **PASS** |
| DEF-03 | Purchasing | PI detail Post | Post on detail | Badge posted | Could stay draft | **Medium** | Unbound `getPurchaseInvoiceById` | `purchase-invoices/[id]/page.tsx` | Hook snapshot | Chrome/list | **PASS** |
| DEF-04 | Reports | Financial snapshot | Open `/reports/financial` | Stable KPIs | Hydration USD 0 vs live | **Medium** | KPI during SSR | `finance-reports-workspace.tsx` | Mount gate | Chrome | **PASS** |
| DEF-05 | Suppliers | Custom supplier code | Enter QA-CHROME-SUP | Editable | Auto `SUP-####` read-only | **Low** | Wizard design | `supplier-create-wizard.tsx` | None — by design | N/A | **PASS** (by design) |
| DEF-06 | Purchasing | PO wizard blank line | Add line → Continue | Continue with filled lines | Blank rows blocked Continue | **Low** | Validated empty rows | `purchase-order-create-dialog.tsx` | `pruneEmptyPoLines` | `purchase-order-form-prune.test.ts` | **PASS** |
| DEF-07 | Finance UI | Overview header | Open `/finance` desktop/narrow | No overlap | Breadcrumb vs topbar date/search compete | **Low** | Topbar density | `topbar.tsx` (+ breadcrumbs) | Shared CSS grid + `min-w-0` | Chrome overlap=false EN/AR light/dark | **PASS** |
| DEF-08 | Finance UX | Unallocated PAY/RCT | PAY/RCT without invoice link | Clear allocation vs FIFO | Ambiguous empty link while FIFO applies | **Low** | Display hygiene | `voucher-allocation-display.ts`, receipts UI | Allocation column + honest labels | `voucher-allocation-display.test.ts` + Chrome | **PASS** |
| DEF-09 | Inventory UX | Transfer list ID | View transfers | Full movement # | Truncated id | **Low** | Column overflow | `stock-transfers-directory.tsx` | Full `transferKey` + copy | Chrome | **PASS** |

---

## 2. Process classification (Chrome evidence)

| Process | Status | Notes |
|---------|--------|-------|
| Customer CRUD + AR balances | **PASS** | Credit surplus column + note |
| Sales invoice + stock gate | **PASS** | |
| Customer receipt cash/bank | **PASS** | RCT-0001 cash; RCT-0004 bank no-invoice-link + FIFO hint |
| Sales return + duplicate block | **PASS** | |
| Stock receive/issue/adjust list | **PASS** | After DEF-01 |
| Warehouse transfer + conservation | **PASS** | Full reference visible (DEF-09) |
| Stocktaking full lifecycle | **PASS** | STK-0001 **Posted**; ledger −1; not draft-only |
| Issue validation (0/empty) | **PASS** | |
| Supplier create | **PASS** | Auto code |
| PO confirm no stock/AP | **PASS** | |
| GR → stock | **PASS** | |
| PI → AP | **PASS** | |
| Partial + full supplier payment | **PASS** | AP → 0; invoice-linked allocation UI |
| Bank account create + transfer | **PASS** | 80→50+30 |
| Financial reports + CSV | **PASS** | |
| Customer/supplier statements | **PASS** | |
| Cash refund of customer credit | **OUT_OF_SCOPE** | Annex §10.3 — surplus displayed, no cash-out engine |
| Users FE directory | **PARTIAL** | |
| Server RBAC | **BLOCKED** | |
| CoA/GL/JE | **OUT_OF_SCOPE** | |
| Multi-user audit | **BLOCKED** | |

---

## 3. Cross-module integrity

| Check | Result |
|-------|--------|
| PO confirm ≠ stock / ≠ AP | **PASS** |
| GR / SI / SR / transfer / stocktaking hit `inventory-stock-store` | **PASS** |
| AR/AP derived selectors | **PASS** |
| Bank transfer conservation | **PASS** |
| Warehouse transfer conservation | **PASS** |
| Payment allocation UI does not mutate FIFO SoT | **PASS** |
| No duplicate post observed on QA vouchers / STK | **PASS** |

---

## 4. Remaining priority

1. Backend auth/persistence when authorized  
2. Do **not** invent GL, cash credit-refund, or server RBAC on FE  

---

## 5. Engineering rules honored

- No backend/Prisma/API/duplicate stores  
- Stock SoT: `inventory-stock-store`  
- AR/AP: `customer-ar` / `accounts-payable` / `finance-balances`  
- Treasury: cashbox + bank stores  
- Honest FE-local audit copy  
- Annex-scoped: cash refund of surplus classified **OUT_OF_SCOPE** from §10.3 wording  
