# Business logic repair report

**Date:** 2026-12-07  
**Architecture:** Frontend browser stores. No new domain store was added.

## Authoritative sources

| Business value | Source | Rule |
|---|---|---|
| Available / on-hand qty | `inventory-stock-store` balances | Sum of warehouse rows. No rows → 0. Reserved is not tracked and stays 0. |
| Qty in one warehouse | `getStockQty` / `availableQtyInWarehouse` | That warehouse’s row, else 0. |
| Catalog qty | `CatalogItem.qtyOnHand` | Reference only. Never transferable or sellable. |
| Inventory value | `buildInventoryValueReport` over ledger balances | Already ledger-only. |
| AR / AP / cash | existing finance stores | Unchanged. Not a general ledger. |
| Gross profit | existing estimate helpers | Still an estimate where `DEC-TA2-COST-01` is open. |

## Unified calculations

- Item total available equals the sum of warehouse balances. It no longer equals the catalog seed when the ledger is empty.
- A transfer moves quantity from source to destination, rejects source qty below the request, and a repeated `operationId` does not post twice.
- Failed batch transfers still roll back via the existing snapshot/restore.
- Decimal qty is stored at 4 decimal places so repeated add/subtract does not drift (example covered: 10.5 − 2.25 = 8.25, destination 2.25, total still 10.5).

## What was not invented

- No opening balance was fabricated for ITM-0001.
- No FIFO / WAC / last-landed choice was made. `DEC-TA2-COST-01` stays **OPEN**.
- Reserved quantity was not invented.
- Net profit is not presented as a statutory result.
- Internal cash transfers are not reclassified as operating income. Existing finance rules stand.

## Consequence of the rule

Seed catalog items with a minimum and no ledger row are operationally out of stock. Low stock and smart alerts follow that. The catalog number remains visible on the item page as “catalog qty”, with the sentence that it is not warehouse stock.

## Open decisions

All `DEC-TA2-*` rows in `docs/ANNEX_02_DECISION_REGISTER.md` remain **OPEN**. Backend, auth, GL, messaging, hardware, and backup CRs remain blocked. This repair does not change those statuses.
