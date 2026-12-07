# Cross-Module Financial & Inventory Reconciliation

**Date:** 2026-12-05 (final closure)  
**Method:** Independent expected balances from executed Chrome transactions in `azzam-chrome-qa` — not copied from KPI cards alone.  
**Evidence:** [`_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json`](./_qa-artifacts/integrated-business-cycle/chrome-session-snapshot.json)

---

## Inventory — ITM-0003

| Warehouse | Opening | Receipts | Issues | Returns | Transfers | Adjustments | Expected | Actual |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| wh-main | 0 | +20 | −5 | +2 | −3 | 0 | **14** | **14** |
| wh-new-parts | 0 | 0 | 0 | 0 | +3 | 0 | **3** | **3** |
| **Total** | **0** | **20** | **5** | **2** | **0 net** | **0** | **17** | **17** |

## Inventory — ITM-0004

| Warehouse | Opening | Receipts | Expected | Actual |
| --- | ---: | ---: | ---: | ---: |
| wh-main | 0 | +6 +4 | **10** | **10** |

## Inventory — ITM-0001 (stocktaking)

| Warehouse | Opening | STK adj | Expected | Actual |
| --- | ---: | ---: | ---: | ---: |
| wh-main | 49 | −1 (STK-0001) | **48** | **48** |

---

## Purchasing and AP

| Supplier | PO Total | GR Qty | PI Total | Payments | Expected AP | Actual AP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| QA SUP-2444 | 400 (+100 Coolant PO open) | 20 (+10 Coolant) | **400** | 200+200 | **0** | **0** |
| Yanmar (prior) | 250 | 5 | prior | prior | **100** | **100** |

---

## Sales and AR

| Customer | Invoice | Returns | Receipts | Expected AR | Surplus | Actual |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| QA-INT-2026-CUS-001 | 250 | 100 | 250 | **0** | **100** | matches |

---

## Treasury (USD)

| Account | Opening | Receipts | Payments | Expected | Actual |
| --- | ---: | ---: | ---: | ---: | ---: |
| CB-MCP-AUD | 290 | +250 | 0 | **540** | **540** |
| BANK-QA-B | 450 | 0 | −200 −200 | **50** | **50** |
| BANK-USD | 210 | 0 | 0 | **210** | **210** |
| **Total** | **950** | **250** | **400** | **800** | **800** |

---

## Verdict

**No unexplained differences.** Stocktaking adjustment and full supplier settlement included.
