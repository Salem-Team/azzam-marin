# Autonomous E2E QA — Requirements Verification Matrix

**Date:** 2026-12-08 · App `0.7.3` · Base `http://127.0.0.1:3479`  
**Chrome walk:** `walk-1796736181452`  
**Living annex registries:** `FINAL_ANNEX_01_02_COMPLETION_MATRIX.md` · `ANNEX_02_DECISION_REGISTER.md`  
**Statuses:** PASS · PARTIAL · FAIL · BLOCKED · NOT_IMPLEMENTED · NOT_TESTED · OUT_OF_ANNEX · WAITING_FOR_CLIENT_DECISION · WAITING_FOR_APPROVED_CR

## Scorecard (unchanged denominators; revalidated)

| Lens | PASS | Denom | % |
|------|-----:|------:|--:|
| Annex 01 FE-authorized | 307 | 307 | 100% |
| Annex 01 strict contractual | 307 | 338 | 90.8% |
| Annex 02 FE + DEC interim | 293 | 293 | 100% |
| Annex 02 exact contractual | 241 | 302 | ~79.8% |

## Process / capability verification (this Chrome pass)

| ID / Theme | Module | Expected | Actual | Evidence | Result |
|------------|--------|----------|--------|----------|--------|
| BP-A | Procurement | PO→GR→PI→AP→Pay | Stock +450 then AP clear via opening-funded pay | walk A.* | PASS |
| BP-B | Inventory | Transfer conserves qty; stocktaking matches | Source −2 dest +2; count matches ledger | walk E/F | PASS |
| BP-C | Sales | SI posts stock↓ AR↑; receipt clears | Deltas asserted | walk B.* | PASS |
| BP-D | Sales return | Restock eligible qty | Stock restored | walk C.sr.* | PASS |
| BP-QT | Quotation PDF | Downloadable; survives convert | PDF bytes with number+total | walk D.qt.* | PASS |
| BP-E | Import partial | Partial GR ≠ full arrived | Domain regression | import-shipment-partial-arrival | PASS |
| BP-F | Treasury integrity | No fake customer receipt funding | Opening cashbox only | walk A.fund.* | PASS |
| BP-G | Dashboard/reports | Live stores; no seed money | Suppliers USD 0; profit honesty | Chrome interactive | PASS |
| TA2-PFI | Profit | Estimate + honesty | Labels present | profit page screenshot | PASS / WAITING DEC |
| TA2-CF | Cash flow | Surface + formula | Tab opened; domain identity | walk A02.cashflow | PASS |
| TA2-FY/PIC/APW/CSM | FY/Partners/Approvals/Containers | FE surfaces | Loaded | walk A02.surface/* | PASS FE |
| TA2-SAN | Alerts | Live thresholds interim | Page loaded | walk A02.alerts | PASS / WAITING DEC |
| CR-PURCHASE-RETURN | Supplier return | Out of annex | 404 | walk + sweep | OUT_OF_ANNEX |
| CR-AUTH-01 | AuthN | Server auth | Not exercised | walk authClaim | BLOCKED / NOT_TESTED |

## Route coverage

52 navigation routes exercised (`route-console-sweep`). Effective pass **52/52** after correcting suppliers locator false positive. Unexplained console errors: **0**.
