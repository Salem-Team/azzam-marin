# Master Requirements Verification Matrix (2026-12-08)

**Authority:** `TECHNICAL_ANNEX.md` + `TECHNICAL_ANNEX_02.md` (unchanged).  
**Living row-level registry:** `FINAL_ANNEX_01_02_COMPLETION_MATRIX.md`  
**Decisions:** `ANNEX_02_DECISION_REGISTER.md` (all `DEC-TA2-*` **OPEN**)  
**This document:** verification refresh after master QA + remediation — does not rewrite annex text.

## Status vocabulary (mandatory)

`PASS` · `PARTIAL` · `FAIL` · `BLOCKED` · `NOT_IMPLEMENTED` · `NOT_TESTED` · `OUT_OF_ANNEX` · `WAITING_FOR_CLIENT_DECISION` · `WAITING_FOR_APPROVED_CR`

`PASS` requires acceptance behavior evidence — not HTTP 200 alone.

## Current verification evidence

| Evidence | ID / result |
|----------|-------------|
| Chrome business walk (post-fix) | `walk-1796734892214` · `ok=true` · 58 steps · 0 defects · 0 console errors · base `http://127.0.0.1:3478` |
| Chrome walk (pre-fix same day) | `walk-1796734298226` · `:3475` |
| Automated suite | **538** pass / 0 fail |
| Domain / integrity journeys | 15/15 focused + full suite |
| Typecheck / lint / build | PASS |

## Annex 01 — FE-authorized vs strict contractual

| Lens | PASS | PARTIAL | BLOCKED | Denom | Strict PASS% |
|------|-----:|--------:|--------:|------:|-------------:|
| FE-authorized closable | 307 | 0 | 0 | 307 | **100%** |
| Strict contractual (incl. BLOCKED/PARTIAL) | 307 | 5 | 26 | 338 | **90.8%** |

Row detail: see `FINAL_ANNEX_01_02_COMPLETION_MATRIX.md` §1.  
Remediation deltas affecting Annex 01 BL/BP:

| Requirement theme | Prior risk | Current result | Evidence |
|-------------------|------------|----------------|----------|
| Inventory / sales posting integrity (duplicate lines) | Silent under-issue / AP inflate | **PASS** reject | `duplicate-line-integrity.test.ts` |
| Supplier purchase totals SoT | Seed money in UI | **PASS** live ledger | suppliers UI + live helpers |
| Import shipment arrival vs partial GR | False arrived | **PASS** | `import-shipment-partial-arrival.test.ts` |
| Profit mixed currency | Silent mix | **PASS** USD normalize | `profit-reports.ts` |
| Purchase-to-supplier return | N/A | **OUT_OF_ANNEX** | `CR-PURCHASE-RETURN-01` |
| Server AuthN/AuthZ | — | **BLOCKED** | `CR-AUTH-01` |

## Annex 02 — FE interim vs exact contractual

| Lens | PASS | PARTIAL (DEC/exact) | BLOCKED | Denom |
|------|-----:|--------------------:|--------:|------:|
| FE surfaces + honesty-labeled interim | 293 | — | 9 | 302 |
| Exact contractual AC | 241 | 52 | 9 | 302 |

All `DEC-TA2-*` remain **WAITING_FOR_CLIENT_DECISION** / OPEN — interim implementations stay labeled; not silent policy selection.

## Business process cycles (Chrome + domain)

| Cycle | Result | Evidence |
|-------|--------|----------|
| A Procurement | PASS | Walk + journey |
| B Sales | PASS | Walk + journey |
| C Sales return | PASS | Walk + journey |
| D Quotation / PDF | PASS | Walk |
| E Warehouse transfer | PASS | Walk |
| F Stocktaking | PASS | Walk |
| G Finance / cash flow | PASS | Domain + walk funding |
| H–M Annex 02 surfaces | PASS FE / PARTIAL exact DEC | Walk surfaces + domain |

## Chrome column (all walk steps)

Every step in `docs/FULL_PROCESS_CHROME_WALK_RESULT.json` (`runId=walk-1796734892214`) recorded `level=pass` or intentional OUT_OF_ANNEX note for purchase return. Console errors array empty.

## How to read with the full matrix

1. Use this file for **scorecard + evidence pointers** after the 2026-12-08 master pass.  
2. Use `FINAL_ANNEX_01_02_COMPLETION_MATRIX.md` for **per-requirement IDs**.  
3. Use `MASTER_BUSINESS_QA_FINAL_REPORT.md` for executive / financial / mock-data / changed-files closure.  
4. Never mark BLOCKED/DEC rows PASS without approved CR/decision + re-verification.
