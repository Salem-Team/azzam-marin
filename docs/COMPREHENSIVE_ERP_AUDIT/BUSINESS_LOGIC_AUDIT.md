# Business Logic Audit

> **Audit date:** 2026-12-11 · **Baseline:** `a25ed08`. Method: each rule traced from the UI action through the store into the dependent stores, then exercised with tsx probes against the real modules. The master auditor confirmed the sales-chain rules in the browser on a production build.
> No business rule was invented. Where the annex is silent, the rule is recorded as an **ambiguity**. Where behaviour rests on an open `DEC-TA2-*`, it is **interim**, not approved.

## 1. Architecture facts that shape every rule

| Fact | Consequence |
|---|---|
| Each module is a separate browser `localStorage` store (`src/lib/*-store.ts`); postings that touch several stores (invoice → stock → cashbox → receipt) are sequential writes, not one transaction | A failure part-way leaves a half-posted document (AM-34, AM-35, AM-52). Two tabs overwrite each other (AM-11) |
| Stock balances and stock movements are stored separately; nothing reconciles them | AM-08: balance 75 next to a ledger that replays to −5 |
| Documents store **no exchange rate**; conversion happens at read time with the rate effective on the document date (or none) | A backdated rate silently restates history; a missing rate counts USD as EGP (AM-19) |
| No general ledger exists (CR-GL-01); revenue, COGS and equity are derived views, not postings | "Net profit", statutory close and equity cannot be produced (AM-17, AM-07) |
| The cost basis is undecided (DEC-TA2-COST-01 OPEN); interim = last landed cost, then catalog cost, labelled "Estimate" | Gross profit and valuation are estimates. Sales lines store no unit cost, so a later cost change restates past profit (AM-33) |
| Demo documents are written into the same stores as real documents (AM-01) | Every derived number mixes fabricated and real data |

## 2. Cross-module chain verdicts (the mandatory examples)

| Chain | Expected (annex basis) | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| Purchase Invoice → Stock | Per CR-PURCHASE-INVOICE-01/02, stock comes from the goods receipt / direct-PI receipt, once | Correct: GR posts receipt movements; PI qty ≤ received (matched) or ≤ ordered (direct) | WS3 probes | — | PASS (FE-local) |
| Purchase Invoice → Supplier balance | Posted PI raises AP in its currency | Raised, but supplier aggregates add USD and EGP raw; a posting rollback leaves the PI marked applied | WS3 probes | P0 (AM-04) / P1 (AM-35) | DEFECTIVE |
| Purchase Invoice → Cost | Item cost updated per the approved basis | Not decided (DEC-TA2-COST-01) | — | — | BLOCKED BY CLIENT DECISION |
| Goods Receipt → Warehouse stock | Receipt movement into the chosen warehouse; no over-receipt | Correct; over-receipt blocked | WS2 P2, WS3 | — | PASS (FE-local) |
| Sales Invoice → Stock | Issue on post; insufficient stock blocked | Correct: **browser** 80 → 75 with movement; qty 200 > 80 blocked | Browser J-S1 | — | PASS |
| Sales Invoice → Customer balance | Credit sale raises AR | Correct for real invoices; demo invoices add USD 46,777 of unbacked AR | Browser, WS4 | P0 (AM-01) | DEFECTIVE (data) |
| Sales Invoice → Revenue | Revenue recognised | Derived view only; no GL | — | — | BLOCKED BY CHANGE REQUEST (CR-GL-01) |
| Sales Invoice cancel → Stock / AR / cash | Reverses exactly what is still outstanding | Over-restocks after returns (AM-02); orphans receipts (AM-03); cancel/return of demo invoices adds stock never issued | WS2, WS4 probes | P0 | FAIL |
| Sales Return → Stock | Sellable returns restock; qty ≤ eligible; once only | Correct: **browser** 75 → 77; 7 > 5 blocked | Browser J-S2 | — | PASS |
| Sales Return → Customer balance / amount | Customer account credited; financial effect recorded | Credit recorded. On a **cash** invoice there is no refund path (credit only); damaged/quarantine returns are not stocked anywhere but are credited in full | Browser, WS4 | — | PARTIAL + ambiguity |
| Customer Receipt → Cashbox / Customer balance | Cash in; AR down; over-allocation blocked | Correct for linked receipts | WS4 probes | — | PASS |
| Supplier Payment → Cashbox / Supplier balance | Cash out; AP down; insufficient funds and currency mismatch blocked | Linked payments correct; unlinked payments uncapped (AM-15) | WS3 probes | P1 | PARTIAL |
| Shipment costs → Landed cost → Item cost | Charges allocated by value / qty / weight / manual; preview; approve; update final item cost; keep history | Value/qty/weight maths correct (sums within float precision); manual per charge computed by value; no currency; final cost written to a side field that valuation ignores | WS3 probes | P1 (AM-14), P2 (AM-33) | DEFECTIVE |
| FX rate → Conversion → Reports | One documented rate per document; no mixing | Mixed-currency sums in 8+ aggregates; missing FX → USD as EGP; price history old FX wrong | WS5, WS6 probes | P0 (AM-04) / P1 (AM-19) | FAIL |
| Stock Transfer → Source / Destination | −qty at source, +qty at destination, atomic | Correct (6/4 in probe); a failing multi-line batch persists intermediate state before rollback | WS2 P3 | P3 | PASS with defect |
| Stocktaking → Adjustment → Balance | Approved variance posted | Posts counted − live (undoes later sales); unbaselined lines silently skipped | WS2 S1–S5 | P1 (AM-32) | FAIL |

## 3. Calculation rules

| Rule | Expected | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| Invoice line total | qty × price − discount, rounded to currency minor unit | qty × price − discount, **unrounded** float (0.30000000000000004) | WS4 probe | P3 | PARTIAL |
| EGP sell price | USD sell × approved FX (§27) | Correct formula; catalog uses a newly entered (even future) rate while price lists use today's | WS5 | P1 | DEFECTIVE |
| Margin-based price | cost × (1 + margin) in the same currency | EGP rule uses the USD cost as EGP | WS5 `p2.out` | P0 | FAIL |
| Gross margin vs markup (Annex 02 §2.2) | margin = P/S, markup = P/C; never confused | Correct | WS6 | — | PASS |
| Profit by dimension | One currency | Mixed USD + EGP | WS5 `p3.out`, WS6 | P0 | FAIL |
| Profit with unknown cost | Excluded / flagged | 100% margin | WS6 | P1 | FAIL |
| Inventory value | All units valued | Items without EGP cost dropped | WS2, WS5 | P0 | FAIL |
| Net profit (§11 "صافي الربح وفق البيانات المسجلة") | Sales − COGS − recorded expenses | Not computed; dashboard labels gross estimate as "Net Profit" | WS5, WS7, browser | P1 | NOT IMPLEMENTED / mislabelled |
| Cash flow (A2 §3.1) | closing = opening + in − out; transfers excluded | Formula and transfer exclusion correct; opening balances counted as inflows | WS6 | P1 | DEFECTIVE |
| Ownership % (A2 §6.3) | Sums to 100%, comparable currency | Mixed currency; rounding leak to 99.99% | WS6 | P0 / P1 | FAIL |
| Landed cost (value/qty/weight) | Σ allocations = cost | Correct within float precision; no residual policy; manual tolerance 0.01 | WS3 | P3 | PASS with defect |
| AR aging | Buckets on due date, as-of date, reconciles to balance | Uses invoice date (no due date), date-range filtered, ≠ balance | Browser, WS4 | P1 | FAIL |

## 4. Validation, duplicate prevention and state transitions

| Rule | Status | Evidence |
|---|---|---|
| Item code unique (create/edit) | PASS | WS1 |
| Barcode unique | FAIL (AM-13) | WS1 |
| Spare part number unique | FAIL via Items edit (AM-44) | WS1 |
| Engine serial unique | PASS | WS1 |
| Negative / zero / fractional-tiny stock qty rejected | PASS | WS2 P1 |
| Negative stock blocked (single tab) | PASS | WS2, browser |
| Negative stock blocked (two tabs) | FAIL (AM-11) | WS2 P9 |
| Same document posted twice / rapid double submit | PASS (operationId + submit lock) | WS2, WS4 |
| Over-receipt, over-invoice, over-return, over-allocation (linked) | PASS | WS3, WS4, browser |
| Over-payment (unlinked supplier payment) | FAIL (AM-15) | WS3 |
| Duplicate supplier invoice number | FAIL (AM-42) | WS3 |
| Duplicate quotation number | FAIL (AM-38) | WS4, WS7 |
| Quotation → invoice double conversion | PASS | WS4 |
| Fiscal-year overlap rejected | PASS | WS6 |
| Fiscal close order / future year | FAIL (AM-07) | WS6 |
| Duplicate partner distribution | FAIL (AM-24) | WS6 |
| Approval state machine | FAIL (AM-22) | WS6 |
| Deleting referenced master data | FAIL (AM-12) | WS1, WS7 |

## 5. Interim logic in use (OPEN decisions — not approved business rules)

| Decision | Interim behaviour in code | Labelled in UI |
|---|---|---|
| DEC-TA2-COST-01 | Last landed → catalog cost; "Estimate" | Yes |
| DEC-TA2-PFI-RET | Returns reverse sellable COGS | No |
| DEC-TA2-PFI-DISC | Margin net of line discount | No |
| DEC-TA2-PFI-SUP | Supplier profit estimate | Yes |
| DEC-TA2-FY-CLOSE / REOPEN | Soft close; reopen disallowed | No |
| DEC-TA2-PIC-OWN | UI says capital pro-rata (contradicts the register's manual-schedule default) | No |
| DEC-TA2-CSM-WF / MAP | 6-status workflow mapped to Annex 01 statuses | No |
| DEC-TA2-SAN-THR | Interim alert thresholds | Yes (code + UI) |
| DEC-TA2-XIE-DUP | "Skip" pre-selected | No (and contradicts "explicit choice") |

None of these may be presented to the client as final policy.

## 6. Detailed business-logic matrices per workstream (verbatim)



### WS1 business-logic matrix

| Business rule | Expected | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| Item code unique (create) | Reject duplicate | Rejected (store + UI), case-insensitive | items-store.ts:470; items-store.test.ts | — | PASS |
| Item code unique (edit) | Reject duplicate except self | Rejected | items-store.ts:519 | — | PASS |
| Item code format | Consistent format | `ITM-` + 2–20 alnum/dash | item-validation.ts:52 | — | PASS |
| Barcode unique (system's own helper `isBarcodeTaken` + generator implies uniqueness) | Reject duplicate barcode on create/edit | Accepted on create and edit; helper never called outside tests | probe P1/P1b; `grep isBarcodeTaken` → only items-store.ts + test | P1 | FAIL (D-ITM-01) |
| Spare Part Number unique | Unique across spare records whatever path edits them | Enforced in spare create/edit, bypassed by Items edit of the spine | probe P5 | P2 | FAIL (D-ITM-04) |
| PN / OEM uniqueness in Items | Annex silent | No check | probe P1 | — | AMBIGUITY (AMB-03) |
| Item record identity stable after delete | Deleted ID never reused | `generateItemId` = length+1 → reuses deleted ID; stale spare/engine/draft-line refs rebind to the new unrelated item | probe P16 | P1 | FAIL (D-ITM-05) |
| Deleting an item linked to a spare record | Block or cascade | Item deleted, spare record orphaned (and later rebinds per D-ITM-05) | probe P3 | P1 | FAIL (D-ITM-03) |
| Deleting an item linked to an engine (`engine.itemId`) | Block or clear link | Link left dangling | probe P4 | P2 | FAIL (D-ITM-03) |
| Deleting an item with stock/movements | Block | Blocked (`has-stock`/`has-movements`) | items-store.ts:589-591 | — | PASS (but see D-ITM-02 side-effect) |
| Failed delete must not destroy related data | No side effects on refusal | Item-details delete removes supplier links + image *before* the refusal | probe P15 | P2 | FAIL (D-ITM-02) |
| Deleting an item referenced by draft quotations/POs | Block or warn (annex silent) | No check (deleteItem checks only inventory) | items-store.ts:584-627 | P2 | SUSPECTED impact (see S-02) |
| Negative prices / min stock | Rejected | UI rejects; store accepts negative prices (min stock clamped) | probe P12/P12b | P3 | PARTIAL |
| Empty selling price | Annex silent | Saved as 0 | probe P12c | — | AMBIGUITY |
| Items ⇄ spare data consistency | Same PN/OEM in both views | Clearing OEM/PN in Items is ignored by spare overlay (`||` fallback) | probe P13; spare-parts-store.ts:258-262 | P2 | FAIL (D-ITM-06) |
| USD/EGP sell price coherence after spare edit | sellUsd follows new sellEgp (or stays coherent with FX) | sellEgp 485→1940 leaves sellUsd = 10 (should be 40 at 48.5) | probe P6 | P2 | FAIL (D-ITM-07) |
| Linking a spare to an existing catalog item | Must not silently change a different item class | Selecting a `marine_engine` item in the spare wizard converts it to `spare_part` and overwrites name/price | probe P7 | P2 | FAIL (D-ITM-10) |
| Engine serial unique | Reject duplicate | Enforced create/edit | marine-engines-store.ts:249,286 | — | PASS |
| Engine delete unlinks spares | Clear compatibleEngineIds | Done by `deleteMarineEngineAndUnlink` (only path used by UI) | engines-directory.tsx:348; engine-details-view.tsx:301 | — | PASS |
| Engine/spare delete cleans compatibility evidence | Clear or mark evidence links | Not touched | spare-parts-store.ts:817-852; engine-compatibility-store.ts (no delete hook) | P3 | FAIL (D-ENG-03) |
| Verifying one compatibility review must not change other links | Other links unchanged | Directly-linked spare with only a *pending* review is unlinked | probe P9 | P2 | FAIL (D-ENG-01) |
| Alternative relationship visibility from both sides | Annex: "alternatives & compatibles with each other"; ambiguity on symmetry | Directed only; B's page doesn't show A | probe P8 | P2 | FAIL / AMBIGUITY (D-XREF-01, AMB-10) |
| Self / duplicate / unknown alternative link | Reject | Rejected | spare-parts-store.ts:551-611; cross-reference.test.ts | — | PASS |
| Search by barcode/PN/OEM/name/code | Match | Match in directory + topbar | probe P1e; tests | — | PASS |
| Search by serial number | Match unit serials | Only engine serials of engines linked to an item | catalog-query.ts:236-242 | P2 | PARTIAL |
| Mutations restricted by role | Role check on every sensitive mutation | No mutation checks role anywhere | grep of permission helpers | P0 (if claimed) | FAIL (D-RBAC-01) |
| Demo admin cannot be disabled | Guard holds on all paths | Bypassed via edit form | probe P11b | P2 | FAIL (D-RBAC-02) |
| User email valid | Valid email | Store/UI accept "not-an-email"; store accepts empty names | probe P11c | P3 | FAIL (D-RBAC-03) |
| Disabled user loses access | Access revoked | No login exists — flag has no effect | users-settings-store.ts | — | NOT IMPLEMENTED |
| 100k items persisted | Supported | 82.8 MB JSON ≫ localStorage quota | probe PERF | — | NOT IMPLEMENTED |

---

### WS2 business-logic matrix

| Business rule | Expected | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| Goods Receipt → warehouse stock | Stock goes up in the chosen warehouse by the received qty, exactly once; PO receivedQty updated; over-receipt refused | As expected. Rollback restores stock, PO and receipts on failure | `goods-receipts-store.ts:179-315`; GR tests (8 pass) | — | PASS (FE-local) |
| Import shipment (non-PO) → stock | Posted once | Once per shipment (`stockPostedAt` guard + per-line opIds). PO-linked shipments are forced through GR | `import-shipments-store.ts:493-560` | — | PASS |
| Stock Transfer → source and destination | Source −q and destination +q together; refused if source < q; no partial batch | As expected in-process (probe P3: 6/4; failed batch rolled back). A failed batch persists intermediate state first (P3: writes=2, intermediate qty 5 then 6) | `inventory-stock-store.ts:567-733` | P3 | PASS with defect D-INV-11 |
| Stocktaking → adjustment → balance | Approved variance is posted; final balance = counted qty adjusted correctly for movements during the count; every counted line is handled | Posts physical − live. When a movement happens after the count, the posted qty differs from the approved variance (S1: approved 0, posted +2, final 10 instead of 8). Counted items with no ledger row are skipped while the session shows "applied" (S2: counted 7, ledger 0) | `stocktaking-store.ts:1168-1219`; probe S1/S2 | P2 | FAIL (D-INV-05, D-INV-06) |
| Manual adjustment → balance | Signed movement; reports show the correct direction and running balance | Balance updates correctly. The movement has no sign; direction is guessed (default "increase"); running balance breaks after it (P5: 8 vs 5) | `inventory-operations.ts:129-158`; `inventory-reports.ts:703-734` | P1 | FAIL (D-INV-04) |
| Sales invoice post → stock | Issue each line once from the invoice warehouse; refuse if short; roll back on failure | As expected (S3: double post → 6; oversell refused, balance unchanged) | `sales-invoices-store.ts:440-560` | — | PASS |
| Sales invoice cancel → stock | Reverse only the qty that is still outstanding, never more than was issued | Re-receives the **full** invoice qty even after posted returns (S3: final 13, max possible 9/10). Demo-seeded posted invoices that never issued stock can be cancelled and add phantom stock (S4: item-sp-001 15→32) | `sales-invoices-store.ts:570-640`; probe S3/S4 | **P0** | FAIL (D-INV-01, D-INV-10) |
| Sales return → stock | Sellable returns restocked once, within eligible qty; damaged handled per the approved condition | Sellable restocked once (S3: 9; double post idempotent). Damaged/quarantine leave no inventory record at all | `sales-returns-store.ts:357-393` | P2 (ambiguity) | PARTIAL |
| Negative stock prevention | No path drives a balance below 0 | Single tab: holds for issue, transfer, SI and stocktaking (P1, S3). Cross-tab: stale in-memory state allows an oversell and loses the other tab's movement (P9: real −2, stored 2) | `inventory-stock-store.ts:457-460, 593-596`; probe P9 | P1 | PARTIAL (D-INV-09) |
| Idempotency (same document posted twice / rapid double submit) | Second post has no effect | operationId guard on every ledger write; SI/SR/stocktaking status checks; GR clientRequestId; UI submit-locks on adjustments, transfers, GR, SR (P2, S3, S2 reapply). Reusing an opId for a *different* operation silently returns the old movement (P2: issue call returned the earlier receipt) | `inventory-stock-store.ts:387-390, 448-451`; `submit-lock.ts` | P3 | PASS with defect D-INV-12 |
| Balances derived from ledger | One source of truth, or balances that reconcile to the ledger | Stored separately. The seed inserts balances without movements, and adjustments cannot be replayed (P4: replay −5 vs stored 75). No reconciliation check exists | `inventory-stock-store.ts:47-48, 155-160`; `mock-dashboard-ops.ts:215` | P1 | FAIL (D-INV-02) |
| Catalog qtyOnHand bypass | Catalog seed qty is never treated as stock | Respected: `item-on-hand.ts` uses only the ledger (catalog qty shown only as `catalogSeedQty`). The bypass comes instead from the demo balance seed (D-INV-02) | `item-on-hand.ts:50-84`; grep shows no `.qtyOnHand` consumer | — | PASS (but see D-INV-02) |
| Stock value | Agreed valuation basis | Current catalog cost × qty, USD and EGP summed separately, no FX. Dashboard picks the partial EGP sum | `inventory-reports.ts:275-360`; `dashboard-metrics.ts:241-254` | P1 (dashboard) | BLOCKED (DEC-TA2-COST-01) + D-INV-07 |
| Low-stock threshold | One consistent rule across views | Two rules (company total vs per-warehouse row), both strict `<` while a code comment says "at or below" (P6) | see TA-05-14 | P2 | FAIL (D-INV-08) |
| Slow / fast-moving definitions | Client-defined thresholds | Invented: 30-day default inactivity; fast = issue qty ranking | `inventory-reports.ts:466, 567-695` | — | AMBIGUITY (annex silent) |
| Consistency: inventory pages vs item on-hand vs dashboard vs reports | Same figures | Item on-hand, warehouse details and qty reports agree (same balances). Dashboard value and shortage count disagree with the reports (D-INV-07, D-INV-08). Best-sellers (invoice-based, includes seed) disagree with fast-moving (ledger-based) (S4: 2,017 sold vs 0 issued) | probes P6, S4, S5 | P1/P2 | FAIL |
| Cross-tab sync | Another tab's write is merged or the action is refused | Reload happens only on a storage / BroadcastChannel event (`cross-tab-store-bridge.tsx:37`). Writes overwrite the whole payload from memory; there is no compare-and-set on stock writes (`use-stale-form-guard` is not used by the stock store) | probe P9 | P1 | FAIL (D-INV-09) |

---

### WS3 business-logic matrix

| Business rule | Expected | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| PO lifecycle | Status follows receipts; no "received" without GR | GR drives partially_received/received correctly. Store still allows approved→received with 0 received (UI does not expose) | probe A, B; `purchase-orders-store.ts:485-492` | P3 | Defect (latent) |
| Over-receipt prevention | GR qty ≤ outstanding | Enforced at GR and again at PO apply; full rollback on failure | probe A "over-receipt"; `goods-receipts.test` | — | OK |
| PI qty vs received (matched) | Σ PI qty ≤ received | Enforced (`qty-exceeds-received`) | probe A | — | OK |
| PI qty vs ordered (direct) | ≤ ordered on commitment PO | Enforced (`qty-exceeds-ordered`); GR on commitment PO capped (probe J) | `purchase-invoices-store.ts:407-415` | — | OK |
| PI currency/price vs PO | PI currency = PO currency, or explicit FX; price variance controlled | EGP PI accepted on USD PO; price 25 vs PO 20 accepted with no flag in the store | probe A | P2 | Defect D-PUR-01 |
| Purchase Invoice → stock | No stock on PI; stock via GR only (CR-PI-01) | As designed: PI post leaves stock 0 (probe J) | `purchase-invoices-store.ts:898-901` | — | OK (per CR) |
| Purchase Invoice → supplier balance | Posted PI raises AP in its currency | Derived AP is correct per currency. Master scalar `totalPurchases/balance` adds raw amounts across currencies (100 USD + 5,000 EGP = 5,100) | probe C | P2 | Defect D-SUP-03 |
| Purchase Invoice → item cost | Purchase price feeds item cost (method = DEC) | Never: `costUsd` stays at the manual value after GR+PI (10 vs 20/25) | probe A | — | BLOCKED (DEC-TA2-COST-01), recorded |
| PI void | Reverse AP; block if paid | Blocks with linked payments (`has-payments`). Voids settlement. Stock remains; PO re-invoiceable (probe J) | probe J | — | OK (stock-on-void policy = ambiguity A-6) |
| PI post rollback | Failed post leaves no side effects; retry applies once | Supplier idempotency marker (`purchaseIds`) survives rollback, so the retry skips the posting: totalPurchases 0, balance −100 (probe E) | `suppliers-store.ts:370-376, 393-414`; `purchase-invoices-store.ts:946-952` | P2 | Defect D-SUP-02 |
| Supplier payment → cashbox/bank | Treasury debited in same currency; insufficient funds blocked | Correct: 600,000 EGP vs 500,000 balance → `insufficient-funds`. USD payment from EGP box → `currency-mismatch` | probe D | — | OK |
| Supplier payment → supplier balance (linked) | ≤ PI outstanding | Enforced (`overpayment`) | probe D | — | OK |
| Supplier payment → supplier balance (unlinked) | Capped at AP, or excess shown as supplier credit | Uncapped. 1,000 against AP 100 posts. AP/aging show 0, statement −900, PI linked outstanding still 100, so the PI can be paid again | probe D | P1 | Defect D-SUP-01 |
| Supplier statement reconcile | Opening + PI − payments = closing = AP | No opening balance. Closing = AP only when there is no excess payment. Diverges otherwise (−900 vs 0) | probe D | P1 (via D-SUP-01) | Defect |
| Aging buckets | Due-date based, as-of | Correct boundaries | probe I | — | OK |
| FX in purchasing | Explicit conversion or currency segregation | Segregated per currency in AP (good). No conversion path (USD PI cannot be paid from EGP). Several aggregates sum currencies raw: supplier scalars, `derivedApTotal` (filter/sort), `poApprovedTotal` shown as USD, open-PO value, overview monthly chart. `useSupplierSummary.outstanding` drops EGP | probe C, K; `supplier-query.ts:11-14`; `suppliers-store.ts:244-246` | P2 | Defect D-SUP-03 |
| Shipment costs → landed cost: sum integrity | Σ allocations = Σ charges | Value/qty/weight: equal within FP (99.99999999999999). Manual: ±0.01 tolerance lets 0.005 go unallocated. No penny rounding/residual policy | probe F | P3 | Defect D-IMP-07 |
| Weight method, partial weights | Use weight only when data exists | Whole charge rejected if any line weight is 0 (defensible). Unit of weight ambiguous | probe F | — | OK + ambiguity A-5 |
| Manual method & per-charge choice | Manual per charge honoured | Per-charge manual → value. Document manual + any non-manual charge → manual shares ignored (expected A=70/B=10/C=10, got 30/30/30) | probe F | P1 | Defect D-IMP-03 |
| Allocation idempotency | Allocate/approve once | Idempotent (`allocatedAt`, `catalogCostAppliedAt`); charges locked after allocation | probe G | — | OK |
| Shipment edit after allocation | Locked, or re-allocate | Store `updateImportShipment` keeps old `allocatedUnitCost` while qty changes / lines are added (implied 125 vs recorded 100). Not reachable from UI | probe G | P3 | Defect D-IMP-06 (latent) |
| Landed cost → item cost | Final item cost updated in the correct currency and used consistently | Written to `lastLandedCostUsd` only. EGP goods value stored as USD (500 EGP → 600 "USD"). Inventory valuation uses `costUsd` (10) while profit uses landed (12.5). Last shipment overwrites | probe G, H | P1 / P2 | Defects D-IMP-02, D-IMP-04 |
| Allocation after goods sold | Policy-defined (no retro-restatement unless decided) | No guard. Profit reports recompute past sales with the current landed cost (sales lines carry no cost snapshot), so historical profit is restated retroactively | `profit-reports.ts:80-96, 119, 160`; `types/sales.ts:12-20` | P2 | Defect D-IMP-10 |
| Operational data integrity | No fabricated operational records | 11 demo shipments auto-seeded into the import-shipments store whenever it is empty. Allocating on one overwrote real item `item-sp-001` landed cost (null → 65) | probe C (`probe-ws3c.out`) | P1 | Defect D-IMP-01 |
| Supplier invoice uniqueness | Same supplier invoice no. not booked twice | Accepted twice | probe K | P3 | Defect D-PUR-04 |
| Commitment PO ↔ posted PI | Cannot cancel a commitment PO whose PI is posted | Cancel allowed from the archive; PI remains posted with AP 50; goods can never be received | probe K | P2 | Defect D-PUR-02 |

---

### WS4 business-logic matrix

| Business rule | Expected | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| Sales invoice post → stock | Issue each line once from the invoice warehouse; block if insufficient | Correct. Idempotent via operationId; oversell blocked with `insufficient-stock` and stock left unchanged | probe [2] 11>10 → error, stock 10; probe [3] stock 10→7; double post → 7 | — | PASS |
| Sales invoice post → customer balance | Credit: AR += total. Cash/bank: AR net 0 | Correct (credit 300 outstanding; cash/bank settled) | probe [3] | — | PASS |
| Sales invoice post → revenue | Revenue recognised (GL) | No GL; "revenue" exists only as a derived sum of posted invoices | CR-GL-01 | — | BLOCKED (CR-GL-01) |
| Cash sale → cashbox | Cashbox in invoice currency += total | +100 in USD box | probe [3] | — | PASS |
| Cash sale with no cashbox in invoice currency | Clear error before any side effects | Falls back to a box in another currency → `currency-mismatch`, invoice rolled back to draft, **orphan draft RCT voucher left bound to the invoice**, UI shows generic error | probe [4] | P2 | FAIL (D-SAL-04) |
| Bank-transfer sale → bank | Chosen bank += total | First active bank in currency (else any bank) += total; user cannot pick | probe [3] +200; code :329-333 | P2 | PARTIAL |
| Invoice cancel (posted) → stock | Reverse only the net qty still out (sold − returned) | Re-receives **full** invoice qty even after posted returns | probe [5]: 6→8 (return)→12 (cancel), expected 10 | P0 | FAIL (D-SAL-01) |
| Invoice cancel (posted credit) → linked receipts | Block the cancel, auto-void the receipts, or turn them into customer credit | Receipts stay posted (cash stays in box) but are excluded from AR, statement and surplus | probe [6]: cashbox +60, receiptsUsd 0, surplus 0, statement 0 lines | P0 | FAIL (D-FIN-01) |
| Invoice cancel (posted cash) → settlement | Void the settlement receipt, reverse cash | Correct (fails closed if void fails) | code :590-599; sales-settlement-ar.test.ts | — | PASS |
| Seeded posted invoices | Every posted invoice is backed by stock issue + AR | 36 seeded "posted" invoices with **no** stock movements; AR USD 24,579 + 22,198 | probe-ws4b [15] | P1 | FAIL (D-SAL-02) |
| Cancel/return of seeded invoice → stock | No phantom stock | Cancel added 17 units never issued; return added 38 | probe-ws4b [15] | P0 | FAIL (D-SAL-03) |
| Sales return → stock (sellable) | += qty in return warehouse | Correct | probe [5] | — | PASS |
| Sales return → stock (damaged/quarantine) | Recorded per approved condition | Not recorded anywhere | probe [8] delta 0 | — | AMB-WS4-03 |
| Sales return qty > sold / return twice | Blocked | Blocked at create and re-checked at post; repeat post idempotent | probe [8] | — | PASS |
| Sales return → customer balance | Outstanding −= unit net × qty | Correct; on a cash invoice → surplus 50 with no refund path | probe [7] | — | PARTIAL (AMB-WS4-04) |
| Sales return → return amount | Snapshot credit amount + currency | `financialCreditAmount` = 50 USD | probe [7] | — | PASS |
| Customer receipt → cashbox | += amount in matching-currency account | Correct; currency mismatch rejected | receipts-payments-store.test.ts; sales-settlement-ar.test.ts | — | PASS |
| Customer receipt → customer balance | Outstanding −= amount; linked receipt ≤ invoice outstanding | Correct; over-allocation rejected at create and at post | probe [11] | — | PASS |
| Unallocated receipt > due | Customer credit | Surplus 480 shown on balances page | probe [11] | — | PASS (display only) |
| Customer refund voucher | Reduce surplus, reduce cash | UI forbids it. Store accepts `payment`+`customer`, reduces cash, AR unchanged (surplus still 480) | probe [11] | P3 | FAIL (D-SAL-10, UI-unreachable) |
| Cashbox balance negative | Blocked | Blocked (`insufficient-funds`) | probe-ws4b [12] | — | PASS |
| Bank inter-account transfer | Both sides, same id; conserve total | Correct; cross-currency rejected without side effects | bank-accounts-store.test.ts; probe [12] | — | PASS |
| Customer statement reconciles | opening + invoices − receipts − returns = closing | Line sums equal outstanding (50 = 50) but no opening/closing/running balance; currencies interleaved | probe [9] | — | PARTIAL |
| AR aging = customer outstanding | Equal | Aging 100 vs outstanding 50 (cash-invoice return credit ignored); voided cash settlement → outstanding 100, aging 0 rows | probe [9], [13] | P1 | FAIL (D-FIN-02) |
| Aging buckets | Age from due date | Age from invoice date; 1-day-old invoice = "1–30 overdue" | probe [9] | P2 | FAIL (D-FIN-03) / AMB-WS4-02 |
| Multi-currency in customer balance | Never summed without conversion | Balances page splits by currency; **customers directory sums USD+EGP and shows it as USD** ($10,100 for 100 USD + 10,000 EGP) | probe [10]; customers-directory.tsx:137,274 | P1 | FAIL (D-CUS-01) |
| Invoice line math | Correct, rounded to currency precision | 3×0.1 = 0.30000000000000004 stored; discount > gross clamped to 0 silently; discount is absolute only | probe [1] | P3 | PARTIAL (D-SAL-08) |
| Invoice edit after posting | Blocked | `not-draft` | code :404-406 | — | PASS |
| Quotation → invoice double conversion | Once only | Second call returns the same invoice | probe [14] | — | PASS |
| Quotation with duplicate item lines → convert | Consistent rules | Quote accepted; conversion throws `duplicate-line-item` (generic UI message) | probe [14] | P2 | FAIL (D-SAL-06) |
| Quotation numbering | Unique | `QT-2026-0002` issued twice after deleting a draft | probe [14] | P2 | FAIL (D-SAL-05) |
| Converted quote whose invoice is cancelled | Allow re-invoice or mark closed | Stays bound; reconvert returns the cancelled invoice | probe [14] | P3 | FAIL (D-SAL-09) |
| Treasury movement date | Voucher document date | Posting wall-clock time (invoice 2026-12-01 → movement 2026-12-11T12:53Z) | probe [3] | P3 | FAIL (D-FIN-05) |
| Treasury history retention | Complete | Last 500 movements only; opening line dropped | probe-ws4c | P2 | FAIL (D-FIN-04) |

---

### WS5 business-logic matrix

| Business rule | Expected | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| FX lookup | Approved rate effective on the document date | `getRateAsOf(date)` = latest effectiveDate ≤ date. Correct, but invoices store no FX, so history is recomputed on every render. | `exchange-rates-store.ts:159-176`; probe p4 K1/K2: USD 100 invoice changes from 4,850 to 3,000 EGP after a backdated rate is entered | P2 | DEFECTIVE |
| FX missing (doc before first rate) | Flag as unavailable; never treat USD as EGP | Dashboard KPIs return null (honest). Sales reports and the dashboard trend add **USD as EGP** (`?? amount`). | `sales-reports-analytics.ts:32-35`; `dashboard-sales-trend.ts:63-66`; probe p3 C2/C3 = 100 | P1 | DEFECTIVE |
| USD+EGP aggregation (profit by item/customer/supplier) | Convert to one currency at doc-date FX | Raw sum of invoice-currency amounts minus USD COGS, displayed as USD | `profit-reports.ts:283,360,384,562`; probe p3 B1 revenue 4950, margin 99.5 % | **P0** | DEFECTIVE |
| USD+EGP aggregation (sales invoice summary) | Per-currency or converted | Raw sum formatted as USD | `sales-reports-workspace.tsx:169,959` | **P0** | DEFECTIVE |
| USD+EGP aggregation (sales by customer) | Converted | EGP-converted column used for sort. The displayed "Total" for mixed customers is `String(rawSum)`; CSV exports the raw sum. | `sales-reports-workspace.tsx:191-192,993-995,386-390` | P1 | DEFECTIVE |
| USD+EGP aggregation (profit report totals) | USD-normalized | Correct (EGP→USD at doc date) | `profit-reports.ts:36-45`; probe p3 B3 = 200 | — | OK |
| USD+EGP aggregation (dashboard KPI sales/GP) | EGP at doc date | Correct when FX present | `dashboard-metrics.ts:65-68`; probe p3 B5 9700 / 8536 | — | OK |
| Inventory value (dashboard) | Σ qty × cost in one currency, all items | `totalValueEgp` (only items with stored `costEgp`) is used if > 0. Items with null costEgp (engines) are **dropped**. Fallback `?? totalValueUsd` would label USD as EGP. | `dashboard-metrics.ts:241-254`; `inventory-reports.ts:304-350`; probe: 263,729 EGP shown vs 104,937 USD ≈ 5,089,464 EGP | **P0** | DEFECTIVE |
| Gross profit (dashboard / profit) | Revenue − COGS at cost at the time of sale | Revenue − (last landed cost, else **current** catalog cost) × qty. Labelled "estimate, not net". | `profitability-math.ts`; `dashboard-metrics.ts:175-239` | P2 (open decision) | BLOCKED (DEC-TA2-COST-01) |
| GP when cost FX missing | Exclude whole invoice | Revenue counted, COGS line skipped (`continue`), so GP is overstated | `dashboard-metrics.ts:198-203` | P3 | DEFECTIVE (edge) |
| "Profit" trend line | A profit measure | Sales − purchases (inventory buying is not COGS), labelled "Profit (EGP)" | `dashboard-sales-trend.ts:120`; `sales-trend-chart.tsx:241`; i18n `chart.profit`="Profit" | P1 | DEFECTIVE |
| GP KPI sparkline | GP series | Uses the sales series | `dashboard-metrics.ts:356` | P3 | DEFECTIVE |
| Net profit | Revenue − COGS − recorded expenses | Not computed; shown as unavailable | `profit-reports.ts:76-77` | — | NOT IMPLEMENTED (honest) |
| Total sales KPI vs sales report | Same basis or labelled difference | KPI nets returns; report does not; KPI links to report | `dashboard-metrics.ts:145-159` vs `sales-reports-analytics.ts:234-267` | P2 | DEFECTIVE |
| Shipments KPI vs card | Same counts | KPI counts in_transit + draft incl. delayed (8); card splits in-transit 7 / delayed 1 | `dashboard-metrics.ts:276-282` vs `shipment-status-card.tsx:24-44` | P3 | DEFECTIVE |
| EGP = USD × FX | Applied with the approved, currently effective FX | FX-save confirm: price lists use today's rate, catalog uses the newly entered rate even if future-dated | `exchange-rates-directory.tsx:63-72`; probe p4 L1: catalog 1050 vs price list 525 for the same item | P1 | DEFECTIVE |
| Margin-based price (EGP) | EGP cost × (1+m) | `costEgp ?? costUsd`, so a USD cost is used as EGP | `automatic-repricing-store.ts:240-241`; probe p3 E1: 18,500 USD engine priced 26,825 EGP (cost ≈ 897,250 EGP) | **P0** | DEFECTIVE |
| Margin source | Item / category margin | Rule-wide margin only; item `targetMarginPct` ignored | `automatic-repricing-store.ts:239-247` | P2 | NOT IMPLEMENTED |
| Exclusions | 3 distinct flags, honoured by auto and bulk | 1 flag; margin rule ignores it; % bulk skips FX-insensitive items | `automatic-repricing-store.ts:284`; `bulk-price-updates-store.ts:150` | P2 | DEFECTIVE |
| Repricing idempotency | Re-apply produces no new effects | Prices idempotent; history duplicated (no-op rows) | probe p2 D2 | P3 | DEFECTIVE |
| Bulk preview → apply | Apply recomputes or rejects if base changed | Applies frozen `newPrice`; two +10 % jobs give +10 % with a wrong "previous"; a manual edit is overwritten | probe p2 F2/F3/F4 | P1 | DEFECTIVE |
| Bulk empty filter | Zero lines | Whole list | probe p2 F1 (`itemIds: []` → 2 lines) | P1 | DEFECTIVE |
| Bulk confirm/approval | Confirm by authorized user | No dialog, no authz | `bulk-price-updates-directory.tsx:282-289` | P2 | DEFECTIVE / CR-AUTH-01 |
| Price history old FX | FX before change | Always the current FX | probe p2 D1 (52/52) | P1 | DEFECTIVE |
| Item price history retention | Complete | Capped at 50, date-only, no user | `items-store.ts:379,390,728,804` | P2 | DEFECTIVE |
| FX sync source | "system/auto" | Stamped "manual" | `items-store.ts:775,789,802` | P3 | DEFECTIVE |
| Rounding | Consistent 2 dp | 2 dp in conversion and price writes; report aggregates unrounded (display formatting) | `exchange-rates-store.ts:175`; `price-lists-store.ts:316` | — | OK |
| KPI derivation (provenance) | From real business docs | From stores, but stores **auto-install fabricated posted invoices, shipments, stock** whenever empty | §3 | **P0** | DEFECTIVE |

---

### WS6 business-logic matrix

| Business rule | Expected | Actual | Evidence | Severity | Status |
|---|---|---|---|---|---|
| Gross margin = P/S×100 | 28.57% for C=100,S=140 | 28.57% | probe p1; profitability-math.ts:28-35 | — | PASS |
| Markup = P/C×100, never labelled margin | 40%, separate label | 40%, "Markup %" | probe p1; i18n import-finance.ts:711-712 | — | PASS |
| Profit dimensions in one currency | EGP docs converted to USD before subtracting USD COGS | Item/customer/supplier sum raw EGP: GP 6900 vs true 40 | probe p1; profit-reports.ts:283,360,385,562 | P0 | FAIL |
| No invented profit when cost missing | Row shows unavailable/incomplete | Row GP = revenue, margin 100% | probe p1; profit-reports.ts:80-96 | P1 | FAIL |
| Returns reduce revenue + reverse COGS | per DEC-TA2-PFI-RET | Interim sellable-only reversal | profit-reports.ts:158-164 | — | BLOCKED (DEC) |
| Cash closing = opening + in − out | Holds | Holds (by construction) | probe p2 | — | PASS |
| Internal transfers excluded from in/out | Excluded | Excluded (300 transfer) | probe p2 | — | PASS |
| Opening balances are not inflows | New account opening not an inflow | Opening adjustment 1000 counted as external inflow; opening shows 0 | probe p2; cashboxes-store.ts:228-243; cash-flow-statement.ts:62-67 | P1 | FAIL |
| Partner capital = financing inflow | Classified financing | Generic external_in | cash-flow-statement.ts:62-67 | P2 | FAIL |
| Ownership % sums to 100 | 100 | 99.99 (3 equal partners) | probe p2 | P1 | FAIL |
| Ownership from capital uses comparable currency | FX-normalized or single currency | 10,000 USD counted as 10,000 EGP | probe p2; partners-capital-store.ts:594-606 | P0 | FAIL |
| Allocation sums to distributable | 1,000,000 | 999,900 | probe p2 | P1 | FAIL |
| No duplicate distribution for same FY allocation | Blocked | Bypassed with +0.01 | probe p2; partners-capital-store.ts:707-712 | P1 | FAIL |
| Allocated vs distributed distinct | Separate | Identical values | partners-capital-store.ts:800-805 | P1 | FAIL |
| Capital-reduction withdrawal reduces capital | Capital ↓ | Capital unchanged; entitlement ↓ | probe p2 | P1 | FAIL |
| FY overlap rejected | Reject | Reject | probe p3 | — | PASS |
| FY end<start rejected | Reject | Reject | probe p3 | — | PASS |
| FY close only once | Blocked | Blocked | probe p3 | — | PASS |
| FY close only after year end, in order | Blocked or warned | Future FY2030 and unfinished FY26 closed; later year closed before earlier | probe p3 | P1 | FAIL |
| Closing snapshot as of FY end | Balances at end date | Balances at click time | fiscal-close-store.ts:131-192 | P0 | FAIL |
| Opening = closing for the next FY | Created for following FY | Created only if next FY exists; attached to first FY with later start (may be closed/garbage) | probe p3 | P1 | FAIL |
| Approval gates operations | Gated op waits for approval | Nothing gated anywhere | grep | P0 (false impression of control) | FAIL |
| Approval status integrity | Rejected/approved terminal; no self-approval | rejected→approved, approved→cancelled, requester=approver | probe p6 | P1 | FAIL |
| Import maps columns by header | By header name | By fixed position | probe p4 | P1 | FAIL |
| Import "update" preserves unmapped fields | Preserved | Wiped (descriptionEn, barcode, subCategoryEn, targetMarginPct) | probe p4 | P1 | FAIL |
| Import duplicates by explicit choice | No default | Default "skip" | catalog-import-dialog.tsx:43 | — | BLOCKED (DEC) |
| Export respects filters | Filtered/selected | Filtered/selected | items-directory.tsx:363-367 | — | PASS |
| Export respects cost masking | Omit cost for restricted roles | Always includes costUsd/costEgp/targetMarginPct | catalog-query.ts:629-656 | P1 | FAIL |
| Cost masking on all cost/profit screens | Masked for sales/warehouse/readonly | Unmasked on items list/detail, profit report, profitability dashboard, home KPI | grep (3 callers only) | P0 (settings screen implies control that does not exist) | FAIL |
| Overdue AR alert | Past due date / terms | Any invoice older than today | probe p5 | P2 | FAIL |
| Supplier price history append-only | Immutable rows | Recomputed from editable docs incl. drafts | supplier-price-history.ts:54-171 | P2 | FAIL |
| Supplier price stats single currency | Per currency | Mixed currencies averaged | supplier-price-history.ts:186-197 | P2 | FAIL |
| Container status transitions | Invalid rejected | Create with any status (e.g. closed) | probe p6 | P2 | FAIL |
| Document type restriction | Only allowed types | .exe with empty MIME, SVG, text/html-as-.pdf accepted | probe p6 | P2 | FAIL |