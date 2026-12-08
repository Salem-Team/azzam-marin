# Mock Data / Seed / Source-of-Truth Audit Report

**Date:** 2026-12-08  
**Architecture:** Frontend-only (browser localStorage / IndexedDB)  
**Rule:** Fake operational figures must not be presented as live business metrics.

---

## Classification key

| Class | Meaning |
|-------|---------|
| Test fixture | Allowed inside `*.test.ts` / Playwright isolated context |
| Demo/seed master | Identity catalog for first-run UX — must not invent money/docs |
| Live operational | Authoritative browser stores |
| Static presentation | Labels / SSR placeholders — not live KPIs |
| Fake implementation | Removed or replaced when it claimed a real operation |

---

## Critical findings remediated (this pass)

| Finding | Class before | Action |
|---------|--------------|--------|
| Supplier directory / KPI / preview used `supplier.totalPurchases` seed money | Fake operational | UI + `useSupplierSummary` now use `liveSupplierPostedPurchasesUsd` / live ledger |
| Supplier preview listed phantom `PO-2025-*` / `PI-2025-*` / `PAY-2025-*` ids | Fake operational | Preview uses live PO numbers + live PI/payment lists |
| `INITIAL_SUPPLIERS` seeded non-zero purchases/payments/balances + phantom doc ids | Demo contamination | Zeroed financial scalars; cleared phantom id arrays (22 suppliers) |
| `supplierHasHistory` treated seed scalars as history | Fake operational | Now `supplierHasLiveOperationalHistory` + derived AP only |
| Profit report mixed USD invoice totals with EGP totals as one number | Integrity defect | Normalize document amounts to USD via FX before aggregating |
| Duplicate SI/SR/GR/PI lines under-issued stock / overstated AP | Integrity defect | Reject `duplicate-line-item` (matches PO rule) |
| Partial GR forced linked import shipment to `arrived` | Integrity defect | `stockPostedAt` on any GR; `arrived` only when PO `received` |

---

## Retained (allowed with honesty)

| Asset | Class | Why retained |
|-------|-------|--------------|
| `src/config/mock-catalog.ts` items/spares/engines | Demo/seed master | Chrome/domain journeys need stable item ids (`item-sp-003`, etc.); catalog `qtyOnHand` is not warehouse stock (`item-on-hand.ts`) |
| Warehouses / cashbox / bank seed shells | Demo/seed master | Empty operational balances; needed for posting targets |
| FX seed rate 48.5 (labeled in store note) | Demo/seed | Pricing needs a rate; note discloses not live market |
| `MOCK_USER` / demo session copy | Static presentation | Disclosed “frontend only” session actor |
| SSR KPI placeholders in `dashboard-kpi-card.tsx` | Static presentation | Replaced by `buildDashboardKpis` after mount |
| `src/config/mock-dashboard.ts` KPI fabrications | Dead / unused by live dashboard | Dashboard reads `dashboard-metrics.ts`; file kept only for legacy static params / types |
| `*.test.ts` fixtures + `__reset*ForTests` | Test fixture | Isolated; do not run in app boot |
| Opening-balance confirm path | Live + honesty | Still requires explicit user confirm; auto-migrate remains WAITING_FOR_DATA_CONFIRMATION |

---

## Authoritative stores (single source of truth)

| Entity | Store |
|--------|-------|
| Item master | `items-store` / spare-parts / marine-engines |
| Warehouse qty | `inventory-stock-store` |
| PO / GR / PI | matching `*-store.ts` |
| Sales / returns / quotations | matching stores |
| Customer AR | derived from SI + receipts (`customer-ar` / finance-balances) |
| Supplier AP | posted PI − payments (`accounts-payable`) |
| Cash / bank | `cashboxes-store` / `bank-accounts-store` / `receipts-payments-store` |
| FX | `exchange-rates-store` |
| Import costs / containers | `import-costs-store` / `import-shipments-store` |
| FY / partners / approvals | matching Annex 02 stores |

---

## Remaining limitations (honest)

1. Existing browsers that already persisted old non-zero supplier seed totals keep those scalars in localStorage until site data is cleared — **UI no longer displays them**.
2. Demo catalog identities still appear on first visit (items/suppliers/customers) — labeled demo master, not fabricated posted transactions.
3. Frontend-only permissions / approvals are not server AuthZ (`CR-AUTH-01`).
4. `mock-dashboard.ts` and `mock-supplier-ledger.ts` remain in-repo as dead/legacy helpers — not wired into live KPI cards after this audit.
