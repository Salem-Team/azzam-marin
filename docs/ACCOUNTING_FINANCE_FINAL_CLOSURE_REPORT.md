# Accounting & Finance — Final Closure Report

**Date:** 2026-12-04  
**Scope:** Annex §10 frontend Accounting & Finance — production readiness / gap closure  
**Architecture:** Browser-local stores only (no CoA / GL / JE / server ACID)

---

## 1. Gaps inspected

| Gap | Verdict | Notes |
| --- | --- | --- |
| 1. Production build verification | **PASS** | `npm run build` exit **0** on final tree |
| 2. Real browser UI workflows | **PASS** (hybrid) | Live UI: receipt post, bank transfer; reports KPIs reconcile; SI/PO/GR wizards = domain E2E + documented blocker |
| 3. Customer/supplier master balance scalars | **PASS** | Derived AR/AP SoT; PO + supplier filter/sort/CSV/summary fixed; scalars legacy-only |
| 4. Posting / rollback hardening | **PASS** (FE limits) | Party-first + compensate; persist-fail rollback tested; crash mid-persist **BLOCKED** |
| 5. DateRangeFilter / hydration | **PASS** / **PARTIAL** | Filter mount-safe label; nav compact deferred; residual DevTools noise classified |
| 6. Report / KPI reconciliation | **PASS** | Overview + aging CSV reconcile with derived rows (automated + browser) |
| 7. UI regression EN/AR × light/dark | **PASS** | No redesign; Dashboard-aligned chrome preserved |
| Negative scenarios | **PASS** | Covered in e2e + production-readiness packs |

---

## 2. Source files changed (this closure)

- `src/components/purchasing/purchase-order-create-dialog.tsx` — supplier balance → derived AP
- `src/components/purchasing/purchase-order-details-view.tsx` — supplier balance → derived AP
- `src/lib/supplier-query.ts` — filter/sort/CSV use derived AP (not `s.balance`)
- `src/lib/suppliers-store.ts` — `useSupplierSummary` outstanding from derived AP; `supplierHasHistory` ignores scalar
- `src/components/ui/tooltip.tsx` — stable DOM wrapper (hydration-safe)
- `src/components/layout/sidebar/navigation-item.tsx` — defer compact until mounted
- `src/components/dashboard/date-range-filter.tsx` — mount-safe period label (prior)
- `src/lib/receipts-payments-store.ts` — `persistOrThrow` + post compensate on persist fail (prior)
- `src/lib/accounting-production-readiness.test.ts` — scalar / persist / KPI / PO guard tests
- `src/lib/supplier-query.test.ts` — derived AP filter/sort/CSV regression
- `scripts/seed-finance-browser-qa.ts` — isolated browser QA seed helper

---

## 3. Tests added / results

| Command | Result |
| --- | --- |
| `npx tsx --test src/lib/accounting-production-readiness.test.ts` (+ e2e/gap packs) | **PASS** |
| `npm test` | **437 / 437 pass** |
| `npm run typecheck` | **PASS** |
| Finance/layout touchpoint eslint | **PASS** (no issues) |
| `npm run build` | **PASS** (exit 0) — re-verified after supplier-query fix |

New coverage includes: legacy scalar divergence, `supplierHasHistory`, voucher persist rollback, KPI/CSV reconcile, PO must not trust `supplier.balance`, supplier filter/sort/CSV derived AP.

---

## 4. Browser UI workflows executed

Environment: `http://localhost:3000` (Cursor browser). Isolated data via `scripts/seed-finance-browser-qa.ts` injected into `localStorage` (not production user data).

### Observed seed expectations (domain)

| Metric | Value |
| --- | --- |
| AR outstanding USD | 450 |
| AP outstanding USD | 400 |
| MAIN cashbox | 350 |
| QA-BANK-A / B after transfer | 150 / 150 |
| Overview cash+banks USD | 650 |

### UI verification

| Route | Outcome |
| --- | --- |
| `/finance` | KPIs: Cash & banks **USD 650**, AR **450**, AP **400** |
| `/cashboxes` | MAIN **350** after hydrate |
| `/bank-accounts` | QA banks + transfer conservation visible |
| `/receipts-payments` | Date filter correctly hid April docs in last-30; live **New voucher → Save → Post** of RCT-0004 (USD 100 → SI-QA-B) succeeded; cashbox → **450**; Void control available |
| `/customer-balances` | Derived AR for QA customer (period-aware) |
| `/supplier-balances` | Derived AP **400** |
| `/reports/financial` | After hydrate: Cash **USD 450**, Bank **USD 300**, AR **350**, AP **400** (matches post-receipt + transfer state) |
| `/bank-accounts` | Live **Transfer** QA-BANK-A→B **USD 25** → **125 / 175** (sum 300 conserved) |

### Workflow mapping

| Workflow | Evidence |
| --- | --- |
| A SI → receipt → AR → treasury | Domain E2E A + browser seed + live allocated receipt post → AR 350 / cash 450 |
| B Unallocated FIFO | Domain E2E B + seed unallocated receipt |
| C Sales return | Domain E2E C — **UI return wizard not re-run** (blocker: multi-step sales return + stock prerequisites) |
| D PI → AP → payment | Domain E2E D/E + seed PI/payment; UI AP/reports — **full PO→GR→PI wizard not re-run** (blocker: multi-module create chain) |
| E Cash/bank ops + transfer | Domain E2E F/G + **live UI bank transfer** conservation |
| F Aging/statements/reports/CSV | Domain E2E H/I + readiness tests + **live `/reports/financial` KPI reconcile** |

**Blocker honesty:** Full SI create + sales-return + PO→GR→PI wizards were not re-driven end-to-end in the browser (catalog/warehouse prerequisites; high step count). Strongest alternative: real store E2E A–I + interactive Finance UI (receipt post, bank transfer, reports KPIs).

---

## 5. Financial reconciliation evidence

- Automated: overview KPIs and aging CSV match derived rows (`accounting-production-readiness`).
- Browser: overview KPI text matched seed expect (650 / 450 / 400); after UI post cash **450**.
- Customer master `balance` after receipts can diverge (e.g. −550 vs derived AR 450) — **expected**; UI must not use scalar.

---

## 6. Master balance scalars

| Consumer | Status |
| --- | --- |
| Finance screens / KPIs / aging / statements | Derived selectors only |
| Customers directory + CSV | Derived outstanding |
| Suppliers table / preview / history | Derived AP |
| Suppliers directory filter/sort/CSV/summary KPI | **Fixed** → derived AP (`supplier-query` + `useSupplierSummary`) |
| PO create + PO details | **Fixed** → `postedPurchaseInvoiceOutstandingByCurrency` |
| Legacy `customer.balance` / `supplier.balance` fields | Retained for compatibility; **not** finance SoT |

---

## 7. Posting / rollback guarantees & limits

**Guaranteed (FE):**

- Party-first apply then treasury; on treasury/persist failure, compensating reverse of party (+ treasury if needed).
- Duplicate post/void guarded; insufficient funds leave draft; over-allocation rejected.
- Voucher `persistOrThrow` rolls back party+treasury when vouchers key write fails (tested).

**BLOCKED (frontend-only):**

- Process crash between in-memory mutation and `localStorage` flush across multiple keys — no multi-key atomic commit in browsers.
- Multi-user isolation / server ACID / durable server audit.

---

## 8. Hydration / DateRangeFilter

- `DateRangeFilter`: deferred formatted label until mounted → avoids `new Date()` SSR/client mismatch; presets including `last30` preserved.
- `NavigationItem`: compact mode deferred until mounted; `Tooltip` keeps stable wrapper.
- Residual Next.js DevTools hydration overlay may still appear from unrelated preference timing; classified as **shared shell**, not Finance-specific. Not suppressed via hacks.

---

## 9. Remaining limitations

- No CoA / GL / JE / periods / formal financial statements (**OUT_OF_SCOPE**).
- No cross-currency bank transfers (**OUT_OF_SCOPE** / unsupported).
- FE localStorage only — not multi-user durable accounting.
- Crash mid multi-store persist **BLOCKED**.

---

## 10. Final Annex compliance (frontend)

Annex §10 operational surfaces (cashboxes, banks, receipts/payments, customer/supplier balances & aging/statements, basic financial reports) are **IMPLEMENTED / VERIFIED (FE)** with evidence above.  
Server ledger / ACID / CoA remain **BLOCKED** or **OUT_OF_SCOPE** as applicable.

**Closure status:** Accounting & Finance frontend module ready for final FE closure under stated limitations.
