# Business process validation matrix

**Date:** 2026-12-07  
**Automated suite:** `npm test` — 513 pass, 0 fail.  
**Browser:** Chrome at `http://127.0.0.1:3471` after `npm run build`.

| Journey | Expected effect | Evidence | Result |
|---|---|---|---|
| A Procurement → stock → AP → payment | PO, receipt, stock, invoice, payment stay linked; receipt is idempotent by `clientRequestId` | `src/lib/full-process-journey-e2e.test.ts`, `goods-receipts-store` | PASS in unit suite. Not re-clicked in this browser session. |
| B Sales → stock → AR → receipt | Invoice issues stock once via `operationId`; AR follows the invoice | `full-process-journey-e2e.test.ts`, `sales-inventory.test.ts` | PASS in unit suite. |
| C Sales return | Sellable return restores stock and credits the customer from invoice nets | `full-process-journey-e2e.test.ts`, `bp-bl-ui-closure.test.ts` | PASS in unit suite. |
| D Warehouse transfer | Source available is ledger qty. A posted transfer conserves total. A second click does not move the quantity again. Item, report, and refresh show the same split. | Chrome: empty ledger shows 0 on details and transfer (catalog 48 is a note). Receipt 10 L to main. Transfer 2.5 L clicked twice → main 7.5, new parts 2.5, one out and one in. Item total 10. Report `WH-MAIN 7.5` / `WH-NEW 2.5`. Reload keeps the ledger. | PASS |
| E Stocktaking | Count baseline is ledger, never catalog seed. Approved variance posts one adjustment. | `stocktaking-store.ts` comment and existing stocktaking tests in the 513 suite | PASS in unit suite. Catalog seed is not a count baseline. |
| F Supplier price history | Purchase prices stay historical and do not overwrite item master cost by themselves | existing purchasing / price-history tests in the 513 suite | PASS in unit suite. Cost basis policy remains `DEC-TA2-COST-01` OPEN. |
| G Fiscal year | Period filter and close snapshot are frontend records. No statutory GL close. | existing fiscal tests in the 513 suite | PASS as frontend snapshot only. `DEC-TA2-FY-*` and `DEC-TA2-GL-01` stay OPEN. |
| H Annex 02 links | Alerts read `listLowStockRows` (now ledger). Documents stay in browser storage. Import duplicate policy stays the explicit user choice. | `smart-alerts.ts` uses `listLowStockRows`. Decision register unchanged. | PASS for the stock-alert source. Other Annex 02 decisions stay OPEN. |

## ITM-0001 Chrome check

| Step | Observed |
|---|---|
| Before any ledger row | Details available **0 L**. Transfer from main warehouse **0 L**. Catalog **48 L** shown only as a note. |
| Receipt 10 L to main | Ledger `wh-main` = 10. One receipt movement. |
| Transfer 2.5 L, clicked twice | Main **7.5**, spare-parts warehouse **2.5**. Total 10. Second click did not add a second pair of movements. |
| Item inventory + report + reload | Same 7.5 / 2.5 / 10. Report marks the item low against min 20. |

The screens agree on the ledger. They do not display 48 as available quantity.
