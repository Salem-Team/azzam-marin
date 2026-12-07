# Cross-module integration audit — ITM-0001 quantity mismatch

> **Date:** 2026-12-07  
> **Status:** Root cause confirmed in source. UI repaired. Not a second inventory store.

## Observation

| Screen | Display | Meaning in code |
|--------|---------|-----------------|
| `/items/ITM-0001` header “Available qty” | 48 L | `resolveItemOnHand` → `CatalogItem.qtyOnHand` when **no** ledger rows (`source: catalog-demo`) |
| `/stock-transfers` Main Warehouse | 0 | `getStockQty(warehouseId, itemId)` → ledger row or **0** |

Both read `inventory-stock-store` for warehouse qty. Item details additionally falls back to the catalog field when `sumStockQtyForItem` returns `null`.

## Equation

`Warehouse total = sum of warehouse ledger rows`.

Catalog `qtyOnHand` is **not** a warehouse balance. Showing it under the same “available” label as a transfer made the screens look contradictory.

## Repair

- Item header: ledger sum labeled **Warehouse qty**; catalog-only labeled **Catalog qty**, with disclosure that warehouse qty is 0 until a posted receipt/adjustment.
- Stock card: warehouse qty and catalog qty are separate figures.
- Transfer line: label **Available in source warehouse** (`getStockQty` unchanged).

## Regression

`src/lib/item-on-hand.test.ts` — “catalog qty is not source-warehouse available (ITM-0001 class)”.

## Score impact

The previous blanket “cross-module integration 100%” did not cover this label collision. After the fix, warehouse identity holds. This follow-up did **not** re-execute every Annex 02 browser journey.
