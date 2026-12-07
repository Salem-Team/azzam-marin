# Business logic repair — ITM-0001

> **Date:** 2026-12-07

## Defect

Item details showed catalog `qtyOnHand` (48) as available quantity. Stock transfer showed ledger quantity in the selected warehouse (0).

## Root cause

`src/lib/item-on-hand.ts` `resolveItemOnHand` falls back to catalog when `sumStockQtyForItem` is `null`.  
`src/lib/inventory-stock-store.ts` `getStockQty` returns 0 when that warehouse has no balance row.

Same store. Different questions. The UI used one word (“available”) for both.

## Repair

Presentation only. No second ledger. No hardcoded 48.

- Warehouse operations keep `getStockQty`.
- Item details separates catalog quantity from warehouse quantity.

## Not a posting bug

Goods receipts, transfers, and sales still post through `inventory-stock-store`. This case had **no** ledger rows for the item in Main Warehouse.
