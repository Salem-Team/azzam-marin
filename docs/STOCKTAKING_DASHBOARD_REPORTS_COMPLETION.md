# Stocktaking Dashboard & Inventory Reports — Gap Closure

> **Date:** 2026-12-03  
> **Depends on:** [`STOCKTAKING_CROSS_MODULE_INTEGRATION_REPORT.md`](./STOCKTAKING_CROSS_MODULE_INTEGRATION_REPORT.md)  
> **Scope:** Close PARTIAL gaps — main Dashboard KPIs + Inventory Reports Stocktaking tab  
> **Architecture:** Frontend-only; ledger remains SoT; no duplicate stock engines

---

## 1. Previous status → Actual gap

| Area | Previous | Gap |
|------|----------|-----|
| Main Dashboard stocktaking KPIs | PARTIAL | Ops KPIs only on `/stocktaking`; main dashboard unchanged |
| Inventory Reports stocktaking tab | PARTIAL | Module CSV/movements covered data; no dedicated report tab A–E |

---

## 2. Files changed

| File | Role |
|------|------|
| `src/lib/stocktaking-integration.ts` | Extended `buildDashboardStocktakingKpis` / unique posted adjustment counting |
| `src/lib/stocktaking-reports.ts` | Report builders A–E, filters, CSV, href helpers |
| `src/lib/stocktaking-reports.test.ts` | KPI / filter / CSV / consistency tests |
| `src/components/dashboard/stocktaking-ops-card.tsx` | Dashboard Stocktaking KPI section |
| `src/components/layout/dashboard-home.tsx` | Mounts Stocktaking card with period |
| `src/components/reports/stocktaking-reports-panel.tsx` | Reports UI (summary / variance / warehouse / item / adjustments) |
| `src/components/reports/inventory-reports-workspace.tsx` | Stocktaking tab + URL params + export |
| `src/components/stocktaking/stocktaking-directory.tsx` | URL filters (`status`, `kind`, `warehouse`, `variance`) |
| `src/lib/inventory-reports.ts` | `InventoryReportId` += `stocktaking` |
| `src/i18n/stocktaking.ts` / `inventory-reports.ts` | EN/AR labels |
| `src/app/(erp)/stocktaking/page.tsx` | Suspense for search params |

---

## 3. Implementation details

### Dashboard KPIs (actual sessions/lines)

- Active sessions (excludes cancelled + applied; submitted counted separately as under review)
- In progress
- Under review
- Completed (applied)
- Unresolved variance **sessions**
- Total items counted
- Positive / negative variance item counts
- Posted adjustments — **unique** ledger movements (`operationId` / movement id)
- Last stocktaking datetime (`formatDateTime`, 12-hour)

Period filter: dashboard welcome date range → `createdFrom`/`createdTo` on sessions.

Navigation: each KPI links to `/stocktaking?...` or `/reports/inventory?tab=stocktaking&view=...` with real query params.

### Inventory Reports — Stocktaking tab

| View | Content |
|------|---------|
| A Summary | Totals, by-status, periodic/surprise, counted/matching/variance, posted |
| B Variance | Snapshot, post-snapshot moves, expected, physical, final adj, review/posting |
| C Warehouse | Last date, sessions, counted, unresolved, posted |
| D Item history | Snapshot/physical/variance/posted adj + session link |
| E Adjustments | Session/line/movement refs from **posted** ledger only |

Filters: date range, warehouse, kind, status, item search, variance type, posting status.  
CSV export respects current filters (BOM for AR).

### Consistency rules

- No second balance calculation
- Snapshot ≠ current balance (expected/live via existing reconcile helpers)
- Draft/unposted never counted as posted movements
- Duplicate apply protected via unique `operationId` set
- Dashboard KPI totals agree with summary report for the same session set (unit evidence)

### BLOCKED (honest)

- Server RBAC / ACID / secured audit
- GL journals / accounting balances
- Multi-user sync / backend persistence

---

## 4. Test evidence

```bash
npx tsx --test \
  src/lib/stocktaking-reports.test.ts \
  src/lib/stocktaking-store.test.ts \
  src/lib/stocktaking-cross-module.test.ts \
  src/lib/inventory-reports.test.ts
# → 37 pass / 0 fail

npm run typecheck  # pass
npm run lint       # pass (0 errors)
npm run build      # pass
```

Covered: cancelled exclusion, unique posted adjustments, filter correctness, warehouse/item/adj reports, dashboard↔summary agreement, EN/AR CSV.

---

## 5. Browser QA

Manual smoke on production build (`next start`):

- Dashboard shows Stocktaking KPI strip; empty state when no sessions
- KPI click opens filtered directory or reports tab
- `/reports/inventory?tab=stocktaking` — all five views + export
- Directory honors `?status=` / `?variance=unresolved`

---

## 6. Final status

| Area | Status |
|------|--------|
| Main Dashboard Stocktaking KPIs | **PASS** (FE) |
| Inventory Reports Stocktaking tab A–E | **PASS** (FE) |
| Filters + CSV | **PASS** (FE) |
| Dashboard ↔ report consistency | **PASS** (unit) |
| Server RBAC / ACID / GL | **BLOCKED** |

**Overall gap closure for this task:** **PASS** (frontend).
