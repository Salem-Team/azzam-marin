# Browser Business E2E — Acceptance Matrix

**Run ID:** `walk-1796651762835`  
**Base URL:** `http://127.0.0.1:3475`  
**Script:** `scripts/full-process-chrome-walk.mjs`  
**Raw JSON:** [`FULL_PROCESS_CHROME_WALK_RESULT.json`](./FULL_PROCESS_CHROME_WALK_RESULT.json)  
**Artifacts:** `docs/_qa-artifacts/final-system-acceptance/`  
**Architecture:** Frontend-only · isolated Playwright context · disposable localStorage  
**Auth claim:** **NOT_RUN** — opens `/dashboard`; no AuthN/AuthZ (`CR-AUTH-01`)  
**Console errors:** **0** (including React #418)  

Legend: Screen loaded · UI interaction · Transaction saved · Transaction posted · Store updated · Cross-module · Browser assertion

---

## Financial integrity (funding)

| Step | Before → After | Expected | Levels | Assert |
|------|----------------|----------|--------|--------|
| Create opening cashbox | new box balance 0→450 | opening movement | UI · Store | PASS |
| Customer AR / receipts at fund | unchanged | no fictitious collection | Cross · Assert | PASS |
| RP voucher count at fund | unchanged | no new vouchers | Store | PASS |
| Supplier payment | AP cleared; box→0 | links PI + fund box · USD | Posted · Cross | PASS |
| Customer receipts after pay | still unchanged | no duplicate party effects | Assert | PASS |

**Rejected pattern:** customer receipt with `salesInvoiceId: null` used to fund supplier pay.

---

## A — Procurement

| Step | Levels | Assert |
|------|--------|--------|
| Create + confirm PO | Saved · Posted | PASS |
| GR stock +10 | Posted · Store · Cross | PASS |
| PI post · AP +450 | Posted · Store | PASS |
| Opening fund + pay (above) | — | PASS |
| SPH reflects PO price | Screen · Cross | PASS |

## B — Sales

| Step | Levels | Assert |
|------|--------|--------|
| SI post stock −3 | Posted · Store | PASS |
| AR +234 | Cross | PASS |
| Receipt linked to SI on MAIN | Posted · Cross | PASS |
| Cash +234 · AR cleared | Store · Assert | PASS |

## C — Returns

| Step | Levels | Assert |
|------|--------|--------|
| Sales return stock +1 | Posted · Store | PASS |
| Purchase return | NOT_RUN / OUT_OF_ANNEX | N/A |

## D — Quotations

| Step | Levels | Assert |
|------|--------|--------|
| Create / send / accept | UI · Saved | PASS |
| PDF download (accepted) | UI · file has number+total | PASS |
| Convert → SI link | Cross | PASS |
| PDF still on list after convert | UI | PASS |
| Stock unchanged until SI post | Store | PASS |

## E / F — Inventory

| Step | Levels | Assert |
|------|--------|--------|
| Transfer ±2 | Posted · Store | PASS |
| Stocktaking apply exact | Posted · Store | PASS |

## Annex 02

| Surface | Level | Result |
|---------|-------|--------|
| FY / Partners / Approvals / Containers | Screen (interim labeled) | PASS |
| Alerts | Screen · interim thr | PASS |
| Profit / Profitability | Screen · gross only | PASS |
| Financial + cash flow tab | UI | PASS |
| SPH | Cross data | PASS |

## Hydration

| Route (prior #418) | Fix | Re-run |
|--------------------|-----|--------|
| `/supplier-purchase-prices` | `useClientMounted` gate | clean |
| `/reports/profit` | `useClientMounted` gate | clean |
| `/reports/profitability-dashboard` | `useClientMounted` gate | clean |

## Open

- `CR-AUTH-01`, `CR-PURCHASE-RETURN-01`, all `DEC-TA2-*`  
- Minimal PDF (no logo) documented — not claimed as brand pack  
