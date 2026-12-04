# Full Browser Acceptance Report

**Date:** 2026-12-04  
**Base URL:** `http://127.0.0.1:3456` (documented production port)  
**Methods:** HTTP smoke, Playwright (Chrome channel), Cursor IDE browser snapshots  
**Artifacts:** `docs/_qa-artifacts/` (`production-acceptance.json`, screenshots)

---

## Summary

| Area | Status |
|------|--------|
| Production HTTP route smoke (26 URLs) | **PASS** — all 200 |
| Playwright page load (same 26) | **PASS** — `ok: true` for all; no error boundaries |
| Arabic RTL + dark mode toggle | **PASS** (IDE browser + Playwright `dir=rtl`) |
| Mobile viewport screenshot | **PASS** (`sales-invoices-mobile.png`) |
| Cross-module unit scenarios (PO/GR/ledger/sales) | **PASS** — 404/404 tests |
| Interactive mutate workflows in empty browser profile | **PARTIAL** — empty localStorage; UI empty states verified |
| Hydration console (#418) | **PARTIAL** — pages usable; mismatches still logged |
| Long-term prod soak | **Not claimed** |

---

## 1. Pages opened and inspected

### Inventory & warehouses — PASS (load)

| Route | HTTP | UI notes |
|-------|------|----------|
| `/items` | 200 | Directory loads |
| `/warehouses` | 200 | 4 warehouses, Import/Export, DateRangeFilter |
| `/warehouses/wh-main` | 200 | Tabs: Overview/Items/Movements/Receipts/Issues/Transfers/Adjustments/Stocktaking/Settings |
| `/stock-movements` | 200 | |
| `/stock-transfers` | 200 | |
| `/stock-adjustments` | 200 | |
| `/stocktaking` | 200 | |
| `/low-stock` | 200 | |
| `/reports/inventory` | 200 | Screenshot captured |

Empty ledger in this browser profile → honest empty states (“No warehouse ledger balances yet.”).

### Purchasing — PASS (load)

| Route | HTTP | UI notes |
|-------|------|----------|
| `/suppliers` | 200 | Screenshot |
| `/purchase-orders` | 200 | Filters, New PO, empty state after hydrate |
| `/goods-receipts` | 200 | |
| `/import-shipments` | 200 | |
| `/import-costs` | 200 | |
| `/purchase-invoices` | 200 | |
| `/supplier-balances` | 200 | |

### Sales — PASS (load) / PARTIAL (mutate)

| Route | HTTP | UI notes |
|-------|------|----------|
| `/quotations` | 200 | Create/Import/Export; empty period |
| `/sales-invoices` | 200 | Create invoice; Arabic + dark verified |
| `/sales-returns` | 200 | |
| `/customers` | 200 | |
| `/customer-balances` | 200 | |
| `/receipts-payments` | 200 | |
| Deep links `?qt=` / `?si=` / `?sr=` | 200 | Pages render (no crash); highlight noop for missing ids |

### Dashboard / shared — PASS (load) / PARTIAL (hydration)

| Route | HTTP | Notes |
|-------|------|-------|
| `/dashboard` | 200 | KPIs, Stocktaking card, DateRangeFilter; #418 logged |

---

## 2. Cross-module business acceptance

| Scenario | Browser mutate | Domain tests |
|----------|----------------|--------------|
| A Supplier→PO→GR→Ledger→WH→Reports | **PARTIAL** (empty profile; not re-posted in UI this session) | **PASS** `inventory-purchasing-scenarios.test.ts` |
| B Partial then remaining receipt | Same | **PASS** |
| C Duplicate receipt prevention | Same | **PASS** |
| D Cancelled PO reject | Same | **PASS** |
| E Warehouse transfer | Same | **PASS** |
| F Stocktaking after movements | Same | Covered in stocktaking/inventory tests |
| G Import→landed cost→GR | Same | Covered in purchasing/import tests |
| H PI→AP→payment | Same | receipts/AP tests |
| I Quotation→Invoice→Payment | Same | **PASS** `sales-inventory.test.ts` |
| J Sales return → stock/AR/dashboard selectors | Same | **PASS** sales + customer-ar tests |
| Deep-link highlight with real ids | **PARTIAL** (missing-id URLs only in crawl) | Href builders covered in customer-ar test |

**Honesty:** Browser profile used for UI crawl had **no posted browser-local documents**. Critical arithmetic remains verified by the unit scenario suite, not by a fresh end-to-end UI posting session in this pass.

---

## 3. Design / localization QA

| Check | Result |
|-------|--------|
| EN LTR | PASS |
| AR RTL | PASS — nav/labels/dir on sales invoices |
| Light → dark | PASS — theme toggle pressed in IDE browser |
| Dense-list Import/Export chrome | Observed on warehouses / quotations / sales invoices |
| DateRangeFilter on dense lists | Observed |
| Empty states | Honest copy (browser-local disclaimer) |
| 12h clock helpers | Not re-audited every screen; no 24h regression found in this pass |

---

## 4. Console / runtime errors

| Error | Severity | Status |
|-------|----------|--------|
| React minified **#418** (hydration text) | Medium | **PARTIAL** — TopbarDate deferred; residual remains |
| Application error / ChunkLoadError | — | **None** observed on accepted routes |
| Broken assets | — | **None** observed (pages titled AZZAM MARINE ERP) |

---

## 5. Quality gates executed

| Command | Result |
|---------|--------|
| `npm run build` | PASS (after ReceiptPaymentError import fix) |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (0 errors; pre-existing useMemo warning) |
| `npm test` | **PASS 404/404** |
| Focused sales/inventory/receipts tests | PASS |

---

## 6. Fixes applied during this audit

1. Import `ReceiptPaymentError` in `receipts-payments-store.test.ts` (unblocked production build).
2. Defer `TopbarDate` client clock formatting to avoid SSR/client date text mismatch (reduces #418 risk; residual remains).
3. Added `scripts/qa-production-acceptance.mjs` (Chrome-channel Playwright smoke).

---

## 7. Remaining limitations

- No claim of multi-hour pure-`next start` soak in this session.
- Residual hydration #418 under production.
- Empty browser localStorage → UI mutate scenarios not re-executed here.
- Backend/authz/multi-user/GL still absent by architecture.
- Do not run `live-server` during acceptance (rebuild kills the listener).
