# Business Logic Re-Audit

> AZZAM MARINE ERP · independent re-audit · 2026-12-12 · read-only (no source file changed)
> Annex 01 is the approved scope. Annex 02 is reported separately because CR-ANNEX-02 is unsigned.

## 1. Result

| Measure | Value |
|---|---|
| **Strict completion, Annex 01 business-logic requirements** | **48 / 342 = 14.0 %** |
| The same rule applied to the 2026-12-11 matrix | 53 / 343 = 15.5 % |
| Weighted engineering indicator (prior audit weights: Fully 1, Partial 0.5, Defective 0.25, Not implemented 0) | 47.7 % now; 48.4 % before |
| Prior headline business-logic scores (2026-12-11, weighted judgement) | Annex 01: 30/100 · Annex 02: 33/100 |
| Defects re-tested (all 64 groups in the AM register, plus this pass) | 56 business-logic and data IDs re-run with probes |
| Open P0 defects (business logic) | **5**: AM-05, AM-07 (and the FY closing-date check), AM-08, AM-09 (part), AM-25 (raised from P1) |
| New defects found in this audit | 12 business-logic defects (2 P1, 5 P2, 5 P3), plus 6 process-level root causes (§5) |

**Verdict: NOT ACCEPTED.** Four P0 business-logic defects from the prior audit still reproduce. A fifth (AM-25 Excel import) is now rated P0.

### How the 342 is built

- **Source:** `docs/COMPREHENSIVE_ERP_AUDIT/MASTER_TRACEABILITY_MATRIX.csv`. That matrix has 787 rows; 478 are Annex 01.
- **Rows counted:** Annex 01 rows that have a business-logic aspect, meaning the "Business Logic Status" cell is not blank, "—" or N/A. That gives 355 rows.
- **Rows taken out:**
  - 9 OUT_OF_SCOPE rows: they need an unapproved CR (CR-AUTH-01, CR-SCALE-01, CR-BK-01, CR-HW-01, CR-MSG-01) or are not applicable.
  - 4 BLOCKED_BY_CLIENT_DECISION rows: the 3 from the prior audit, plus TA-09-03-05. That row moved here because the return credit is now verified, but the cash refund still depends on CD-05.
- **Result:** 342 approved in-scope rows.

### How a row counts as VERIFIED

All four conditions must hold:
1. The row was fully implemented at the 2026-12-11 audit, or a defect blocking it is now closed.
2. The unit test that covers it passes in this run: 743/743 on the PR head.
3. No defect still open in this re-audit touches it.
4. A probe or journey in this audit confirms the behaviour (tsx probes against the real stores).

Partial credit is never given.

| Change since the prior matrix | Rows | IDs and reasons |
|---|---:|---|
| Prior FULLY rows kept as VERIFIED | 45 | Item, engine and cross-reference fields; supplier and customer master fields; PO fields; transfers; goods receipt; cash and bank balances. Evidence: `evidence/probes-*`, the journeys, and passing unit tests |
| Prior FULLY rows **not** counted, because an open defect touches them | 8 | TA-03-02-04 (AM-45) · TA-06-01-02 (supplier active-status re-check) · TA-33-02 and AUD-IMP-07 (AM-14: line currency) · TA-10-04-02 (AM-15) · TA-08-02.e (DI-N2: seeded customer balances) · TA-10-01-02.a and .b (B5: invoice outstanding vs AR; AM-41; AM-61) |
| Rows raised to VERIFIED by real fixes | 3 | TA-09-03-03 ×2 (AM-02, B4 44/44, browser post→cancel restock) · TA-09-03-04 (B4) |

**Why the strict figure falls by 1.5 points even though code improved.** The prior matrix marked 8 rows FULLY while defects it already knew about (AM-14, AM-15, AM-45, AM-41) were still open. This audit does not count those rows. **No business-logic regression was found in code committed since the audit**; the fixes are real but narrow.

Most rows stay PARTIALLY_IMPLEMENTED because of cross-cutting defects: AM-05/08 valuation and ledger, AM-11/52 persistence, AM-14/33 landed cost, AM-16 aging, AM-17 profit, AM-19/20 FX and repricing.

## 2. Baseline audited

| Item | Value |
|---|---|
| Branch / HEAD | `phase-0-hardening` @ `8f140f9`. This equals the PR #1 head (gh) and `origin/phase-0-hardening`. `git fetch` failed locally (`git-remote-https` missing), so the remote state is taken from `gh pr view` |
| Commits since the prior audit baseline `a25ed08` | 24 (0.7.31 → 0.7.37). All are authored "Salem Team" |
| Uncommitted work | 165 paths (75 modified or deleted tracked files, plus new untracked modules and routes: a "dashboard-style modules" refactor). The other developer was still editing at 02:08 on 2026-12-12, so a frozen copy was taken at 02:11 (`evidence/gates/snapshot-time.txt`). It was not modified |
| Code probed | The frozen working-tree copy, which includes the uncommitted changes, so the probes cover everything present |
| Probes | `evidence/probes-bl-a/` (sales, AR, AP, treasury, purchasing, import) · `evidence/probes-bl-b/` (inventory, pricing, FX, reports, Annex 02). They run with `npx tsx` against the real store modules, use in-memory localStorage, and compare with hand-computed values |

## 3. Status of every prior business-logic defect

Status values: FIXED_AND_VERIFIED · FIXED_NOT_VERIFIED · STILL_OPEN · REGRESSED · SUPERSEDED · BLOCKED_BY_CLIENT_DECISION · OUT_OF_SCOPE.

### 3.1 Prior P0

| ID | Prior finding | Current status | Severity now | Reproduction (expected → actual) | Fix commit | Affected code |
|---|---|---|---|---|---|---|
| AM-02 | Cancel after a return restocks twice | **FIXED_AND_VERIFIED** (refusal guard; policy CD-01 still open) | closed | Sell 5, return 2, cancel → refused `cancel-has-returns`; stock stays 97 with no movement (p01). Damaged-return case also refused | `b09bdea` | `sales-invoices-store.ts:cancelSalesInvoice` |
| AM-03 | Credit-invoice cancel orphans receipts | **FIXED_AND_VERIFIED** (refusal guard; CD-01) | closed | Refused while a receipt is linked; after the receipt is voided, cancel works and stock returns to 100 (p01). Browser: post → cancel reverses stock (−2/+2) and voids the settlement receipt | `b09bdea` | same |
| AM-04 | USD and EGP added without conversion | **STILL_OPEN** (screens fixed, outputs not) | P2 (was P0) | Every on-screen hub reports per currency or converts: 200 USD-equivalent, or 100 USD + 4,850 EGP (p03). Still wrong: the supplier master totals add currencies (400 USD + 4,000 EGP = "4400") and export them as `totalPurchasesUSD` (B1). `buildProfitByItem`/`ByCustomer`, `exportSuppliersCsv` and `finance-balances` totals still return 4,950 / 99.39 % (BL-A NEW-05) | `9aa890d` plus uncommitted hubs | `suppliers-store.ts:applySupplierPurchasePosting`, `supplier-query.ts` CSV, `profit-*` library functions |
| AM-05 | Inventory value omits USD-costed items | **STILL_OPEN** | **P0** | Dashboard shows EGP 6,920; the hand value and the new inventory report give 1,856,920. With no FX rate, 3,000 USD is shown as EGP (bl-b) | — | `dashboard-metrics.ts:inventoryValueEgp` |
| AM-06 | EGP margin uses USD cost as EGP | **FIXED_AND_VERIFIED** (store level; no UI path to run it in a browser) | closed; leftover NEW-B01 is P1 | 18,500 × 48.5 × 1.45 = **1,301,012.50 EGP** ✔; with no rate → refused `missing-cost-fx` ✔ | `0bda821` | `pricing-store.ts` |
| AM-07 | FY close snapshot taken at click time | **STILL_OPEN** | **P0** | A future FY2099 closes with 0 blockers. FY2025 closed as of 2025-12-31 includes 10 units received on 2026-12-12. A confirmation dialog **was** added | partial | `fiscal-year*-store.ts` close path |
| — | FY closing uses the current date, not the approved closing date | **STILL_OPEN** | **P0** | `closingDate` is stored only as a label; the snapshot and the opening balances are taken at click time. A closing date of 2020-05-05 is accepted for FY2027 | — | same |
| AM-08 | Ledger and balances diverge; adjustments unsigned | **STILL_OPEN** | **P0** | Movements sum to 28 against a balance of 22; the hub shows opening −6 (true 0). A real goods-receipt reversal is read as +3 (bl-b NEW-02) | — | `inventory-stock-store.ts`, `inventory-reports*.ts` |
| AM-09 | Unreadable stored data overwritten | **STILL_OPEN** (fix covers only the shared loader) | **P0** | Corrupt or newer-version items, spare parts, suppliers and item–supplier links are replaced by seed data or `[]` with **no quarantine copy**. Supplier audit and fiscal closes are destroyed on the next save (see the Data Integrity report) | `3ec0dd0` (partial) | catalog stores' own loaders |

### 3.2 Prior P1 and P2 (business logic)

| ID | Current status | Sev | Evidence (probe) |
|---|---|---|---|
| AM-14 landed-cost currency / manual shares | STILL_OPEN (EGP charges now convert) | P1 | Manual shares are dropped when another charge keeps an old method (30/30/30). An EGP-order line gives a landed cost of 495, expected 20 (a-p04) |
| AM-15 supplier payments uncapped | STILL_OPEN · policy CD-03 | P1 | An unlinked 1,000 payment against a 100 payable is accepted. The invoice still shows 100 open, and a second payment pays it again (a-p02) |
| AM-16 AR aging ≠ balance; no due dates | STILL_OPEN · due dates CD-04 | P1 | Aging 100 vs balance 150. A credit invoice is overdue one day after issue (a-p01) |
| AM-17 three profit formulas | STILL_OPEN (KPI renamed) | P1 | The same February data gives 2,140 / null / 100 % / sales − purchases (b) |
| AM-18 5 of 11 dashboard KPIs missing | STILL_OPEN | P1 | 6 KPIs; none scoped by permission (b) |
| AM-19 FX fallbacks and history | STILL_OPEN | P1 | USD counted as EGP when no rate exists. Price history shows old FX = new FX (52/52). A future-dated rate is pushed into catalog EGP prices (b) |
| AM-20 bulk repricing | STILL_OPEN | P1 | An empty selection reprices all items. A stale preview is applied (19.25 written, 110 expected). Target margin ignored. A blank % becomes 0 (b) |
| AM-21 audit-log coverage | STILL_OPEN | P1 | Item cost and price edits write 0 rows. Cap of 500. Mock actor (b) |
| AM-22 approvals gate nothing | STILL_OPEN (partly fixed) · operation catalog DEC-TA2-APW-OPS | P1 | The discount gate and the purchase-invoice gate work in the UI, and approved → rejected is blocked. The requester can still approve their own request. `postPurchaseInvoice` posts an unapproved 150k EGP invoice at store level (B7) |
| AM-23 cost visibility not applied | STILL_OPEN | P1 | The sales persona still gets cost in the items CSV and the stocktaking variance CSV. Dashboard and item purchasing tab are not masked. The export-mask helper has no callers. Any persona can grant itself visibility (b) |
| AM-24 partners ownership rounding | STILL_OPEN (duplicate guard fixed) · DEC-TA2-PIC-OWN | P1 | 33.33 × 3 = 99.99 %, so a 100,000 distribution leaks 10 EGP (b) |
| AM-25 Excel import by position | STILL_OPEN | **P0** (was P1) | Swapped headers silently import cost 99 / sell 12. "Update" blanks description, barcode and margin. Invalid enums coerced (b) |
| AM-26 cash-flow opening counted as inflow | STILL_OPEN | P1 | A 50,000 opening shows inflow 50,000; the self-check is tautological (b, B5) |
| AM-27 fiscal-year openings | STILL_OPEN (viewer and current-year detection fixed) | P1 | Duplicate FY code accepted; no opening if the next FY is created after the close (b) |
| AM-28 unknown cost → 100 % margin | STILL_OPEN (profit report fixed) | P1 | The older profit module shows 100 %; the dashboard treats unknown cost as 0 (b) |
| AM-32 stocktaking posts counted − live | STILL_OPEN | P1 | Count 100, sale 10, post → final 100 (expected 90). B2: expected 15, got 18 (b, B2) |
| AM-33 landed-cost basis | BLOCKED_BY_CLIENT_DECISION for the basis (DEC-TA2-COST-01 / CD-02); the defect itself is STILL_OPEN | P1 | `costUsd` stays 10 while landed cost is 20. Past-sale profit changes from 90 to 80 after a later allocation (a-p04) |
| AM-34 orphan draft receipt | STILL_OPEN | P2 | An EGP cash invoice with only a USD cashbox gives a generic `currency-mismatch` and leaves a draft `RCT-0001` (a-p01, B3) |
| AM-35 supplier cached totals after rollback | STILL_OPEN | P3 (was P2) | Cached master totals are wrong (purchases 0, balance −100); balances derived from documents are correct (a-p02) |
| AM-37 shortage rule | STILL_OPEN · per-warehouse rule CD-07 | P2 | Dashboard 0, /low-stock 2, report 1 on the same data (b) |
| AM-38 count + 1 numbering | STILL_OPEN | P2 | After a delete, two quotations are numbered `QT-2026-0002` (a-p05, DI p04) |
| AM-39 quotation duplicates and re-conversion | STILL_OPEN | P2 | Duplicate lines accepted, then conversion throws (a-p05) |
| AM-41 treasury history cap and dating | STILL_OPEN | P2 | 500-entry cap loses the opening. Movements carry the posting date, not the document date (a-p05, B5) |
| AM-42 PO/PI controls | STILL_OPEN | P2 → **P1** | An EGP invoice at 999 against a USD order at 20 is accepted at store level. A PO behind a posted PI can be cancelled. Duplicate supplier invoice number accepted. B1 also shows a **partly received PO with a posted GR and PI can be cancelled from the UI** |
| AM-43 admin-expense charge type | **FIXED_AND_VERIFIED** | closed | Type exists; two amounts kept (total 100) (a-p04) |
| AM-44 catalog ↔ spare-part rules | STILL_OPEN | P2 | Duplicate spare PN via Items; cleared PN/OEM does not propagate; the wizard converts an engine into a spare (b) |
| AM-45 cross-reference search | STILL_OPEN · two-way alternatives CD-08 | P2 | Topbar search returns 0 hits for cross-reference codes (b) |
| AM-47 price history | STILL_OPEN | P2 | Cap of 50; FX syncs stamped "manual"; no user (b) |
| AM-48 alerts / attachments / supplier prices | STILL_OPEN (draft POs now excluded) | P2 | Dismissed alert stays hidden on recurrence; `.svg`, and `.exe` with an empty MIME type, are accepted (b) |
| AM-49 container status / dates | STILL_OPEN | P2 | Shipment created directly as closed, with arrival a year before the ETA (b) |
| AM-57 fiscal / partner validation | STILL_OPEN (UI mitigates) | P3 | Store accepts −50 %, an unknown partner, "not-a-date", 2031-13-45 (b) |
| AM-59 rounding / operationId / fast-moving | STILL_OPEN | P3 | 0.30000000000000004 stored. A reused operationId returns another item's movement. Fast-moving counts 40 units from a cancelled invoice (a-p01/p06) |
| AM-60 pricing / import store gaps | STILL_OPEN | P3 | Duplicate history row on re-apply; shipment editable after allocation; 0.01 tolerance; approve to catalog without approver; PO "received" without a GR (a-p04) |
| AM-61 supplier bank / customer payment voucher | STILL_OPEN (receipts tab now matches statement) | P3, latent P1 | The store accepts a payment voucher to a customer: cash 1,000 → 800 with no customer effect (a-p01/p05) |
| AM-62 KPI vs card disagreement | STILL_OPEN | P3 | Shipments KPI 2 vs card 1; GP sparkline uses the sales series (b) |

## 4. Independently calculated checks that pass

| Calculation | Expected | Actual | Result |
|---|---|---|---|
| Invoice lines with discounts | subtotal 156, discount 5 (3.21 %), total 151 | same | PASS |
| Receipts: partial, full, over-payment | 101 → 0; over-payment refused | same | PASS |
| Customer balance after several receipts (oldest-first) | 40, surplus 50 | same | PASS |
| Supplier balance after PI and partial payments | 149.75 in every view | same | PASS |
| Partial supplier payment on cash/bank settlement (`5a754ba`) | cash −40, payable 60; bank 10,000 → 7,500, payable 2,350 EGP | same | PASS |
| Return credit | 23.33; AR 127.67 | same | PASS |
| Cashbox / bank balances | 50.5 / 1,020 | same | PASS |
| Landed-cost allocation by value, quantity and weight (single currency) | hand values | same | PASS |
| Gross margin vs markup (Annex 02 §2.2) | 31.43 % / 45.83 % on 35 vs 24 | same (browser) | PASS |
| Warehouse balances after receive/transfer/issue | A = 22, B = 5 | same | PASS |
| Negative-stock, over-receipt, over-return, over-pay and double-post guards | refused | refused | PASS |
| Opening + In − Out = Closing (ledger replay) | 0 + 28 − 6 = 22 | opening −6 (unsigned adjustment / GR reversal) | **FAIL** (AM-08, NEW-B02) |
| Tax | — | not implemented; CD-09 VAT decision open | BLOCKED_BY_CLIENT_DECISION |
| Cash refunds on returns | — | no refund voucher; credit surplus tracked | BLOCKED_BY_CLIENT_DECISION (CD-05) |

## 5. New defects found in this audit

| ID | Sev | Defect | Evidence | Code |
|---|---|---|---|---|
| NEW-A01 | P1 | A **refused** purchase-invoice void still reverses the cash settlement: cash +40, open amount 30 → 70, while the invoice stays posted | a-p02 | `purchase-invoices-store.ts:voidPurchaseInvoice` |
| NEW-B01 | P1 | Margin-on-cost repricing writes a price of **0** for items with no cost in the rule's currency | b | `pricing-store.ts` |
| NEW-B02 | P1 | A goods-receipt reversal is shown as an *increase* in every inventory ledger view | b, B2 | inventory reports / hubs |
| BP-01 | P1 | A partly received PO with a posted GR and PI can be cancelled from the UI, which orphans 4 units and 160 outstanding | B1 | `purchase-orders-store.ts:TRANSITIONS`/`setPurchaseOrderStatus`; `purchase-order-details-view.tsx` |
| BP-02 | P1 | The sales invoice shows 300 open while AR shows 0: unlinked receipts are applied in AR but not on the invoice, so the money can be collected twice | B5 | `receipts-payments-store.ts:salesInvoiceReceiptOutstanding`, `sales-reports-hub.ts:customerReceivable` vs `customer-ar.ts` |
| NEW-A02 | P2 | Settlement picks any active account even in the wrong currency (root cause of AM-34) | a-p01 | `sales-invoices-store.ts:resolveSettlementFunding` |
| NEW-B03 | P2 | Returns reversed at the return-date FX rate: a fully returned sale leaves −400 EGP net sales | b | sales / profit hubs |
| NEW-B04 | P2 | An item's EGP catalog cost is ignored by every cost-of-goods path | b | COGS helpers |
| NEW-B05 | P2 | The partner distribution dialog shows 5,200 EGP profit on a 4,800 EGP sale with unknown cost | b | partners distribution |
| BP-03 | P2 | Purchase-invoice approval threshold is enforced only in the UI; the store posts an unapproved 150k EGP invoice | B7 | `purchase-invoices-store.ts:postPurchaseInvoice` |
| BP-04 | P2 | The inventory hub dates movements by UTC day (`createdAt.slice(0,10)`), not the Cairo day | B2 | `inventory-reports-hub.ts:buildLedger` (uncommitted) |
| NEW-A04 | P3 | A discount larger than the line amount is accepted on invoices and quotations | a | sales / quotation stores |
| NEW-A03 / B06 | P3 | A USD partner distribution is added raw into EGP entitlement (the UI forces EGP) | a, b | `partners-capital-store.ts:partnerEntitlementPosition` |
| NEW-A05 / B07 | P3 | Exported library functions still add raw USD + EGP (no screen uses them) | a-p03 | `profit-*`, `finance-balances.ts` |
| UI-N01 | P2 | Money shown rounded to whole units in the sales-invoice form and record: a unit price of 17.50 is shown as "USD 18", and 2 × "USD 18" is shown as "USD 35" | Browser (built-in), demo workspace, SI-2026-0001 | money formatter used by the sales forms |

## 6. Financial visibility (A5)

The cost-visibility settings are **not** applied to CSV item export, the stocktaking variance CSV, dashboard KPIs or the item purchasing tab. The masking helper has no callers. Any persona can change the setting. This is a frontend preference only, not server authorization (CR-AUTH-01). Status: STILL_OPEN (AM-23).

## 7. Recommended remediation order (business logic)

1. **AM-08 + NEW-B02:** signed movement ledger; balance = Σ movements; opening movements.
2. **AM-05 / AM-19:** one FX valuation helper with a missing-rate state (never treat USD as EGP). Removes the remaining AM-04 outputs: supplier master totals and CSV.
3. **AM-07:** close as of the approved closing date, only past years, in order.
4. **AM-25:** map import columns by header; partial update; reject invalid rows.
5. **AM-09 remainder:** route the item, spare, supplier, link, supplier-audit and fiscal-close loaders through the quarantine loader.
6. **BP-01 / AM-42, BP-02, NEW-A01:** PO cancel guard, one receivable source of truth, atomic PI void.
7. **AM-32:** post the approved variance.
8. **AM-14/33:** line currency (basis waits for DEC-TA2-COST-01).
9. **AM-20, NEW-B01, AM-17/28:** repricing safety; one profit function with a cost-unknown state.
10. **AM-23, AM-22 remainder** (frontend-only; server enforcement is CR-AUTH-01).

Pending decisions not assumed here: CD-01 … CD-10 and the 28 `DEC-TA2-*`.
