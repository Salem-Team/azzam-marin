# Full Process Journey — Annex 01 + 02 Integration Evidence

> **Date:** 2026-12-07  
> **Authoritative base URL:** `http://127.0.0.1:3475`  
> **Run ID:** `walk-1796651762835` (JSON + this MD + matrix = **same execution**)  
> **Scope:** Genuine browser business ops with store before/after + financial integrity  
> **Honesty:** Frontend-only. Does **not** claim server AuthN/AuthZ, messaging, GL, hardware, backup, or exact net profit.

---

## 1. Verdict

| Gate | Result |
|------|--------|
| Continuous store journey | **PASS** |
| Domain six-cycle A–F | **6/6 PASS** |
| Financial integrity funding test | **PASS** |
| Combined domain + integrity | **8/8 PASS** |
| Playwright browser business walk | **PASS** (`ok=true`, 58 steps, **0** console errors) |
| React hydration #418 on journey routes | **Cleared** (SPH / profit / profitability gated with `useClientMounted`) |
| Auth login verification | **NOT_RUN** (`CR-AUTH-01`) |
| Purchase-to-supplier return | **OUT_OF_ANNEX** (`CR-PURCHASE-RETURN-01`) |

---

## 2. Financial integrity — funding source

### Prior defect (walk-1796650449390)

`A.fund.draft` created a **fictitious customer receipt** (`type: receipt`, `partyType: customer`, `partyId: cus-alexandria-marine`, `salesInvoiceId: null`, amount 450) solely to inflate cash before paying a supplier PI.

Answers to investigation:

| # | Finding |
|---|---------|
| 1 | Test shortcut: UI defaulted to customer receipt to fund treasury |
| 2 | Customer was **not** owed that amount (unallocated / no SI) |
| 3 | Posted receipt **would** raise `totalReceipts` and AR credit surplus under `finance-balances` rules |
| 4 | It was **posted** (not draft-only) in that run |
| 5 | Yes — false customer payment history / party posting |
| 6 | Cash arithmetic matched only because receipt + payment cancelled; **classification was wrong** |
| 7 | Supplier payment did link the PI in that run |
| 8 | USD→USD same currency; no FX path exercised |

### Corrected mechanism (this run)

**Approved FE funding:** disposable cashbox with **opening balance** (`referenceType: adjustment` / “Opening balance”).

| Check | Result |
|-------|--------|
| Funding source | `cashbox_opening_balance` · `WALK*` · balance 450 USD |
| New RP vouchers at fund time | **0** |
| Customer AR / receipts unchanged by funding | **PASS** |
| Supplier payment `PAY-0001` | `purchaseInvoiceId=pi-*`, `cashboxId` = opening box, USD 450 |
| Opening box after pay | **0** |
| SI collection | Separate **linked** customer receipt on `cb-main` (real SI) |

Regression: `src/lib/financial-integrity-funding.test.ts` + domain journeys updated (no fake fund receipts).

---

## 3. React hydration #418

| Item | Detail |
|------|--------|
| Error | Minified React #418 (text mismatch) |
| Routes (prior run) | `/supplier-purchase-prices`, `/reports/profit`, `/reports/profitability-dashboard` |
| Root cause | Soft-nav SSR HTML used empty `getServerSnapshot` while client stores were **already hydrated** from earlier journey pages → KPI/table text differed on first paint |
| Fix | `useClientMounted()` gates store-derived rows/totals (same pattern as alerts / finance reports) |
| Re-verify | This run `consoleErrors: []` |

---

## 4. Quotation PDF (was PARTIAL)

| Item | Detail |
|------|--------|
| Prior PARTIAL | Convert calls `router.push(sales-invoices)` — PDF checked after leave |
| Fix | Download PDF on **accepted** list row **before** convert; confirm PDF still on list after return |
| Content | Number + total present (947 bytes). **Minimal text PDF** — no logo chrome (annex FE path; not a branding regression claim) |

---

## 5. Browser transaction ledger (this run)

| Cycle | Evidence |
|-------|----------|
| A | PO→confirm→GR +10→PI post AP 450→**opening cashbox fund**→pay clears AP |
| B | SI post stock −3; AR +234; linked receipt on MAIN; cash +234 |
| C | SR +1 stock; purchase return NOT_RUN |
| D | QT PDF + convert→SI link; stock unchanged until SI post |
| E | Transfer ±2 |
| F | Stocktaking apply exact qty |
| A02 | Surfaces + SPH data + profit estimate honesty |

Raw JSON: [`FULL_PROCESS_CHROME_WALK_RESULT.json`](./FULL_PROCESS_CHROME_WALK_RESULT.json)  
Matrix: [`BROWSER_BUSINESS_E2E_ACCEPTANCE_MATRIX.md`](./BROWSER_BUSINESS_E2E_ACCEPTANCE_MATRIX.md)

---

## 6. Open exclusions

- All `DEC-TA2-*` OPEN  
- `CR-AUTH-01`, `CR-PURCHASE-RETURN-01`  
- Net profit / GL / server audit not claimed  
- Exit 137 = intentional SIGKILL ≠ test fail  

---

## 7. Related

- `docs/FINAL_SYSTEM_ACCEPTANCE_REPORT.md`
- `docs/ANNEX_02_DECISION_REGISTER.md`
- `docs/TECHNICAL_ANNEX.md` / `TECHNICAL_ANNEX_02.md`
