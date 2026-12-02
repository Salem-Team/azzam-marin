# Purchasing Cross-Module Integration Report

**Date:** 2026-12-02  
**Scope:** Wire Purchase Orders into the existing AZZAM MARINE ERP frontend ecosystem (stores + UI), without backend infrastructure.

Companion map: [`PURCHASING_CROSS_MODULE_INTEGRATION_MAP.md`](./PURCHASING_CROSS_MODULE_INTEGRATION_MAP.md)

## Verdict

The domestic chain **Supplier → PO → Confirm → GR → Ledger → Warehouse → Item → Dashboard / Reports** is implemented and covered by automated tests.

Import PO-linked receiving is forced through Goods Receipts (no double stock). Finance remains **PARTIAL** by design (PO is not a payable). Notifications/audit deep-link from live client activity.

---

## 1. Modules inspected

Purchasing, Suppliers, Items, Spare Parts, Marine Engines, Warehouses, Inventory ledger, Goods Receipts, Import Shipments, Import Costs, Finance balances / receipts-payments, Sales (availability via ledger), Dashboard, Purchasing/Import reports, Notifications menu, Audit log / client activity.

## 2–3. Architecture & source of truth

See the integration map. Pattern: `src/lib/*-store.ts` + `azzam-marine:*:v1` localStorage + `logClientActivity`.

## 4. Gaps discovered (pre-fix)

1. Import could post stock while a PO was linked → bypassed PO `receivedQty` / GR.
2. No item purchase-history UI.
3. Supplier orders tab blended demo ledger POs with live store.
4. Notifications were mock-only; live activity lacked deep links.
5. Backup key catalog omitted import/finance keys.
6. No shared selectors for item history / supplier purchasing snapshot / activity hrefs.

## 5–19. Implemented integration points

| Area | Change | Status |
| --- | --- | --- |
| Suppliers | Live PO orders tab + analytics from live PO store | **PASS** |
| Item catalog | Purchase history tab (`ItemPurchaseHistoryPanel`) | **PASS** |
| Spare parts | Unchanged; stock via shared `itemId` ledger | **PASS** |
| Marine engines | No auto-compat from purchasing; evidence workflow verifies into spare SoT | **PASS** (evidence FE) |
| Warehouse / inventory | GR → `receiveStock`; warehouse A ≠ B verified in tests | **PASS** |
| Import | `use-goods-receipt` guard; GR stamps shipment `stockPostedAt` | **PASS** |
| Import costs | Allocates + approved apply to catalog `lastLandedCost*` (not PO/`costUsd`) | **PASS** (see remaining-partial report) |
| Finance | PO still not a payable; posted purchase invoices + linked payments drive AP | **PASS** (FE; GL still BLOCKED) |
| Sales availability | On-hand after GR only | **PASS** |
| Dashboard | Existing PO card; activity rows deep-link | **PASS** |
| Reports | Existing purchasing-import reports | **PASS** |
| Notifications | Prefer live purchasing activity when present | **PASS** |
| Audit | Entity type/id links via `activityEntityHref` | **PASS** |

## 20. Files changed (primary)

- `src/lib/purchasing-cross-module.ts` (+ tests)
- `src/lib/import-shipments-store.ts` — PO-linked post guard + stamp helper
- `src/lib/goods-receipts-store.ts` — stamp import shipments after GR
- `src/lib/record-routes.ts` — `goodsReceiptsHref`, `importShipmentsHref`
- `src/lib/settings/known-storage-keys.ts`
- `src/components/items/item-purchase-history-panel.tsx` + item details tab
- `src/components/suppliers/supplier-details-view.tsx`, `src/config/mock-supplier-analytics.ts`
- `src/components/purchasing/purchase-order-details-view.tsx` — item/warehouse/import links
- `src/components/import/import-costs-directory.tsx`
- `src/components/layout/topbar/notifications-menu.tsx`
- `src/components/dashboard/recent-activities-card.tsx`
- `src/components/audit/audit-log-directory.tsx`
- `src/i18n/catalog.ts`, `src/i18n/ops.ts`, `src/i18n/import-finance.ts`
- Docs: map + this report

## 21. Stores / utilities reused

`purchase-orders-store`, `goods-receipts-store`, `import-shipments-store`, `import-costs-store`, `inventory-stock-store`, `suppliers-store`, `items-store`, `warehouses-store`, `client-activity-store`, `dashboard-metrics`, `purchasing-import-reports`, `finance-balances` (unchanged boundary).

## 22. Automated tests

```text
npx tsx --test \
  src/lib/purchasing-cross-module.test.ts \
  src/lib/import-shipment-stock.test.ts \
  src/lib/purchasing-management-acceptance.test.ts
→ 14/14 pass
```

Cross-module suite covers: identity reuse, confirm≠stock, partial/full GR, warehouse isolation, item history, supplier snapshot, PO-linked import guard, FX currency preservation, activity hrefs.

## 23–26. Quality gates

Run in this phase: unit tests above; `npm run lint`, `npm run typecheck`, `npm run build` (see command log).

Browser: purchasing list / create / GR deep-link paths already exercised in prior purchasing UI work; import costs now redirects to GR for PO-linked shipments.

## 27. Performance

Selectors are derived (no duplicated stock). Notifications subscribe to existing client-activity store (no second store). Item history scans PO/GR lists — acceptable for demo dataset sizes.

## 28. Remaining PARTIAL

- True inventory WAC / accounting valuation (not invented; landed cost is a separate field).
- Durable compatibility document attachments (metadata refs only).
- Supplier seed `totalPurchases` / `balance` still coexist with transaction-derived AP outstanding (labeled in method notes).

See [`PURCHASING_REMAINING_PARTIAL_COMPLETION_REPORT.md`](./PURCHASING_REMAINING_PARTIAL_COMPLETION_REPORT.md).

## 29. Remaining BLOCKED

- Server audit, multi-user concurrency, true GL journal posting, durable attachment storage — require backend (out of scope).

## 30. Frontend-only limitations

Browser localStorage; single-browser; session actor activity; no server authorization. Copy on audit page remains honest.

---

## Definition of done checklist

| Chain | Result |
| --- | --- |
| Supplier → PO → Confirm → GR → Ledger → Warehouse → Item → Dashboard → Reports | **PASS** |
| PO → Import → Transit → Cost alloc → Catalog landed → GR → Inventory | **PASS** |
| PO → Invoice → AP → Balance | **PASS** (posted PI only; PO ≠ payable) |
