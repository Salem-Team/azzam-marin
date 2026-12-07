# Business process validation matrix

**Date:** 2026-12-07  
**Automated suite:** `npm test` — **516 pass / 0 fail**  
**Browser:** Chrome at `http://127.0.0.1:3472` after fresh `npm run build`  
**Production mutations:** not performed on customer data

| Journey | Steps | Domain test | Browser | Result | Notes |
|---|---|---|---|---|---|
| A Procurement | Supplier→PO→GR→stock→PI→AP→RP→cash | `full-process-journey-e2e` / annex-six A | Not re-clicked end-to-end this pass | PASS (domain) | Stock via GR |
| B Sales collect | Customer→QT→SI→stock↓→AR→RP | annex-six D extended: post SI deducts | Item/transfer surfaces checked | PASS | QT convert idempotent; post SI idempotent |
| C Sales return | SI→SR→stock↑ sellable | sales-inventory / annex-six | — | PASS (domain) | Damaged: no stock |
| D Transfer | WH A→B conserve | annex-six E + stock store tests | Chrome available 0; no invalid post | PASS | |
| E Stocktaking | Count→apply adjust | stocktaking-cross-module | — | PASS (domain) | |
| F SPH | PO/PI→history→profit estimate | supplier-price-history tests | — | PASS (domain) | Estimate labeled |
| G Fiscal year | Create→overlap guard→close snapshot | fiscal-years / fiscal-close tests | — | PARTIAL | Hard close DEC OPEN |
| H Partners | Contribution→capital→withdrawal | partners-capital-store tests | Honesty copy updated | PASS (FE capital) | No treasury side-effect |
| I Containers | Shipment→GR path | import-shipment-stock tests | — | PASS (domain) | |
| J Smart alerts | Low stock → alerts | smart-alerts + listLowStockRows | Low-stock page shows no-ledger outs | PASS | |
| K Item documents | IndexedDB attach | item-documents-store tests | — | PASS (domain) | Browser-local only |
| L Catalog import | CSV path | existing import honesty | — | PASS / honest unavailable where faked | |
| M Cost visibility | Mask surfaces | cost visibility module | — | PASS (mask ≠ security) | |

## ITM-0001 process check (browser)

| Step | Observed |
|---|---|
| Open `/items/ITM-0001` | Available **0 L**; catalog **48 L** disclosed |
| Open `/stock-transfers` Main + ITM-0001 | Available in source **0 L**; catalog note 48 L |
| Confirm invalid transfer | Not posted (insufficient); list empty |
| `/low-stock` all warehouses | ITM-0001 **بدون رصيد مخزن** / 0 / out |
