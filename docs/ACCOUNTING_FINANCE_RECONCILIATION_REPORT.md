# Accounting & Finance — Independent Reconciliation Report

**Date:** 2026-12-05  
**Method:** Expected balances computed from executed Chrome transactions (not copied from KPI cards), then compared to SoT stores + UI.  
**Evidence:** [`chrome-session-snapshot.json`](./_qa-artifacts/accounting-finance-audit/chrome-session-snapshot.json)

---

## Transaction ledger (QA session)

### Cashbox CB-MCP-AUD (USD)

| Step | Tx | Δ | Running |
| --- | --- | ---: | ---: |
| Opening | create cashbox | +100 | 100 |
| Draft RCT-0001 | (no effect) | 0 | 100 |
| Post RCT-0001 | receipt | +100 | 200 |
| Draft PAY-0002 | (no effect) | 0 | 200 |
| Post PAY-0002 | payment | −25 | 175 |
| Post RCT-0005 | receipt | +80 | 255 |
| Post RCT-0006 | receipt | +120 | 375 |
| Post PAY-0007 | payment | −85 | **290** |

### Bank BANK-USD (USD)

| Step | Tx | Δ | Running |
| --- | --- | ---: | ---: |
| Opening | seed | 0 | 0 |
| Post RCT-0003 | receipt | +300 | 300 |
| Post PAY-0004 | payment | −40 | 260 |
| Transfer out | to BANK-QA-B | −50 | **210** |

### Bank BANK-QA-B (USD)

| Step | Tx | Δ | Running |
| --- | --- | ---: | ---: |
| Opening | create | +400 | 400 |
| Transfer in | from BANK-USD | +50 | **450** |

**Company bank total:** 210 + 450 = **660** (conserved across transfer).

### Customer AR — CUS-QA-AUD

| Step | Effect | Outstanding | Surplus |
| --- | --- | ---: | ---: |
| Post SI-2026-0001 credit 200 | +AR | 200 | 0 |
| Post RCT-0005 linked 80 | −AR | 120 | 0 |
| Post RCT-0006 linked 120 | −AR | 0 | 0 |
| Post SR-2026-0001 (1×100) after settle | credit | 0 | **100** |

### Customer surplus — Alexandria (unallocated receipts)

| Tx | Amount | Surplus |
| --- | ---: | ---: |
| RCT-0001 | 100 | 100 |
| RCT-0003 | 300 | **400** |

### Supplier AP — Yanmar

| Step | Effect | PI outstanding field | FIFO AP (aging) |
| --- | --- | ---: | ---: |
| Unallocated PAY-0002+0004 | prepaid pool | — | credit 65 |
| Post PI-2026-0001 250 | AP | 250 | 250 − 65 = **185** |
| Linked PAY-0007 85 | reduce PI | **165** | 165 − 65 = **100** |

---

## Reconciliation table

| Metric | Opening | Transactions (net) | Expected Closing | Actual Closing | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Cashbox CB-MCP-AUD | 100 | +100−25+80+120−85 | 290 | 290 | **PASS** |
| Cashbox MAIN | 0 | 0 | 0 | 0 | **PASS** |
| Bank BANK-USD | 0 | +300−40−50 | 210 | 210 | **PASS** |
| Bank BANK-QA-B | 400 | +50 | 450 | 450 | **PASS** |
| Total Cash (USD) | 100 | +190 | 290 | 290 (reports) | **PASS** |
| Total Banks (USD) | 400 | +260 | 660 | 660 (reports) | **PASS** |
| Customer AR (QA) | 0 | +200−200 | 0 | 0 | **PASS** |
| Customer credit surplus (QA) | 0 | +100 return | 100 | 100 | **PASS** |
| Customer credit surplus (Alex) | 0 | +400 | 400 | 400 | **PASS** |
| Supplier AP (Yanmar FIFO) | 0 | +250−65−85 | 100 | 100 (reports/aging) | **PASS** |

### Statements / aging / reports

| Check | Expected | Actual | Result |
| --- | --- | --- | --- |
| Customer statement QA | SI 200; RCT 80+120; SR 100 | Matches | **PASS** |
| Supplier statement Yanmar | PI 250; PAY 25+40+85 | Matches | **PASS** |
| AP aging | USD 100 Current | Matches | **PASS** |
| Financial reports AR/AP/Cash/Bank | 0 / 100 / 290 / 660 | Matches | **PASS** |

---

## Discrepancies

**None unexplained.**  
Noted by design: `purchaseInvoice.outstandingAmount` (165) is the **explicit-link residual**; FIFO aging (100) further applies unallocated payments — UI labels distinguish the two (DEF-08).

---

## Verdict

**Financial reconciliation: PASS** for cash, banks, AR, AP, surplus, statements, aging, and reports under FE SoT.
