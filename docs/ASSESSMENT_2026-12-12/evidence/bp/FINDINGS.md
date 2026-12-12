# Business Process Assessment (workstream `bp`), 2026-12-12

This is an independent, store-level assessment; nothing in the repo was changed.

**Tree under test.** The frozen snapshot `scratchpad/live`, taken at 11:58 EET. It includes the uncommitted work and today's Phase 1 and Batch 2 fixes. It was cloned to `scratchpad/assess/bp-clone`.

**Method.** One tsx script per journey, calling the same store functions the UI calls.
- Each call was traced page → component → store, and the trace is in each script's header.
- Every run starts from an empty in-memory `localStorage`, which is the REAL workspace (no demo flag).
- The clock is controllable, `TZ=Africa/Cairo`, and FX is fixed at 50 EGP/USD.
- Every expected figure was computed by hand before the run.
- A step that depends on an open decision is marked **BLOCKED** and is not counted.

**Evidence level.** Store level only; no journey was clicked through in a browser. Nothing here verifies a backend, authorization, database integrity or a server audit trail, because this is a frontend-only app.

**How to run.** `cd bp-clone && TZ=Africa/Cairo npx tsx audit/bp/jN.ts`.
- The scripts are `j1.ts` … `j10.ts`, plus `setup.ts`, `lib.ts` and `common.ts`.
- Raw results are in `out-J*.json` and `log-j*.txt`.
- The prior B1–B7 scripts, re-run on this tree, are in `prior-rerun/`. Two edits were made to them: two lines in `common.ts` (tolerate a duplicate FX rate in a combined run) and one corrected expectation in `b6.ts` (see §5).

## 1. Summary

### 1.1 Which journeys are in scope

| Journey | Annex basis | Prior journey | Counts toward the approved total? |
|---|---|---|---|
| J1 Procurement (direct PI → GR → AP → payment) | A01 §6.1, §5, §10.4 + CR-PURCHASE-INVOICE-01/02 | B1 | Yes |
| J2 Quotation → SI → stock issue → receipt → balance | A01 §9.1, §9.2, §10.3 | B3 | Yes |
| J3 Sales return → restock → credit → statement | A01 §9.3 | B4 | Yes |
| J4 Warehouse transfer | A01 §5 | B2 (part) | Yes |
| J5 Adjustment / stocktake → ledger → inventory reports | A01 §5 + inventory reports | B2 (part) + B6 | Yes |
| J6 Import shipment → charges → landed cost → item cost | A01 §6.2, §6.3, §33 | not covered before | Yes. The valuation basis is CD-02 / DEC-TA2-COST-01 (one BLOCKED step) |
| J7 Customer and supplier payments → allocation → statements → aging | A01 §10.1–10.4 | B5 (+ AR/AP parts of B1/B3) | Yes. The cash-flow steps are TA2-CFM (Annex 02) and are reported separately |
| J8 Fiscal close → snapshot → opening balances | A02 TA2-FY/FYC | — | No (CR-ANNEX-02 unsigned) |
| J9 Approval workflow | A02 TA2-APW (DEC-TA2-APW-OPS) | B7 | No |
| J10 Item creation / CSV import → supplier link → use | A01 §3.1 + use in B1/B3. CSV import (TA2-XIE) and supplier links are Annex 02 | — | Yes, for the Annex 01 steps. The `[A02]` steps are reported separately |

The current procurement path:
- There is no purchase-request entity, and Annex 01 §6.1 does not require one.
- The PO module is retired (CR-PURCHASE-INVOICE-02).
- Buying starts with a direct purchase invoice, which creates an auto-approved commitment PO. J1 tests that path.

The prior B6 Reporting journey has no single counterpart here. Its checks are spread across each journey's "reports agree" steps, and the prior B6 script was also re-run (§5).

### 1.2 Results

| Journey | Status | Annex 01 steps | Annex 02 steps | Blocked | Failing steps |
|---|---|---|---|---|---|
| J1 | **PARTIAL** | 55/57 | — | 1 (CD-03) | D1, D6 |
| J2 | **PARTIAL** | 67/69 | — | 0 | D9, D10 |
| J3 | **PASS** (decided scope) | 52/52 | — | 2 (CD-05, CD-06) | — |
| J4 | **PASS** | 23/23 | — | 0 | — |
| J5 | **PARTIAL** | 54/56 | — | 0 | D7, D8 |
| J6 | **PARTIAL** | 30/32 | — | 1 (CD-02) | D5, D11 |
| J7 | **PARTIAL** | 22/27 | 1/2 | 2 (CD-03, CD-04) | D2 ×3, D3, D4; Annex 02: D15 |
| J8 | **PARTIAL** (Annex 02) | — | 17/19 | 2 (FY-CLOSE, APW-OPS) | D14 |
| J9 | **PARTIAL** (Annex 02) | — | 31/33 | 1 (APW-OPS) | D12, D13 |
| J10 | **PASS** | 8/8 | 11/11 | 2 (XIE-DUP, PFI-SUP) | — |

**Approved in-scope journeys: 3 / 8 = 37.5 % PASS** (J3, J4, J10).
- **Strictest reading** (a journey with any BLOCKED Annex 01 step cannot pass): 2 / 8 = 25 %.
- **On the prior 6-journey basis (B1–B6):** only B4 (now J3) passes, so 1 / 6 = 16.7 %, unchanged. B1, B2 (now J5), B3, B5 and B6 are PARTIAL.

**Step counts:**

| Scope | Passed | Blocked |
|---|---|---|
| Annex 01 | 311 / 324 (96.0 %) | 6 |
| Annex 02 | 60 / 65 (92.3 %) | 5 |
| All | 371 / 389 | 11 |

Annex 02 journeys: 0 / 2 PASS, not counted in the approved total.

**Difference from the prior audit:** the journey set changed. J6 and J10 are new, and J4 and J5 split the old B2. The comparable 6-journey figure is given above.

## 2. Defects

| ID | Sev | Journey | Defect | Evidence | Location | vs prior |
|---|---|---|---|---|---|---|
| D1 | **P1** | J1 | A posted, unpaid purchase invoice can be voided after its goods were received. AP drops by 120, but the 3 units stay in stock and in valuation, and the commitment PO stays `received`, linked to the voided invoice. Result: stock with no liability, and an understated supplier statement | J1 S55. Coordinator code check: `voidPurchaseInvoice` has no goods-receipt check | `purchase-invoices-store.ts voidPurchaseInvoice`; Void is offered at `purchase-invoice-details-view.tsx:537` | NEW |
| D2 | **P1** | J7 | Invoice-level outstanding ignores unlinked payments applied FIFO. AR is 200, but the invoices show 300 + 300 open and `customerReceivable` returns 600. AP aging shows 500 while the purchase invoice shows 600. The payment dialogs allow paying up to the invoice figure, so the same debt can be collected or paid twice | J7 S6, S7, S20 | `receipts-payments-store salesInvoiceReceiptOutstanding`, `sales-reports-hub customerReceivable`, PI `outstandingAmount` vs FIFO in `customer-ar` / `accounts-payable` | Still open (BP-02); the supplier side is new |
| D3 | P2 | J7 | Treasury movements are dated at posting time, not the document date. A back-dated 50 is missing from the earlier period (1000 instead of 1050) | J7 S28 | `cashboxes-store` / `bank-accounts-store` `__apply*Movement` | Still open (AM-41) |
| D4 | P2 | J7 | Each cashbox keeps only its newest 500 movements, so older statements are wrong (15 instead of 10) | J7 S33 | `cashboxes-store __applyCashboxMovement` | Still open |
| D5 | P2 | J6 | Two cost bases. COGS and profit use the last landed cost (14.0758); valuation (inventory report, inventory hub, dashboard, fiscal snapshot) uses catalog cost (10). Landed cost never reaches valuation | J6 S32 (S31 is BLOCKED by CD-02) | `profitability-math resolveUnitCostEstimate` vs `inventory-reports buildInventoryValueReport` and `inventory-reports-hub unitValueFor` | NEW |
| D6 | P2 | J1 | Supplier master totals add USD and EGP together (4500 = 500 USD + 4000 EGP) | J1 S39 | `suppliers-store applySupplierPurchasePosting` | Still open |
| D7 | P2 | J5 | The stocktake variance report shows null for a posted −2 once later movements exist | J5 S23 | `stocktaking-integration buildLineReconciliationBreakdown` | Still open |
| D8 | P2 | J5 | The inventory hub groups movements by UTC day, not local day | J5 S32 | `inventory-reports-hub buildLedger` | Still open |
| D9 | P2 | J2 | A refused EGP cash sale leaves an orphan draft settlement voucher | J2 S34 | `sales-invoices-store settlePostedInvoice` | Still open (AM-34) |
| D10 | P3 | J2, B6 | The shortages KPI counts 17 seed items in a real workspace | J2 S71, B6 S294 | seed master data (DI-N2) | Still open |
| D11 | P3 | J6 | The store approves and applies landed cost on a worksheet that was never submitted. The UI shows Approve only in `pending_review` | J6 S35 | `import-costs-store allocateImportCosts` | NEW |
| D12 | P2 (Annex 02) | J9 | `postPurchaseInvoice` posts an unapproved 150k EGP purchase invoice. The approval gate exists only in the UI, though all three UI paths do check it | J9 S19 | `purchase-invoices-store postPurchaseInvoice` | Still open |
| D13 | P2 (Annex 02) | J9 | A purchase invoice approved at 125k can be edited to 500k and still shows as approved | J9 S23 | `purchase-invoices-hub purchaseInvoiceApproval` | NEW |
| D14 | P2 (Annex 02) | J8 | A back-dated close takes inventory as of the closing date, but cash, AR and AP at capture time (cash 1100 instead of 1000, AR 400 instead of 500). These become the next year's opening balances, and the snapshot is labelled only `partial` | J8 S10, S11 | `fiscal-close-store gatherClosingSnapshot` | NEW (AM-07 is only partly fixed) |
| D15 | P3 (Annex 02) | J7 | Cash-flow inflows include 6000 of opening balances | J7 S31 | `cash-flow-statement classify` | Still open (AM-26) |

**Observations (not scored):**
- The PO module is retired. A direct purchase invoice creates an auto-approved commitment PO. The legacy matched path still accepts a PI/PO currency mismatch at store level (B1 S47).
- Transfers are one step, with no cancel. Annex 01 does not require either.
- Inactive items are accepted on new purchase and sales invoices.
- CSV-imported items get an FX stamp of 48.5 (the code default).
- The store's `createItem` skips the fields the UI marks required.
- A supplier advance is not shown on balance rows (BLOCKED, CD-03).
- Self-approval is possible (CR-AUTH-01, OUT_OF_SCOPE).

**Fixes re-verified in this run (PASS):**
- PO cancel guard.
- AM-32 variance at count.
- AM-08 movement direction.
- AM-05 dashboard inventory value.
- NEW-04 discount cap.
- AM-61 voucher party type.
- AM-27 fiscal-year code uniqueness and carry-forward.
- AM-25 CSV import.
- Purchase-invoice void, and refusal of a cash PI, with no side effects.
- AM-38 unique document numbers.

## 3. Journey detail

The expected and actual values for every step are in `out-J*.json`.

**J1: PARTIAL.**
- Direct PI → auto-approved commitment PO → post (AP 400, no stock yet) → partial GR of 6, then the rest → payments of 150 cash + 250 bank → AP 0.
- A cash-settled PI takes 100 from the cashbox and posts a settlement voucher. It is refused cleanly when funds are insufficient.
- EGP PI of 4000 plus an unlinked 5000 payment: the statement shows −1000 and the balance row shows 0 (CD-03).
- These reports agree: statements, suppliers hub, period opening 250, AP aging, payables, purchase report (580 / 600 / 1 void), inventory hub, inventory value 445.
- These refusals work: currency mismatch, over-payment, void with payments, over-receipt, duplicate GR.
- GR reversal works. Damaged quantity is not stocked. A legacy PO with a GR cannot be cancelled.
- Fails: D1, D6.

**J2: PARTIAL.**
- Quotation refusals work: draft, rejected, expired, discount cap. Conversion is idempotent.
- Stock for K1 goes 30 → 26 → 24, and overselling is refused.
- Cash and bank-transfer sales settle, and reverse on cancel.
- AR 190; statement 290 / 100 / 190; aging 190.
- Sales report: net 350, gross 360, discount 10, COGS 140, gross profit 210, cancelled 4, draft 1; EGP view 17,500.
- Dashboard: sales 17,500 and gross profit 10,500. Liquidity and inventory value agree.
- Fails: D9, D10.

**J3: PASS (decided scope).**
- These all work: eligibility, partial and remainder returns, concurrent drafts, damaged lines not restocked, posted returns locked, cancel-after-return refused.
- Credits 108 + 362; statement −100; EGP credit kept separate.
- Returns hub: units 16 / 12 / 4; credit USD 520 and EGP 1500; USD equivalent 550.
- Sales report: returns 470, net 0, COGS 80. Dashboard gross profit −4000.
- BLOCKED: cash refund (CD-05) and damaged/quarantine handling (CD-06).

**J4: PASS.**
- One-step batch transfer with atomic rollback.
- These refusals work: same warehouse, duplicate lines, zero quantity, inactive destination.
- The destination can sell only what it received; the return leg works.
- Transfer documents, the hub (sent and received), the transfer report and the per-warehouse inventory hub all match. Valuation is unchanged.

**J5: PARTIAL.**
- Variance at count: 17 + (18 − 20) = 15 (PASS).
- A surprise count of +1 is posted; a cancelled session moves nothing; an adjustment below zero is refused.
- Ledger = balances. The hub, item, value, movement and adjustment reports match the hand figures.
- Fails: D7, D8.

**J6: PARTIAL.**
- Charges: 300 by value + 10,000 EGP at 50 by quantity + 100 by weight = 600.
- Item X share 407.5758 → landed 14.0758; item Y share 192.4242 → landed 59.6212; total 600.
- These work: submit, return (note required), approve, history kept, re-approve idempotent, edit/delete locked, no stock movement.
- Effects: COGS 140.76, gross profit 59.24, dashboard gross profit 2962. Inventory value stays 1900 at catalog cost.
- Import-costs hub: charges 600, landed total 2600, uplift 30 %.
- Fails: D5, D11. The valuation basis is BLOCKED (CD-02).

**J7: PARTIAL.**
- Allocation model: each voucher links to one invoice or to none; unlinked vouchers are applied FIFO in aging.
- Customer and supplier statements, balance rows, aging reports and payables (USD view 900) agree with each other. Invoice-level figures disagree with them (D2).
- Wrong party types are refused; insufficient funds are refused; a void restores cash and AR.
- Fails: D3, D4. CD-03 and CD-04 steps are BLOCKED.
- Annex 02 cash flow: the closing balance equals live (PASS), but inflows include opening balances (D15).

**J8 (Annex 02): PARTIAL.**
- These refusals work: overlapping year, duplicate code, date outside the year, future date, second close, reopen.
- Back-dated close: inventory 15 / 150 and AP 10,000 are correct; cash and AR are wrong (D14).
- The opening balance equals the snapshot, is verified, and exists once. Carry-forward on later year creation works.
- Posting into a closed year is accepted (BLOCKED, FY-CLOSE).

**J9 (Annex 02): PARTIAL.**
- Discount gate: the full refusal set works, and a two-step chain holds until both steps approve.
- The PI approval gate works end to end in the UI. Fails: D12, D13.
- Price-list changes are held and applied only after approval; a rejected change cannot be applied.
- The approvals report total equals the number of requests. Other operations are not wired (BLOCKED, APW-OPS).

**J10: PASS.**
- Manual item: code normalised, duplicate refused, found by part number and by OEM number.
- CSV with reversed headers: 1 create, 1 partial update, 2 rejects. The reject and skip policies behave as named; missing columns are refused.
- Supplier link: created; duplicate refused; inactive supplier refused; no effect on purchasing.
- Use: PI 420 → stock 20 / 5 → sale. Sales report net 195, COGS 88; profit hub gross profit 107.

## 4. Status rules

- **PASS:** every scored step and every cross-module effect is correct.
- **PARTIAL:** at least one step fails, but the main flow works.
- **FAIL:** the main flow is broken. No journey was in this state.
- **BLOCKED:** steps that depend on CD-* or DEC-TA2-* are left out of the step totals.
- **OUT_OF_SCOPE:** server auth and roles, database, backup.

J3 counts as PASS with its CD-05 and CD-06 steps BLOCKED, the same way the prior audit treated B4. The strict alternative is in §1.2.

## 5. Comparison with the prior audit (prior scripts re-run on this tree)

| Prior | Before | Now | Change |
|---|---|---|---|
| B1 | 67/71 | 68/71 | PO cancel fixed. Still failing: PI/PO currency check at store level, supplier totals mixing currencies, advance not shown |
| B2 | 43/47 | 45/47 | AM-32 and balanceAfter fixed. Variance null and UTC-day grouping remain |
| B3 | 60/62 | 60/62 | Unchanged |
| B4 | 44/44 | 44/44 | Still PASS |
| B5 | 28/35 | 28/35 | Unchanged |
| B6 | 41/42 | 41/42 | Needed a duplicate-FX guard and a corrected expectation: the hard-coded 2805 assumed the old stocktake rule and is now 2775. Seed shortages remain |
| B7 (Annex 02) | 17/18 | 17/18 | The store-level PI approval gate is still missing |

**Journey level:** 1/6 before and 1/6 now (16.7 %, unchanged). On the new 8-journey Annex 01 basis: 3/8 (37.5 %).

New defects: D1 (P1), D5, D11, D13, D14, and the supplier side of D2.

*Saved by the coordinating session. The worker's write was blocked by the harness, so it returned this content as text.*
