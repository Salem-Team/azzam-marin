# Business logic repair report

**Date:** 2026-12-07  
**Architecture:** Frontend browser stores. No parallel domain store was invented.

## Authoritative calculations

| Business value | Source | Rule |
|---|---|---|
| Available / on-hand qty | `inventory-stock-store` balances via `item-on-hand` | Sum of warehouse rows. No rows → **0**. Catalog seed is not on-hand. |
| Qty in one warehouse | `getStockQty` / `availableQtyInWarehouse` | That warehouse’s row, else 0. |
| Catalog qty | `CatalogItem.qtyOnHand` | Reference only. Never transferable or sellable. |
| Reserved | Not tracked | Always 0 with disclosure. |
| Low stock (company) | `listLowStockRows` / `buildLowStockReport` (no WH filter) | `minStock > 0` and operational qty `< min` (includes out). |
| Low stock (warehouse filter) | balance rows only | Existing WH balances below min. |
| Inventory value | ledger balances × cost estimate | Ledger qty only. |
| AR / AP | derived selectors (`customer-ar`, `accounts-payable`) | Not cash flow. |
| Cash flow | posted cash/bank movements | Transfers excluded from external in/out. |
| Gross profit | estimate helpers | Labeled estimate; `DEC-TA2-COST-01` OPEN. |
| Partner capital | `partners-capital-store` | Capital records only — **no** cash/bank posting. |

## Validation & posting safety

| Control | Status |
|---|---|
| Inventory `operationId` idempotency | PASS |
| GR `clientRequestId` | PASS when provided |
| SI / PI posted early-return | PASS |
| RP posted early-return | PASS |
| Supplier payment `paymentIds` | PASS (fixed this pass) |
| Customer receipt `receiptIds` | PASS (fixed this pass) |
| UI submit locks (GR/SI/PI/RP/stock) | PASS (extended this pass) |
| Transfer batch snapshot rollback | PASS |
| Decimal qty | 4 dp `roundStockQty` | PASS |

## What was not invented

- No FIFO / WAC / last-landed as final policy.
- No automatic catalog→opening migration.
- No statutory GL / double-entry.
- No reserved quantity engine.
- No purchase-return stock policy without a module.

## Open decisions

All `DEC-TA2-*` in `docs/ANNEX_02_DECISION_REGISTER.md` remain **OPEN**.
