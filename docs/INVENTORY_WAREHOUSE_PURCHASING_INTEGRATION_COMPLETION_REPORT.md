# Inventory · Warehouse · Purchasing Integration — Completion Report

> **Date:** 2026-12-03  
> **Audit:** [`INVENTORY_WAREHOUSE_PURCHASING_GAP_AUDIT.md`](./INVENTORY_WAREHOUSE_PURCHASING_GAP_AUDIT.md)  
> **Architecture:** Frontend-only · `inventory-stock-store` remains the sole stock SoT  
> **Contract:** Arabic Technical Annex via [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md)

---

## Executive summary

| Item | Result |
|------|--------|
| Gaps audited | Dual SoT risks, GR/PO rollback, transfer batch activity, purchase history depth, scenario coverage |
| FE gaps fixed this wave | **G-01…G-04, G-06, G-10…G-12** |
| Preserved | Ledger, stocktaking packs, PO→GR path, import PO-linked guard, PI/AP, warehouse details, inventory reports |
| Backend blockers | Server ACID, multi-user, WAC, RBAC — **BLOCKED** (honest) |
| Production readiness | **Not claimed** |

---

## Gaps → fixes

| Gap | Fix | Files |
|-----|-----|-------|
| G-01 GR failure after PO apply | `capturePurchaseOrdersState` / `restorePurchaseOrdersState`; GR catch restores PO + stock + receipts | `purchase-orders-store.ts`, `goods-receipts-store.ts` |
| G-02 Missing PO line ref on GR stock | `referenceLineId: poLine.id` on `receiveStock` | `goods-receipts-store.ts` |
| G-03 Batch transfer orphan activity | `skipActivity` on `transferStock`; one activity after successful batch | `inventory-stock-store.ts` |
| G-04 Thin purchase history | Receipts (id/date/qty), invoices, landed cost columns | `purchasing-cross-module.ts`, `item-purchase-history-panel.tsx`, i18n |
| G-06 Scenario suite | A–J automated | `inventory-purchasing-scenarios.test.ts` |
| G-10 Report pack | Adjustments + purchase-receipts tabs + CSV | `inventory-reports-workspace.tsx`, `purchasing-cross-module.ts` |
| G-11 Warehouse Ref links | `resolveMovementDocumentLink` on warehouse movement tables | `warehouse-details-view.tsx` |
| G-12 Movement hrefs | transfer-batch / opening-balance / manual ops | `stocktaking-integration.ts` |

---

## Cross-module scenarios (automated)

| Scenario | Result |
|----------|--------|
| A/B Normal + partial/full GR | **PASS** |
| C Duplicate `clientRequestId` | **PASS** |
| D Cancelled PO blocked | **PASS** |
| E Transfer conserves company qty | **PASS** |
| F Stocktaking after post-snapshot GR | **PASS** |
| G Import cost ≠ stock; GR once | **PASS** |
| H PI match/post ≠ stock | **PASS** |
| I Batch transfer rollback / no orphan activity | **PASS** |
| J GR `referenceLineId` = PO line | **PASS** |

---

## Quality gates (executed 2026-12-03)

| Gate | Result |
|------|--------|
| `npm run typecheck` | **PASS** |
| `npm test` | **396 pass / 0 fail** (includes receipt-report assertion) |
| `npm run lint` | **0 errors** (2 pre-existing hook warnings) |
| `npm run build` | **PASS** |
| Browser QA | Not claimed this segment |

---

## Remaining limitations

- Catalog `qtyOnHand` fallback when **no** ledger rows (`catalog-demo`) — labeled, not invented warehouse splits.  
- Browser-local rollback ≠ server ACID.  
- WAC / GL / multi-user sync — **BLOCKED**.  
- Stale Oct matrix MISSING rows for warehouses/import — prefer this report + updated traceability.

---

## Acceptance (prompt §23)

- One authoritative ledger: **Yes**  
- PO never creates stock: **Yes**  
- GR sole PO-linked receipt: **Yes**  
- Import allocation ≠ stock: **Yes**  
- Transfers conserve total: **Yes**  
- Duplicate receipt prevented: **Yes** (`clientRequestId` + operationId)  
- Purchase history from linked docs: **Yes** (enriched)  
- Quality gates recorded: **Yes**  
- Backend honesty: **Yes**
