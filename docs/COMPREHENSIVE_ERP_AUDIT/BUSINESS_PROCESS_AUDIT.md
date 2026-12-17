# Business Process & End-to-End Audit

> **Audit date:** 2026-12-11 · **Baseline:** `a25ed08` (production build served with `next start` on 127.0.0.1:3499; the in-app browser with isolated, initially empty storage).

## Evidence levels (stated per journey; never mixed up)

| Code | Meaning |
|---|---|
| **B** | Executed by the master auditor in the browser on the production build; data changes read back from `localStorage` after every step |
| **S** | Simulated with tsx probe scripts against the real store modules (Map-backed `localStorage` stub). This is the same code the UI calls, but the UI wiring itself was not clicked |
| **C** | Code inspection only |

Fixtures and the demo seed were **not** used as evidence that a process works. Where a journey touched seeded data, that is stated.

**Important precondition for every browser journey:** a fresh, empty browser does not start empty. On first load it already contains 36 posted demo credit invoices, 11 demo shipments, 10 stock balances with no movements, and seeded cashbox/bank opening balances (USD 50,000 + EGP 500,000 cash; USD 50,000 + EGP 500,000 bank) (AM-01). Test data was therefore created next to the demo data, and the results below isolate the deltas.

## Journey results

| # | Journey | Evidence | Result | Defects |
|---|---|---|---|---|
| 1 | Create supplier → PO → receiving → purchase invoice → supplier payment | S | **PASS with defects**: PO statuses, partial GR, over-receipt block, PI qty ≤ received, linked payment, insufficient-funds and currency checks all work. Unlinked payment is uncapped; posting rollback leaves the PI "applied"; PI currency/price unchecked vs PO | AM-15, AM-35, AM-42 |
| 2 | Create item → receive stock → verify warehouse balance | S | **PASS** for movement + balance. Movement report running balance wrong for any item with seeded or adjusted stock | AM-08 |
| 3 | Create customer → quotation → sales invoice → receipt | S (B for the invoice step) | **PASS with defects**: totals, conversion (no double conversion), credit invoice → AR, linked receipt → cashbox + AR. Quotation numbers repeat after a delete; duplicate-line quotations cannot be converted; "PDF" is a printable `.html` download; WhatsApp/email honestly unavailable (CR-MSG-01) | AM-38, AM-39 |
| 4 | Sales invoice → sales return → verify stock and financial effects | **B** + S | **PASS for the forward path; FAIL on reversal.** Browser: return qty 7 > eligible 5 blocked; return 2 → stock 75 → 77 with a receipt movement; AR credit USD 20 recorded. On a cash invoice there is no cash refund (credit only). Probe: cancelling the invoice after the return re-adds all 5 (over-restock) | AM-02, ambiguity (refund) |
| 5 | Create shipment → add costs → allocate landed cost → verify item costs | S | **FAIL**: value/qty/weight maths correct; charges have no currency (EGP treated as USD); manual per charge computed by value; final cost written to `lastLandedCostUsd` while valuation keeps `costUsd`; approving a cost on a **demo** shipment changed a real item's landed cost | AM-14, AM-33, AM-01 |
| 6 | Warehouse transfer → verify both warehouses | S | **PASS** (source −, destination +; insufficient stock blocked). A failing multi-line batch writes intermediate state before rollback | AM-52 |
| 7 | Stocktaking → adjustment → final balance | S | **FAIL**: posts counted − live, not the approved variance (a sale after the count is undone); unbaselined lines silently skipped while the session says "applied"; adjustment movements unsigned | AM-32, AM-08 |
| 8 | Multi-currency transaction → verify reports | S | **FAIL**: 100 USD + 4,850 EGP reported as 4,950 USD revenue (99.5% margin); customer list shows 100 USD + 10,000 EGP as $10,100; missing FX counts USD as EGP | AM-04, AM-19 |
| 9 | Supplier statement → reconcile to transactions | S | **FAIL** when an unlinked payment exceeds the payable (statement −900, balance 0, invoice still 100 open); reconciles otherwise | AM-15 |
| 10 | Customer statement → reconcile to transactions | **B** + S | **FAIL**: browser: balances are entirely demo AR (USD 46,777); AR aging lists only invoices inside the page's date range while the balance column is all-time. Probe: aging 100 vs balance 50; cancelled credit invoice drops its receipts from the statement while the cash stays in the cashbox | AM-16, AM-03, AM-01 |
| 11 | Cashbox movements → verify available balance | **B** + S | **PASS**: browser cash sale USD 50 → cashbox 50,000 → 50,050; dashboard liquidity +EGP 2,425 (= 50 × 48.5). History trimmed to 500 movements; movements dated at posting time, not document date | AM-41 |
| 12 | Fiscal-year workflows | S | **FAIL / BLOCKED**: overlap rejection works. Close snapshots live balances at click time; future and out-of-order years can be closed without confirmation; openings link to the wrong FY. Hard-close policy is **DEC-TA2-FY-CLOSE (OPEN)**; statutory close is **DEC-TA2-GL-01 / CR-GL-01** | AM-07, AM-27 |

## Browser journey detail

### J-S1 — Cash sale (evidence B)

| Step | User action | Expected | Actual | Data change |
|---|---|---|---|---|
| 1 | Sales invoices → Create invoice; customer Alexandria Marine Services; Main warehouse; Cash; USD; line ITM-0001 qty 200 @ 10 | Draft saved | Draft SI-2026-0001, USD 2,000 | +1 draft invoice |
| 2 | Post (qty 200, on hand 80) | Blocked | "Insufficient stock to post." — **PASS**; message shown 3× (banner + 2 toasts) (AM-55) | none |
| 3 | Edit draft → qty 5 → Save | Saved | **FAIL**: "This data was updated in another tab" (single tab). Repeats after closing and reopening the dialog (AM-10) | none |
| 4 | Full page reload → Edit draft → qty 5 → Save | Saved | Saved: USD 50 | invoice updated |
| 5 | Post | Stock −5, cash +50 | Stock 80 → 75 (movement `issue 5`, operationId `sales-invoice:si-0038:issue:item-001`); cashbox `cb-main` USD 50,000 → 50,050 — **PASS** | +1 movement, +1 cash movement |
| Observations | — | — | No cashbox selector for a cash sale (main USD cashbox chosen automatically); no running invoice total in the create form; the ledger for item-001 now holds only −5 while its balance is 75 (AM-08) | — |

### J-S2 — Sales return (evidence B)

| Step | User action | Expected | Actual |
|---|---|---|---|
| 1 | Sales returns → Create return → invoice SI-2026-0001 → return qty 7 (eligible 5) → Save | Blocked | "Quantity exceeds eligible return qty." — **PASS** |
| 2 | Return qty 2, condition Sellable → Save → Post | Stock +2, customer credit | Stock 75 → 77 (receipt movement, ref sales-return); AR credit USD 20; cashbox unchanged — **PASS** (no cash refund path; customer-balances page states "cash refund not in scope") |

### Dashboard reaction (evidence B)

| KPI | Before journeys | After J-S1 + J-S2 | Delta check |
|---|---|---|---|
| Available liquidity | EGP 5,850,000 | EGP 5,852,425 | +USD 50 × 48.5 = +2,425 ✔ |
| Inventory value | EGP 263,729 | EGP 261,983 | −3 units × ~EGP 582 ✔ (but the base excludes USD-only items, AM-05) |
| "Net Profit" | EGP 172,781 | EGP 172,490 | −EGP 291 = 3 units sold USD 2 below catalog cost ✔ (metric is gross, mislabelled, AM-17) |

The KPIs react consistently to real transactions. The problem is the **base**: it is built on demo documents and partial valuation.

## Edge cases exercised

| Case | Evidence | Result |
|---|---|---|
| Empty states | B | Sales returns: "No sales returns in this period." — OK. Dashboard is never empty, because of the demo seed (AM-01) |
| Invalid / boundary quantities | S, B | 0, negative and tiny quantities rejected; over-sell, over-return, over-receipt blocked |
| Missing required fields | S | Store-level validation present for core documents; user email format not validated (AM-56) |
| Duplicate submissions | S | Submit lock + operationId idempotency work in a single tab; the same operationId with different content returns the old movement silently (AM-59) |
| Cancelled transactions | S | Cancel after return / after receipts is defective (AM-02, AM-03) |
| Partial operations | S | Partial GR and partial receipts work; partial multi-store postings are not atomic (AM-52) |
| Decimal calculations | S | Unrounded floats (AM-59) |
| Currency changes | S | Mixed-currency aggregation (AM-04) |
| Date filters | B | Sales-invoice list ignores the displayed range (AM-46); AR aging uses the range when it should be as-of (AM-16) |
| Reload / persistence | B | Data persists across reload; reload is *required* to save a second edit (AM-10) |
| Navigation away and back | B | State retained; no console errors |
| Two tabs | S | Lost update and oversell (AM-11) |

## Business-process verdict

The **forward** document flows (PO → GR → PI → payment; quotation → invoice → receipt; invoice → return) are implemented and mostly correct for single-tab, single-currency use. **Reversals** (cancellations), **multi-currency aggregation**, **stocktaking posting**, **landed-cost propagation** and **statement/aging reconciliation** are defective, and the demo seed contaminates every downstream figure. Business-process status: **not acceptable** for contractual sign-off. It is demonstrable only with explicit disclosure of the demo data and the defects above.
