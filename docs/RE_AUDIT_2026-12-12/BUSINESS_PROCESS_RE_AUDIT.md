# Business Process Re-Audit

> AZZAM MARINE ERP · independent re-audit · 2026-12-12 · read-only. Full step logs: [`evidence/BP-journeys.md`](evidence/BP-journeys.md); scripts and raw results: [`evidence/journeys/`](evidence/journeys/).

## 1. Result

| Measure | Value |
|---|---|
| Approved journeys (Annex 01): B1 Procurement, B2 Inventory, B3 Sales, B4 Returns, B5 Treasury, B6 Reporting | **6** |
| Fully verified journeys | **1** (B4 Returns) |
| Partially working journeys | 5 (B1, B2, B3, B5, B6) |
| Failed journeys | 0 (none broken end to end) |
| Blocked journeys | B7 Approvals is Annex 02 (CR-ANNEX-02 unsigned; operation catalog `DEC-TA2-APW-OPS`). It is reported but not counted |
| **Strict journey completion** | **1 / 6 = 16.7 %** |
| Strict requirement-level completion (Annex 01 rows with a process aspect, browser + journey evidence) | **4 / 269 = 1.5 %** |
| Store-level requirement indicator (journey evidence without browser) | 44 / 269 = 16.4 %. This does not replace the strict figure |
| Steps passed across all journeys | 300 / 319 (94 %) |
| Prior scores (2026-12-11) | Weighted judgement: Annex 01 BP 42/100, Annex 02 BP 38/100. Master program pass 1: **0 of 7 journeys re-verified** |

**Verdict: NOT ACCEPTED.** Forward flows mostly work. Each journey except Returns still has a failed step with a financial or stock consequence.

### Evidence levels (stated honestly)

- **Store level (all journeys).** One tsx script per journey calls the same store functions the UI calls (traced page → component → store). Each run starts in an empty real workspace, uses a controllable clock, fixes FX at 50 EGP/USD, and mixes USD and EGP data. Every expected figure was computed by hand.
- **Browser level (built-in Claude browser, not connected Chrome).** Production build of PR head `8f140f9`, demo workspace. Run: B3 create → second save → post → stock −2, cash +35 → cancel with confirmation → stock +2, receipt voided. The date-range filter was also checked. The other journeys were **not** clicked through in the browser in this audit.
- **Why only 4 rows are strictly verified.** A process row counts only with browser evidence. Only the return rows (TA-08-03.d, TA-09-03-03 ×2, TA-09-03-04) have both a fully passing journey (B4) and browser evidence (prior J-S2 plus this audit's post/cancel run).

## 2. Journey results

| Journey | Status | Steps | Failed steps (root cause) |
|---|---|---|---|
| **B1 Procurement**: supplier → PO → shipment → GR (partial + rest) → PI → AP → payments → statement → reports | PARTIALLY_WORKING | 67/71 | (1) **A partly received PO with a posted GR and PI can be cancelled**, which orphans 4 units and 160 outstanding: `purchase-orders-store.ts:TRANSITIONS`/`setPurchaseOrderStatus`; the UI offers it in `purchase-order-details-view.tsx` and `purchase-orders-directory.tsx:canCancel`. (2) Supplier master totals add USD and EGP (400 USD + 4,000 EGP → 4,400) and export them as `totalPurchasesUSD`: `suppliers-store.ts:applySupplierPurchasePosting`. (3) The store accepts a PI in a different currency from its PO (the UI blocks this): `createPurchaseInvoice`. (4) A 1,000 EGP supplier advance shows as 0: `finance-balances.ts:buildSupplierBalanceRows` |
| **B2 Inventory**: item → 2 warehouses → receive → inquiry → transfer → issue → stocktaking (sale between count and post) → adjustment → reports | PARTIALLY_WORKING | 43/47 | (1) **Stocktake posted after a sale: expected 15, got 18**: `stocktaking-store.ts:applyStocktakingSession` applies `physical − live` (AM-32). (2) The variance report reads null for the posted adjustment: `stocktaking-integration.ts:buildLineReconciliationBreakdown`. (3) Inventory reports group movements by UTC day: `inventory-reports-hub.ts:buildLedger`. (4) The older movement report shows a null running balance after adjustments: `inventory-reports.ts:computeBalanceAfterByMovementIdStrict` |
| **B3 Sales**: customer → quotation → convert → post → stock → partial receipt → statement → reports and dashboard | PARTIALLY_WORKING | 60/62 | (1) A failed cash-sale post leaves an orphan draft settlement voucher: `sales-invoices-store.ts:settlePostedInvoice` (AM-34). (2) The dashboard "stock shortages" shows 17, all seed catalog items present in a fresh real workspace (DI-N2). Browser part: second save OK (AM-10 fixed); cancel has a confirmation step (AM-40, invoice part fixed) |
| **B4 Returns**: invoice → eligibility → partial → remainder → restock → credit → statement → reports; cancel after return | **VERIFIED** | 44/44 | None. No cash refund voucher exists; the credit surplus is tracked. A cash refund depends on CD-05 |
| **B5 Treasury**: opening → receipt/payment → movements → statement → reconciliation | PARTIALLY_WORKING | 28/35 | (1) **Invoice shows 300 open while AR = 0**, so the money can be collected twice: `receipts-payments-store.ts:salesInvoiceReceiptOutstanding` and `sales-reports-hub.ts:customerReceivable` count only invoice-linked receipts; `customer-ar.ts` applies unlinked receipts oldest-first. (2) Movements stamped at posting time, not the voucher date, so a backdated 50 is missing from the earlier period: `cashboxes-store.ts:__applyCashboxMovement`, `bank-accounts-store.ts:__applyBankMovement` (AM-41). (3) Cash-flow inflows include 6,000 of opening balances: `cash-flow-statement.ts:classify` (AM-26). (4) A voided receipt is a 200 outflow in one module and nets out in the other: `financial-reports-hub.ts:classifyMovement` vs `finance-hub.ts`. (5) The 500-movement cap distorts older statements (15 instead of 10). Bank reconciliation does not exist; Annex 01 §10.2 does not require it |
| **B6 Reporting**: dashboard, sales/purchasing/inventory reports, statements, cashbox, profitability, aging after B1–B5 | PARTIALLY_WORKING | 41/42 | Money figures reconcile across modules for this data set. Fails on seed items in the shortages count; the B5 inconsistencies carry through. Note: AM-05 (USD-item valuation) and AM-17 (profit definitions) are reproduced separately in the business-logic probes |
| B7 Approvals (Annex 02, not counted) | PARTIALLY_WORKING; other operations BLOCKED (`DEC-TA2-APW-OPS`, CR-AUTH-01) | 17/18 | The discount gate works at store level. The >100k EGP purchase-invoice gate is UI-only: `postPurchaseInvoice` posts an unapproved 150k EGP invoice. Self-approval is still possible |

### Negative scenarios (all journeys)

| Scenario | Result |
|---|---|
| Oversell, over-receive, over-return, over-pay (linked), double post, duplicate submission | Refused ✔ |
| Approve a rejected request; re-post a posted document | Refused ✔ |
| Currency mismatch (receipt vs invoice) | Refused ✔ |
| Cancel a posted PO that has a GR and PI | **Allowed ✘** (BP-01) |
| PI currency ≠ PO currency (store) | **Allowed ✘** (UI blocks) |
| Unlinked supplier over-payment | **Allowed ✘** (AM-15, CD-03) |

## 3. Environment finding (affects B3 and B6)

A fresh real workspace is not empty. It ships with 19 catalog items, 4 warehouses, 22 suppliers, 2 customers (one, `CUS-ALEX`, with a 4,500 balance and no documents), 2 cashboxes, 2 banks, and 3 FX rows labelled "Seed demo rate". Posted demo documents no longer enter the real workspace (AM-01 fixed). The master-data seeds still do, and deleting them brings them back (DI-N2).

## 4. Comparison with the prior audit

| Journey | 2026-12-11 audit | Pass 1 / 2 report | Now |
|---|---|---|---|
| B1 | Partial (AM-14/33, AM-15, AM-42, AM-04) | PARTIALLY_IMPLEMENTED | PARTIALLY_WORKING; PO-cancel orphan newly reproduced |
| B2 | Fail (AM-08, AM-32) | PARTIALLY_IMPLEMENTED | PARTIALLY_WORKING; AM-32 still reproduces |
| B3 | Partial (AM-10 second save, AM-16, AM-39) | PARTIALLY_IMPLEMENTED | PARTIALLY_WORKING; AM-10 fixed in browser |
| B4 | Fail (AM-02 double restock) | PARTIALLY_IMPLEMENTED | **VERIFIED** (store) + browser cancel restock |
| B5 | Partial (AM-34, AM-41) | PARTIALLY_IMPLEMENTED | PARTIALLY_WORKING; invoice-vs-AR mismatch newly reproduced |
| B6 | Fail (AM-04/05/17/62) | PARTIALLY_IMPLEMENTED | PARTIALLY_WORKING; screen money figures reconcile for this data |
| B7 | Not implemented (gates nothing) | NOT_IMPLEMENTED | Partly gated (discount, PI in UI) |

**Change:** 0 → 1 verified journey (+16.7 points). No journey regressed.

## 5. What closes the remaining journeys

| Journey | Required fixes |
|---|---|
| B1 | PO cancel guard (BP-01); supplier totals per currency; store-level PO/PI currency check; supplier advance field |
| B2 | AM-32 variance posting; AM-08 signed ledger; Cairo-day grouping |
| B3 | Validate the settlement account before posting (AM-34 / NEW-A02); no seed master data in the real workspace |
| B5 | One receivable source (BP-02); document-dated movements; opening ≠ inflow; consistent void treatment; no 500 cap |
| B6 | Follows from the above plus AM-05 and AM-17 |
| All | Browser click-through of each journey in EN and AR, recorded as evidence |
