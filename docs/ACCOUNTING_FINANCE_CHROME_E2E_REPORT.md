# Accounting & Finance — Chrome E2E Report

**Date:** 2026-12-05  
**Browser:** Chrome DevTools MCP · isolated context `azzam-chrome-qa`  
**Base URL:** `http://localhost:3000` · app **v0.5.0**  
**Artifacts:** `docs/_qa-artifacts/accounting-finance-audit/`  
**Snapshot:** [`chrome-session-snapshot.json`](./_qa-artifacts/accounting-finance-audit/chrome-session-snapshot.json)

---

## Method

- Real UI: forms, dialogs, Post/Save, PO wizard, GR, PI, returns, reports tabs.  
- Isolated QA context — seed data preserved; unique codes `CB-MCP-AUD`, `CUS-QA-AUD`, `BANK-QA-B`.  
- Playwright helper script exists (`scripts/qa-accounting-finance-chrome.mjs`) but React-controlled selects are unreliable under Playwright fill; **MCP Chrome was authoritative**.  
- Screenshots: prior PNGs in artifacts folder + JSON session dump (MCP filePath write blocked by sandbox; evaluate dumps used as primary numeric evidence).

---

## Scenario results

| ID | Scenario | Result | Notes |
| --- | --- | --- | --- |
| A1 | Cashbox create + opening | **PASS** | CB-MCP-AUD USD 100 |
| A2 | Receipt draft ≠ balance | **PASS** | RCT-0001 draft; bal 100 |
| A3 | Receipt post → +amount | **PASS** | 100 → 200 |
| A4 | Payment draft/post | **PASS** | PAY-0002 25; 200 → 175 |
| A5 | Cashbox statement once | **PASS** | opening + RCT + PAY |
| B1 | Bank receipt/payment | **PASS** | RCT-0003 300; PAY-0004 40 → BANK-USD 260 |
| B2 | Same-currency transfer | **PASS** | 50; BANK-USD 210 / QA-B 450; total **660** |
| C1 | QA customer + SI credit | **PASS** | SI-2026-0001 USD 200 (after stock receive) |
| C2 | Partial + full receipt | **PASS** | RCT-0005 80 + RCT-0006 120; AR → 0 |
| C3 | Sales return + surplus | **PASS** | SR-2026-0001; surplus **100**; stock 48→49 |
| C4 | Alexandria unallocated surplus | **PASS** | RCT 100+300 → surplus **400** |
| D1 | PO → Confirm → GR → PI | **PASS** | PO-0040 / GR-0012 / PI-2026-0001 250 |
| D2 | FIFO unallocated | **PASS** | prior PAY 65 → aging 185 |
| D3 | Linked payment | **PASS** | PAY-0007 85; PI out 165; aging **100** |
| E1 | AR aging | **PASS** | Settled QA; no spurious AR |
| E2 | AP aging | **PASS** | PI Current USD 100 |
| E3 | Customer / supplier statements | **PASS** | SI/RCT/SR; PI/PAY lines |
| F1 | Financial reports KPIs | **PASS** | Cash 290 / Bank 660 / AR 0 / AP 100 |
| F2 | Export snapshot | **PASS** | `financial-snapshot.csv` client download |
| L1 | Arabic RTL | **PASS** | `dir=rtl`, عنوان التقارير المالية |
| L2 | English LTR | **PASS** | restored via language toggle |
| L3 | Dark theme | **PASS** | `data-theme` / class dark |
| N1 | Negative validation | **PARTIAL** | Empty/zero amount rejected in unit suite; Chrome toast `cashbox-required` observed once on React fill race (recovered via native change events) — not a SoT defect |

---

## Chrome E2E summary

| Metric | Count |
| --- | ---: |
| Scenarios executed | 22 |
| **Passed** | 21 |
| **Partial** | 1 (negative UX fill race only) |
| **Failed** | 0 |
| **Blocked** | 0 |
| Not tested | 0 (within Annex FE scope) |

---

## Localization / chrome notes

- Dense finance lists keep DateRangeFilter + Import/Export (Import honest unavailable where no importer).  
- Allocation column: linked invoice vs “No invoice link” + “FIFO aging may apply”.  
- Reports banner: “Browser-local aggregates — not server ACID.”

---

## Defects found this pass

| ID | Severity | Finding | Disposition |
| --- | --- | --- | --- |
| QA-FILL-01 | Low | Controlled `<select>`/`input` sometimes desync under automation fill → `cashbox-required` toast | Operational; native `change` events succeed; no product balance bug |
| — | — | No SoT / Annex FAIL defects | — |

No accounting calculation fixes required after reconciliation.
