# Cross-module requirements matrix

**Date:** 2026-12-07  
Line-level Annex IDs stay in `docs/REQUIREMENTS_TRACEABILITY.md` and `docs/TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md`. This matrix is the integration view. It does not mark backend or open-decision rows as complete.

| Relationship | Store / rule | Test evidence | Status |
|---|---|---|---|
| Goods receipt → warehouse stock | `goods-receipts-store` → `receiveStock` | journey e2e, goods-receipt tests | Frontend PASS. Idempotent on `clientRequestId`. |
| Purchase invoice → AP | purchasing / AP stores | journey e2e | Frontend PASS. Not a GL. |
| Transfer → source and destination | `transferStock` / `transferStockBatch` | `inventory-stock-store.test.ts`, `item-on-hand.test.ts`, browser ITM-0001 | PASS. Catalog seed cannot be transferred. |
| Adjustment / stocktake → ledger | `issueStock` / `receiveStock`, stocktake baseline is ledger | stock store + stocktaking tests | PASS |
| Sales invoice → stock and AR | `issueStock` with operation id | `sales-inventory.test.ts` | PASS. Cannot deduct catalog seed. |
| Sales return → stock and credit | return posting | journey e2e, closure test | PASS for the implemented sellable path. `DEC-TA2-PFI-RET` stays OPEN. |
| Purchase return → stock and supplier | purchasing return path in existing stores | journey / purchasing tests | Frontend PASS where the suite covers it. |
| Item details → warehouse balances | `resolveItemOnHand` + balance rows | browser ITM-0001, item-on-hand tests | PASS after this repair |
| Low stock → smart alerts | `listLowStockRows` → `computeSmartAlerts` | low-stock uses ledger qty | PASS. Seed items with no ledger alert as out. |
| Supplier price history → documents | price history store | purchasing tests | PASS as history. Does not set a valuation policy. |
| Inventory reports → ledger | `inventory-reports.ts` | overview tests reject catalog fill | PASS |
| Customer receipt → AR and cash | finance stores | journey e2e | Frontend PASS |
| Supplier payment → AP and cash | finance stores | journey e2e | Frontend PASS |
| Internal transfer vs income | finance rules | existing finance tests | PASS as implemented. Not re-audited click-by-click in this session. |
| Opening balances / fiscal close | fiscal stores | fiscal tests | Frontend snapshot only. Decisions OPEN. |
| Partner capital | partner store | Annex 02 tests in the suite | Frontend PASS. `DEC-TA2-PIC-*` OPEN. |
| Container / shipment | shipment store | closure test for ship date | Frontend PASS. `DEC-TA2-CSM-*` OPEN. |
| Item documents | IndexedDB store | existing document tests | Browser-local. `DEC-TA2-IDA-PERSIST` OPEN. |
| CSV import | catalog import with explicit duplicate choice | import tests | PASS for the frontend path. `DEC-TA2-XIE-DUP` still requires the user’s choice at commit. |
| Profitability | estimate helpers | profit tests | Estimate only while `DEC-TA2-COST-01` is OPEN. |

Contractual overall status is not 100%. Frontend deliverable coverage for the stock identity bug is fixed. Backend, GL, authz, messaging, hardware, and backup remain excluded.
