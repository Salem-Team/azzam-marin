# Cross-module requirements touched by ITM-0001

> **Date:** 2026-12-07

| Relationship | Status after this investigation |
|--------------|----------------------------------|
| Item details ↔ warehouse ledger | **FAIL → repaired** (labels). Ledger math unchanged. |
| Stock transfer ↔ `getStockQty` | **PASS** (was already warehouse-scoped) |
| GR / SI / SR / transfer / stocktake ↔ ledger | Prior cycle tests remain the evidence. Not re-run in the browser in this pass. |
| Annex 02 profitability, cash, alerts | Not implicated by this quantity-label bug. Not freshly re-browsed. |

Previous “integration 100%” is **withdrawn as a fresh claim** until a full relationship re-walk is executed. The repaired identity rule is covered by `item-on-hand.test.ts`.
