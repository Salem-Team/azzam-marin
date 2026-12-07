# Final QA Residual Reconciliation — AZZAM MARINE ERP

**Date:** 2026-12-05 · Context `azzam-chrome-qa`  
**Scope:** DEF-FS-004 PI/AP clarity · shipment KPI · treasury/stock reconfirm after residual Chrome

---

## 1. DEF-FS-004 — PI outstanding 165 vs AP 100

### Sources

| Concept | Source | PI-2026-0001 |
| --- | --- | ---: |
| Invoice total | `purchaseInvoiceTotal` (5 × 50) | **250** |
| Linked payments | Posted RP with `purchaseInvoiceId=pi-0001` (PAY-0007) | **85** |
| Linked outstanding | `invoice.outstandingAmount` (decrements on linked pay only) | **165** |
| Unallocated payments | PAY-0002 (25) + PAY-0004 (40), same supplier+currency | **65** |
| FIFO absorbed | linkedOutstanding − agingRemaining | **65** |
| AP aging remaining | `listApAgingRows` / `postedPurchaseInvoiceOutstandingByCurrency` | **100** |

### Independent check

```
250 − 85 (linked) = 165  → linked outstanding  ✓
165 − 65 (FIFO unallocated) = 100  → AP aging  ✓
Supplier balances “AP aging balance” = 100  ✓
Statement lines: invoice debit 250 + payment credits 85+25+40  ✓
```

**Verdict:** Not a calculation defect. Two legitimate concepts. UI now labels both (see closure report). Values **must not** be force-merged.

Regression: `src/lib/accounts-payable-breakdown.test.ts` asserts 165 vs 100 split.

---

## 2. Treasury & inventory (post residual Chrome)

| Metric | Value | Match |
| --- | ---: | --- |
| Cash MCP + Main | 540 + 0 | ✓ |
| Banks | 50 + 210 | ✓ |
| Treasury USD | **800** | ✓ |
| Stock qty sum | **80** (48+5+14+3+10) | ✓ |
| item-003 WH split | 14 + 3 = 17 | ✓ conservation |
| AR outstanding | 0 | ✓ |
| AP Yanmar (derived) | 100 | ✓ |

Residual creates (SHP draft, PAY draft 10.555, cancelled zero SI) did **not** move posted stock/treasury.

---

## 3. Shipments KPI

| Before | After |
| --- | --- |
| Demo `SHIPMENT_STATUS` count **3** | Live `countInTransitImportShipments()` → **1** (SHP-0001 draft) |
| Card fabricated demo when empty | Honest empty / live zeros |

---

## 4. Persistence

| Store | Reload |
| --- | --- |
| Document numbering quotation next=88 | UI **QT-0088** after DEF-FS-007 |
| Company phone QA-RES in LS | Follow-store form after DEF-FS-007 |
| Warehouse / cash / banks | Unchanged |
