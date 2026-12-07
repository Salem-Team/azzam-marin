# Cross-module integration audit

**Date:** 2026-12-07  
**Scope:** Frontend-only. Annex 01 + Annex 02 relationships. No annex text was rewritten.

## Trace for ITM-0001 (48 L vs 0 L)

| Layer | What it read | Value before the fix |
|---|---|---|
| Catalog seed | `CatalogItem.qtyOnHand` in `src/config/mock-catalog.ts` (`id: item-001`) | 48 L |
| Inventory ledger | `azzam-marine:warehouse-stock:v1` via `sumStockQtyForItem` / `getStockQty` | no balance row for `item-001` |
| Item details header | `resolveItemOnHand().qty` fell back to `qtyOnHand` | **48**, labeled available |
| Stock transfer | `getStockQty(wh-main, item-001)` | **0** |
| Inventory reports / warehouse panels | ledger rows only | 0 / empty |

The 48 was never stock in the main warehouse. It is the catalog seed. No receipt, adjustment, opening balance, or transfer had posted it to the ledger. Showing it as available quantity made the item page and the transfer page disagree.

## Root cause

`resolveItemOnHand` treated “no ledger rows” as permission to display `CatalogItem.qtyOnHand` as on-hand and available. Warehouse operations correctly refused to use that seed. Lists, low stock, spare badges, and search followed the same fallback, so operational screens could show stock that could not be transferred or sold.

## Repair

Operational quantity is the ledger only (`src/lib/item-on-hand.ts`):

- Balance rows exist → `qty` / `availableQty` = sum of those rows, including a real zero.
- No rows → operational qty is **0**. `source` stays `catalog-demo`. `catalogSeedQty` keeps `qtyOnHand` for disclosure only.
- `availableQtyInWarehouse` is `getStockQty`. It never reads the catalog seed.
- Item details, spare details, transfers, adjustments, low stock, and catalog stock filters use that rule.
- Transfer and adjustment posts keep one operation id and a short submit lock so a second click does not create a second movement.
- Ledger quantities are rounded to 4 decimal places on write.

The catalog seed is not copied into the main warehouse. That would have hidden the missing ledger row.

## Same class of defect

| Surface | Before | After |
|---|---|---|
| Item header “available” | catalog 48 | ledger 0, with catalog note |
| Item inventory tab available / total | catalog fallback | ledger sum |
| Spare on-hand | same fallback | ledger |
| Low stock and smart alerts | catalog qty could hide a zero ledger | ledger qty |
| Stock transfer / adjustment available | warehouse qty already | same selector, plus total and catalog note when they differ |
| Sales / receipt posting | already `issueStock` / `receiveStock` | unchanged; still cannot sell the catalog seed |

## Files

- `src/lib/item-on-hand.ts`
- `src/lib/inventory-stock-store.ts`
- `src/lib/submit-lock.ts`
- `src/components/items/item-details-view.tsx`
- `src/components/inventory/stock-transfers-directory.tsx`
- `src/components/inventory/stock-adjustments-directory.tsx`
- `src/lib/catalog-query.ts`, `src/lib/inventory-low-stock.ts`, `src/lib/spare-parts-display.ts`
- `src/i18n/ops.ts`

## Tests that lock the rule

- `src/lib/item-on-hand.test.ts` — seed 48 is not available; receipt is idempotent; transfer 2.25 L conserves 10.5 L across two warehouses.
- `src/lib/inventory-stock-store.test.ts`
- `src/lib/inventory-cross-module-acceptance.test.ts` case 3
- `npm test`: 513 pass, 0 fail (2026-12-07).

## Not claimed

Duplicate stores for AR, AP, cash, and profit were not found as a second ledger. Those modules already post through their stores. Open `DEC-TA2-*` policies and backend CRs are unchanged. See `docs/BUSINESS_LOGIC_REPAIR_REPORT.md`.
