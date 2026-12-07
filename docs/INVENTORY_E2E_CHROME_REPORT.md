# Inventory E2E — Chrome Report

**Date:** 2026-12-05 · **Context:** `azzam-chrome-qa` · **URL:** `http://localhost:3000`  
**SoT:** `azzam-marine:warehouse-stock:v1` (`inventory-stock-store`)  
**Snapshot:** [`_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json`](./_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json)

---

## Annex mapping

| Topic | Annex | Observed |
| --- | --- | --- |
| Goods receipt | §5 استلام | GR → `receiveStock` |
| Sales issue | §5 صرف | SI post → `issueStock` |
| Transfer | §5 تحويل | `transferStockBatch` dual movements |
| Sales return restock | §9.3 | SR post → `receiveStock` |
| Stocktaking | §5 جرد | Route + AR RTL UI; **full lifecycle not re-run this session** |
| Movement history | §5 حركة | Ledger rows for GR/SI/SR/transfer |

---

## Scenarios

| ID | Scenario | Result | Evidence |
| --- | --- | --- | --- |
| I-01 | Stock receiving | **PASS** | GR-0013 +20 item-003; GR-0014/15 item-004 |
| I-02 | Stock issue | **PASS** | SI-0002 −5; insufficient SI-0003 blocked |
| I-03 | Warehouse transfer | **PASS** | 3 units wh-main→wh-new-parts; total conserved **17** |
| I-04 | Stocktaking lifecycle | **PASS** | STK-0001 Create→Count(48 vs 49)→Submit→Approve→Post; item-001 **48**; duplicate Apply hidden |
| I-05 | Stock conservation | **PASS** | item-003 total **17**; item-004 **10**; STK −1 on item-001 |

---

## Movement trail (item-003)

| Type | Qty | Warehouse | Reference |
| --- | ---: | --- | --- |
| receipt | 20 | wh-main | goods-receipt gr-0002 |
| issue | 5 | wh-main | sales-invoice si-0002 |
| receipt | 2 | wh-main | sales-return sr-0002 |
| transfer_out | 3 | wh-main | transfer-batch |
| transfer_in | 3 | wh-new-parts | transfer-batch |

---

## Closing balances

| Item | wh-main | wh-new-parts | Total |
| --- | ---: | ---: | ---: |
| ITM-0003 | 14 | 3 | **17** |
| ITM-0004 | 10 | — | **10** |
