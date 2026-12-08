# Autonomous E2E QA — Business Process Results

**Walk:** `walk-1796736181452` · **Base:** `http://127.0.0.1:3479` · **App:** `0.7.3`  
**Method:** Playwright UI journey (`scripts/full-process-chrome-walk.mjs`) + Cursor browser interactive checks.  
**Rule:** Toast alone ≠ evidence; store before/after asserts included in walk JSON.

## PROCESS A — Procurement

| Step | Result |
|------|--------|
| Start stock (item-sp-003 / wh-main) | Captured |
| Create PO draft → Confirm (approved) | PASS |
| Goods receipt qty 10 → stock +10 | PASS |
| Purchase invoice post → outstanding 450 | PASS |
| Fund via **cashbox opening balance** (not customer receipt) | PASS |
| Supplier payment links PI + cashbox USD 450 | PASS |
| AP cleared; customer receipts unchanged | PASS |
| SPH reflects PO unit price | PASS |

**Inventory Δ:** +10 then later sales/return/transfer as below.  
**AP Δ:** +450 then 0 after payment.  
**Cash Δ:** opening +450 then −450 on pay.

## PROCESS B — Inventory

| Step | Result |
|------|--------|
| After sales path stock | Asserted |
| Transfer 2 units main → new-parts | PASS (source 6 / dest 2 after SI/SR path) |
| Stocktaking matches ledger | PASS |
| Company qty conserved on transfer | PASS |

## PROCESS C — Sales

| Step | Result |
|------|--------|
| Post SI qty 3 → stock −3 | PASS |
| AR rises by SI total | PASS |
| Customer receipt linked to SI + MAIN cashbox | PASS |
| AR returns to baseline after full collection | PASS |

## PROCESS D — Sales returns & quotation

| Step | Result |
|------|--------|
| Post SR qty 1 → stock restore | PASS |
| Purchase-to-supplier return | OUT_OF_ANNEX (404) |
| Quotation create → send → accept → PDF | PASS |
| Convert to SI (draft) without stock move | PASS |
| PDF remains after convert | PASS |

## PROCESS E — Imports / landed cost

| Step | Result |
|------|--------|
| Partial GR must not force shipment arrived | PASS (domain regression on `0.7.3`) |
| Allocation methods / DEC volume | Covered by domain suite; DEC-TA2-CSM-VOL OPEN |

## PROCESS F — Finance / treasury

| Step | Result |
|------|--------|
| Opening balance ≠ customer collection | PASS |
| Credit SI cash only after receipt | PASS |
| Supplier pay does not invent customer income | PASS |

## PROCESS G — Reports / dashboard

| Step | Result |
|------|--------|
| Dashboard live KPIs (period-scoped) | PASS |
| Suppliers purchases from live ledger (USD 0 seed) | PASS |
| Profit estimate honesty (not FIFO/WAC/net) | PASS |

## Annex 02 surfaces

Fiscal years, partners, approvals, containers, alerts, profit, profitability dashboard, financial/cash-flow tab — **PASS** page load + honesty labels; exact DEC acceptance remains **WAITING_FOR_CLIENT_DECISION**.
