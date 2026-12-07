# Business process validation matrix

**Date:** 2026-12-07  
**Automated suite:** `npm test` — 513 pass, 0 fail.  
**Browser:** `http://127.0.0.1:3471` after `npm run build`, Arabic UI.

| Journey | Expected effect | Evidence | Result |
|---|---|---|---|
| A Procurement → stock → AP → payment | PO, receipt, stock, invoice, payment stay linked; receipt is idempotent by `clientRequestId` | `src/lib/full-process-journey-e2e.test.ts`, `goods-receipts-store` | PASS in unit suite. Not re-clicked in this browser session. |
| B Sales → stock → AR → receipt | Invoice issues stock once via `operationId`; AR follows the invoice | `full-process-journey-e2e.test.ts`, `sales-inventory.test.ts` | PASS in unit suite. |
| C Sales return | Sellable return restores stock and credits the customer from invoice nets | `full-process-journey-e2e.test.ts`, `bp-bl-ui-closure.test.ts` | PASS in unit suite. |
| D Warehouse transfer | Source available is ledger qty. Confirm above that qty fails. A posted transfer conserves total. Repeat operation id does not double-move. | `item-on-hand.test.ts` (10.5 → 8.25 + 2.25). Browser: main warehouse + ITM-0001 shows available **0 L** and catalog note **48 L**. Submit of 1 L shows «رصيد غير كافٍ في المخزن المصدر» and leaves the transfer list empty. | PASS |
| E Stocktaking | Count baseline is ledger, never catalog seed. Approved variance posts one adjustment. | `stocktaking-store.ts` comment and existing stocktaking tests in the 513 suite | PASS in unit suite. Catalog seed is not a count baseline. |
| F Supplier price history | Purchase prices stay historical and do not overwrite item master cost by themselves | existing purchasing / price-history tests in the 513 suite | PASS in unit suite. Cost basis policy remains `DEC-TA2-COST-01` OPEN. |
| G Fiscal year | Period filter and close snapshot are frontend records. No statutory GL close. | existing fiscal tests in the 513 suite | PASS as frontend snapshot only. `DEC-TA2-FY-*` and `DEC-TA2-GL-01` stay OPEN. |
| H Annex 02 links | Alerts read `listLowStockRows` (now ledger). Documents stay in browser storage. Import duplicate policy stays the explicit user choice. | `smart-alerts.ts` uses `listLowStockRows`. Decision register unchanged. | PASS for the stock-alert source. Other Annex 02 decisions stay OPEN. |

## ITM-0001 browser check

| Step | Observed |
|---|---|
| `/items/ITM-0001` | Available qty **0 L**. Note: catalog qty **48 L** is not warehouse stock. Overview cards: warehouse 0, catalog 48, reserved not tracked, min 20. |
| `/stock-transfers`, source main warehouse, item ITM-0001 | Available in source **0 L**. Same catalog note **48 L**. |
| Confirm qty 1 | Error «رصيد غير كافٍ في المخزن المصدر». No transfer row created. |

The two screens now agree on operational available quantity. They do not both show 48, because 48 is not in any warehouse.
