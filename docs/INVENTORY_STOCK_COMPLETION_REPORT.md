# Inventory & Stock Movements — Completion Report

> **Date:** 2026-12-02  
> **Architecture:** Frontend-only (browser `localStorage` ledger)  
> **Annex:** `docs/TECHNICAL_ANNEX.md` § إدارة المخازن والمخزون — **not modified**

---

## 1. Audit summary (what already existed)

| Area | Status before this pass |
|------|-------------------------|
| Ledger SoT (`inventory-stock-store`) | PASS — receive/issue/transfer + idempotent `operationId` |
| Goods receipts → stock | PASS |
| Sales invoice/return → stock | PASS |
| Stocktaking apply → adjustments | PASS |
| Inventory reports pack | PASS (qty, value estimate, low/slow/fast/best, movements, transfers) |
| Warehouses CRUD + delete guard on balances | PASS |
| Low-stock page | PASS |
| Movement list UI | PARTIAL — weak filters / no export / no qty in-out / balance |
| Opening balance workflow | PARTIAL — only ad-hoc receive |
| Count-based adjustment UI | PARTIAL — ± qty only |
| Import shipment → stock post | PARTIAL — GR draft ref only |
| Inventory overview KPIs | PARTIAL — 4 cards, not navigable, missing qty/value/out/negative |

---

## 2. Implemented this pass

### Stock engine
- `postOpeningBalance` / `hasOpeningBalance` — one opening per warehouse+item (`opening:{wh}:{item}`).
- Warehouse delete also refuses when **movement history** exists (`has-movements`).

### Stock movements ledger UI (`/stock-movements`)
- Filters: type, warehouse, search/reference, date range.
- Columns: movement id, type, item, warehouses, qty in/out, balance after, reason/ref.
- CSV export via `exportMovementReportCsv`; honest import-unavailable dialog.

### Adjustments UI (`/stock-adjustments`)
- Modes: Receive / Issue / Adjust / Opening.
- Adjust: system qty + counted qty → auto difference → signed adjustment movement.
- Reason presets (physical, damaged, missing, found, data, other).
- Shows available qty; opening duplicate blocked in UI + store.

### Import integration
- `postImportShipmentReceipt` — posts all lines once with snapshot/restore; sets `stockPostedAt`.
- Button on Import Costs page: “Post to warehouse stock”.

### Inventory dashboard KPIs (`/warehouses`)
- Expanded navigable KPIs: active WH, catalog items, total qty, low stock, out-of-stock rows, negative rows, inventory value (catalog-cost estimate), movements.

### Transfers
- UI posts with `operationId` for idempotent retry safety.

---

## 3. Tests & quality

| Check | Result |
|-------|--------|
| `npm test` | **312 / 312 PASS** (+ opening, adjust idempotency, import receipt) |
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** (0 errors) |
| `npm run build` | **PASS** (Next 16.4.5) |

New/updated tests:
- `src/lib/inventory-stock-store.test.ts` — opening + count adjustment
- `src/lib/import-shipment-stock.test.ts` — import post once / reject duplicate

---

## 4. Compliance honesty (warehouse-scoped)

Prior warehouse 25-ID score remains **88% (19 PASS / 6 PARTIAL)**.

Still **PARTIAL** (frontend-only / annex durability):
- No multi-user DB warehouse master
- Valuation = catalog-cost **estimate** (not FIFO/WAC/landed ledger)
- No server ACID / authz on mutations
- Stocktaking FE line-idempotent, not DB transactions

Still **out of scope / BLOCKED by architecture**:
- Server RBAC, durable concurrency, hardware scanners as product backends

---

## 5. Key files touched

- `src/lib/inventory-stock-store.ts`
- `src/lib/warehouses-store.ts`
- `src/lib/import-shipments-store.ts` + `src/types/import-shipment.ts`
- `src/components/inventory/stock-movements-directory.tsx`
- `src/components/inventory/stock-adjustments-directory.tsx`
- `src/components/inventory/stock-transfers-directory.tsx`
- `src/components/warehouses/inventory-overview-kpis.tsx`
- `src/components/warehouses/warehouses-directory.tsx`
- `src/components/import/import-costs-directory.tsx`
- `src/i18n/ops.ts`, `src/i18n/import-finance.ts`

---

## 6. Frontend-only limitations (explicit)

- Persistence is per-browser; no cross-user sync.
- Snapshot/restore is not database ACID.
- UI permissions are not security.
- Inventory value uses catalog costs — label as estimate in reports/KPIs.
