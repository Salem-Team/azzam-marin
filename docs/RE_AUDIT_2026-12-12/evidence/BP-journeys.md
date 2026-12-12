# AZZAM MARINE ERP: Business Journey Audit (store level, B1–B7)

**Audit type:** independent, read-only on code. Frozen snapshot `scratchpad/snap` (v0.7.37 plus the uncommitted working tree).
**Method:** each journey is a tsx script that calls the same store functions the UI calls. Calls were traced from `src/app/(erp)/**/page.tsx` → components → `src/lib/*`.
**Environment:**
- Starts from an empty in-memory `localStorage`, which is the REAL workspace (no demo flag).
- A controllable clock (`setup.ts`) gives document dates and ledger timestamps real days in Africa/Cairo (UTC+2).
- FX rate set by the auditor: 50 EGP/USD, effective 2026-11-01.
- Two currencies (USD and EGP) were used wherever the product allows.

**Scripts and raw outputs:** `scratchpad/audit/journeys/`
- Scripts: `setup.ts`, `lib.ts`, `common.ts`, `b1.ts` … `b7.ts`
- Raw results: `out-B*.json`
- Run with `cd snap && npx tsx ../audit/journeys/bN.ts`. For B6: `COMBINED=1 npx tsx ../audit/journeys/b6.ts`.

**Status rule:** VERIFIED means every step and every knock-on effect matched. Otherwise the journey is PARTIALLY_WORKING (failed steps listed), FAILED, or BLOCKED (with the decision or CR ID).

## Summary

| Journey | Status | Steps passed/total | Key failed steps |
|---|---|---|---|
| B1 Procurement | PARTIALLY_WORKING | 67/71 | A partially received PO with a posted GR and a posted PI can be cancelled. Supplier master totals blend USD and EGP (visible in the CSV column `totalPurchasesUSD`). The store accepts a PI whose currency differs from its PO's (the UI blocks this). A supplier advance does not show on the balance rows. |
| B2 Inventory | PARTIALLY_WORKING | 43/47 | Posting a stocktake overwrites a sale made after the count: 3 sold units reappear (expected 15, got 18). The variance report loses the posted adjustment of an applied session. Inventory reports bucket movements by UTC day, not local day. The legacy movement report shows `balanceAfter` = null after any adjustment. |
| B3 Sales | PARTIALLY_WORKING | 60/62 | A failed cash-sale post leaves an orphan draft settlement voucher. Dashboard "stock shortages" counts 17 seed catalog items in a real workspace. |
| B4 Returns | VERIFIED (refund N/A) | 44/44 | None. There is no customer-refund voucher; credit surplus is tracked instead. The annex (§9.3, §10.3) does not require a cash refund. |
| B5 Treasury | PARTIALLY_WORKING | 28/35 | The invoice-level outstanding (and the sales-hub `customerReceivable`) ignores unallocated receipts, so 300 shows open while AR says 0. Cash movements are dated at posting time, not document date. Cash-flow "inflows" include opening balances. A voided receipt is classed as an `other_payment` outflow. Cash/bank history is truncated at 500 movements, which distorts historic statements and cash flow. No bank reconciliation exists (not in Annex §10.2). |
| B6 Reporting | PARTIALLY_WORKING | 41/42 | Dashboard shortages include seed items. Every money figure reconciled with the hand-computed numbers across the dashboard, sales/profit/purchasing/inventory hubs, legacy profit modules, AR/AP aging, statements and the cash-flow report. The B5 inconsistencies carry through. |
| B7 Approvals | PARTIALLY_WORKING (other gates BLOCKED `DEC-TA2-APW-OPS`) | 17/18 | The PI > 100k EGP gate is UI-only; the store `postPurchaseInvoice` posts an unapproved PI. Only the discount and PI-threshold gates are wired. `selling_price_change`, `stock_adjustment`, `profit_distribution`, `fiscal_year_close` and `partner_withdrawal` rules gate nothing (the decision is open; no rule was invented). |

**Note on the prior audit:** the earlier audit (`BUSINESS_PROCESS_AUDIT.md` / `ACCEPTANCE_REPORT.md`) is not confirmed as "all green". The failures above are reproducible with the scripts.

---

## Environment finding (affects B3, B6)

**The "empty" real workspace is not empty.** When storage is empty the stores fall back to seed data:
- 19 catalog items: `items-store` `CATALOG_ITEMS`. They carry `qtyOnHand` 48 etc. but have no ledger rows.
- 4 warehouses.
- 22 suppliers.
- 2 customers, including `CUS-ALEX` with master `balance` 4500 and no documents.
- 2 cashboxes and 2 banks, all at 0.
- 3 FX rows labelled "Seed demo rate — not live market data".

**Effects:**
- Dashboard "Stock shortages" shows 17 for a user who has no shortages: `dashboard-metrics` → `inventory-low-stock.listLowStockRows` over seed items.
- Cash sales in EGP auto-settle into the seed `MAIN-EGP` cashbox. `resolveSettlementFunding` picks the first active cashbox in that currency and gives the user no choice.
- `CUS-ALEX` 4500 does **not** leak into the AR hubs (checked).

---

## B1 Procurement (supplier → PO → shipment → GR partial + rest → PI → AP → payments → statement → reports)

**Preconditions:**
- FX 50.
- Supplier SUP-B1, warehouse WH-B1.
- Items A (cost 18) and B (cost 35).
- Accounts: cashbox USD 5000, bank USD 3000, bank EGP 200000.

**Entry functions:**
- `purchase-orders-store.createPurchaseOrder` and `setPurchaseOrderStatus` (from `purchase-order-create-dialog` and `purchase-order-details-view`)
- `import-shipments-store.createImportShipment` and `postImportShipmentReceipt`
- `goods-receipts-store.createGoodsReceipt` (from `goods-receipt-form-dialog`, with `clientRequestId`)
- `purchase-invoices-store.createPurchaseInvoice`, `postPurchaseInvoice` and `voidPurchaseInvoice`
- `receipts-payments-store.createReceiptPayment` + `postReceiptPayment`, called the same way as `supplier-payment-dialog`
- Reports and balances: `financial-reports-hub.buildPartyStatement`, `suppliers-hub.buildSupplierStatement`, `finance-balances.buildSupplierBalanceRows`, `purchasing-reports-hub.buildPurchaseReport` / `buildPayables` / `buildPoFulfilment`

**Inputs:**
- PO USD: A 10 × 20, B 5 × 40 = 400. Shipment linked to the PO.
- GR1: A 6. GR2: A 4, B 5.
- PI 400 USD on credit.
- Payments: 150 cash, then 250 bank.
- Second-currency PO in EGP: A 4 × 1000 = 4000 EGP, plus PI. Unallocated payment of 5000 EGP.

### Expected vs actual (all matched unless marked)

**PO**
- draft → submitted → approved; no stock or payable created. ✔
- GR on a draft PO refused (`po-not-receivable`). ✔

**Shipment**
- Direct post refused for a PO-linked shipment (`use-goods-receipt`). ✔
- Stays `in_transit` on the partial GR and becomes `arrived` on the full GR. ✔

**GR1 (partial)**
- Stock A = 6; PO `partially_received`; `receivedQty` = 6. ✔
- Duplicate `clientRequestId` did not double the stock. ✔

**GR2 (rest)**
- A = 10, B = 5; PO `received`. ✔

**PI**
- Draft has no AP effect. ✔
- Post: outstanding 400; no stock change. ✔
- Double post is idempotent: `totalPurchases` stays 400. ✔
- Balance rows `outstandingUsd` = 400. ✔

**Payments**
- 150 cash: PI outstanding 250, cashbox 4850; double post idempotent. ✔
- 250 bank: outstanding 0, bank 2750; supplier payments 400, balance 0. ✔

**EGP leg**
- Balance rows: USD 0, EGP 4000. ✔
- After the unallocated 5000 EGP payment, aging/FIFO outstanding EGP = 0. ✔

**Statements**
- USD: debits 400, credits 400, closing 0. ✔
- USD period from 11-11: opening 250. ✔
- EGP: debits 4000, credits 5000, closing −1000 (advance). ✔
- `suppliers-hub` statement agrees. ✔
- AP aging has no rows. ✔

**Reports**
- Purchase report (USD view): purchases 480 = 400 + 4000/50. ✔
- paidTotal 500. ✔
- EGP view: purchases 24000. ✔
- Payables 0. ✔
- Voided PI counted once. ✔

### Negative scenarios

| Scenario | Result |
|---|---|
| Over-receive (5 > 4) | Refused `over-receipt`, stock unchanged ✔ |
| GR on fully received PO | Refused ✔ |
| PI qty > received | `qty-exceeds-received` ✔ |
| Second PI on fully invoiced PO | Refused ✔ |
| EGP payment on USD PI | `invoice-currency-mismatch` ✔ |
| USD voucher from EGP bank | `currency-mismatch` ✔ |
| Over-pay (300 > 250) | `overpayment`, bank untouched ✔ |
| Pay a settled PI | `overpayment` ✔ |
| Payment > cashbox balance | `insufficient-funds` ✔ |
| Void PI with payments | `has-payments` ✔ |
| Post voided PI | `voided` ✔ |
| Cancel fully received PO | `invalid-transition` ✔ |
| **Cancel partially received PO with a posted GR and a posted PI** | **ALLOWED ✘**. PO becomes `cancelled`. GR stock (4) and PI (posted, outstanding 160) are orphaned against a cancelled PO. |
| **PI currency ≠ PO currency** (USD PI on an EGP PO at EGP prices) | **ACCEPTED at store ✘**. Draft total 4000 USD. UI-mitigated: the dialog disables the currency toggle in matched mode. |

### Failed steps and root causes

1. **Cancel PO with dependants.**
   - `src/lib/purchase-orders-store.ts` `TRANSITIONS` allows `partially_received → cancelled`. `setPurchaseOrderStatus` has no GR or PI dependency check.
   - The UI offers Cancel for `approved` and `partially_received`: `purchase-order-details-view.tsx` actions and `purchase-orders-directory.tsx` `canCancel`.
2. **Supplier master totals blend currencies.**
   - `src/lib/suppliers-store.ts` `applySupplierPurchasePosting` and `applySupplierPaymentPosting` add raw amounts regardless of currency. `totalPurchases` became 4400 for 400 USD + 4000 EGP.
   - This surfaces in `supplier-query.ts` CSV export column `totalPurchasesUSD` and in the `purchasesDesc` sort.
   - The finance views use the derived per-currency figures and are correct.
3. **PI/PO currency not compared.** `src/lib/purchase-invoices-store.ts` `createPurchaseInvoice` copies `values.currency` without checking `po.currency` (store-level defence-in-depth gap).
4. **Supplier advance not represented (minor).**
   - `src/lib/finance-balances.ts` `buildSupplierBalanceRows` has no credit-surplus field, so it shows 0 while the statement shows −1000.
   - Customers do have `creditSurplus*`.

**Status: PARTIALLY_WORKING.**

---

## B2 Inventory (item → 2 warehouses → receive → inquiry → transfer → issue → stocktaking with a sale between count and post → adjustment → reports)

**Preconditions:** item J (cost 10, min 5); warehouses WA and WB; customer for the in-between sale.

**Entry functions:**
- `inventory-stock-store.receiveStock` / `issueStock`, called as in `stock-op-dialog` (modes receive/issue/adjust, with `ui-*` operationIds)
- `transferStockBatch` (as `transfer-form-dialog`)
- `item-on-hand.resolveItemOnHand`
- `stocktaking-store.createStocktakingSession` / `setStocktakingLineCount` / `completeStocktakingCounting` / `submitStocktakingSession` / `approveStocktakingSession` / `applyStocktakingSession` (as `stocktaking-session-view`)
- `sales-invoices-store` create and post
- Reports: `inventory-reports-hub.buildInventoryHubReport` / `buildInventoryItemReport`, `inventory-reports.buildInventoryValueReport` / `buildStockMovementReport`, `stocktaking-reports.buildStocktakingVarianceReport`

**Independent ledger:** the script records each operation's signed quantity and date itself and compares against the store.

### Expected vs actual

**Receive**
- 50 into WA; duplicate op ignored. ✔
- On-hand 50, source `ledger`. ✔

**Transfer**
- 20 WA → WB: WA 30, WB 20; total conserved; duplicate submission ignored. ✔

**Issue**
- 5: WA 25. ✔

**Stocktake on WB**
- Snapshot 20, counted 18, then submit and approve. Approval moves no stock. ✔
- Credit sale of 3 from WB → WB 17. ✔
- Apply: **expected 15** (variance −2 applied to the live 17). **Actual 18 ✘.** The 3 sold units reappear, with no warning or block.
- Re-apply is idempotent; cancelling an applied session is refused. ✔

**Adjustment**
- WA counted 22 (adjust-down 3), then WB +2 (adjust-up). ✔

**Ledger level**
- Live balances equal the independent Σ ops (WA 22, WB 20).
- Σ signed movements equals Σ balances. ✔

**Reports, period 11-04..11-08, per warehouse**
- WA: opening 30, in 0, out 8, closing 22. ✔
- WB: opening 20, in 1, out 3, closing 18. ✔
- Warehouse in/out rows agree. ✔

**Item report (all warehouses)**
- Opening 50, closing 40, issues 8; opening + in − out = closing. ✔

**Month hub**
- Opening + in − out = live total for every item. ✔
- Value report = qty × 10. ✔

**Caveat:** the hub replays the ledger backwards from the current balance, so "opening + in − out = closing" holds by construction. Only the independent opening comparison above is a real test, and it passed.

### Negative scenarios

| Scenario | Result |
|---|---|
| Transfer > available | `insufficient-stock` ✔ |
| Same-warehouse transfer | `same-warehouse` ✔ |
| Over-issue | `insufficient-stock` ✔ |
| Negative qty | `invalid-qty` ✔ |
| Approve twice | `invalid-transition` ✔ |
| Zero-qty opening balance | Refused ✔ |

### Failed steps and root causes

1. **Stocktake overwrites post-count sales.**
   - `src/lib/stocktaking-store.ts` `applyStocktakingSession`: `adjustmentQty = physical − liveQty`, which forces live stock to the count. It should be `physical − systemQty` (the stored `displayVariance`) applied to live.
   - The UI (variance report) explicitly shows `expectedCurrentQty` 17 vs physical 18 and still applies +1.
   - Severity: high (stock overstated after sales during a count window).
2. **Variance report not historical.**
   - `src/lib/stocktaking-integration.ts` `buildLineReconciliationBreakdown` recomputes `finalAdjustmentQty = physical − CURRENT live`. After later movements it returns `null` for an applied session.
   - It should read the line's stored `applyAdjustmentQty`.
3. **UTC day bucketing.**
   - `src/lib/inventory-reports-hub.ts` `buildLedger` uses `date: m.createdAt.slice(0,10)` (UTC).
   - A receipt at 01:00 local on 11-10 lands on 11-09. This affects every Cairo movement between 00:00 and 02:00.
   - `dashboard-metrics` documents the same pitfall and avoids it.
4. **Legacy movement report (minor).**
   - `src/lib/inventory-reports.ts` `computeBalanceAfterByMovementIdStrict` sets adjustments to `null` and stops updating the running balance.
   - Every later row's `balanceAfter` is stale or null. It is used by `inventory-operations` → `stock-adjustments-overview` and `inventory-status-card`.

**Status: PARTIALLY_WORKING.**

---

## B3 Sales (customer → quotation → convert → post → stock → partial receipt → statement → reports + dashboard)

**Entry functions:**
- `quotations-store.createQuotation` / `markQuotationSent` / `markQuotationAccepted` / `convertAcceptedQuotationToInvoice` (as `quotations-directory`)
- `sales-invoices-store.postSalesInvoice` / `cancelSalesInvoice` (from `sales-invoice-actions`)
- Receipts: `receipts-payments-store` (same shape as `receipts-payments-directory`)
- Statements and AR: `customer-ar`, `finance-balances`, `financial-reports-hub`, `customers-hub`
- Reports: `sales-reports-hub.buildSalesReport` / `customerReceivable`, `dashboard-metrics.buildDashboardKpis`

**Inputs:**
- Quote USD: K1 4 × 25 with 10 discount, K2 2 × 100 → net 290 (gross 300).
- SI2 in EGP: K1 2 × 1500.
- SI3: cash sale USD 100.
- SI4: oversell draft.
- SI5 / SI6: EGP cash sales.

### Expected vs actual

**Quotation and conversion**
- Converting a draft quote is refused. ✔
- Converting twice returns the same invoice. ✔
- Converted invoice: draft, USD, dated on the conversion day. ✔

**Posting**
- Post: K1 30 → 26, K2 10 → 8; double post idempotent; outstanding 290. ✔

**Receipts**
- 100 partial: outstanding 190, cashbox +100. ✔
- EGP SI2 fully received to the EGP bank. ✔

**Cash sale**
- Settlement voucher created; cashbox 200; K2 7. ✔
- Cancel: K2 back to 8, voucher voided, cashbox 100. ✔

**EGP cash sale (SI5)**
- Settles into an EGP cashbox (seed `MAIN-EGP`, picked automatically). ✔
- Cancelling restores stock. ✔

**AR and statements**
- AR summary 190 USD / 0 EGP; balance rows agree. ✔
- Statement USD: 290 / 100 / 190. ✔
- Period opening 290. ✔
- EGP statement 0. ✔
- Hub statement 190. ✔
- AR aging: one USD row of 190. ✔

**Sales report (customer, USD view)**
- invoiceNet 350 = 290 + 3000/50. ✔
- Gross 360; discounts 10; units 8. ✔
- COGS 140 (catalog cost); GP 210. ✔
- Cancelled 3; drafts 1. ✔
- EGP view: netSales 17500. ✔
- `customerReceivable` 190; collected 160. ✔

**Dashboard**
- Total sales 17500 EGP; gross profit 10500. ✔
- Liquidity 8000. ✔
- Inventory value: qty × cost × 50. ✔
- **Shortages = 17 ✘** (seed items).

### Negative scenarios

| Scenario | Result |
|---|---|
| Oversell 100 > 7 | `insufficient-stock`, draft kept, stock unchanged ✔ |
| EGP receipt on USD invoice | Refused ✔ |
| Receipt > outstanding | `overpayment` ✔ |
| Receipt on settled invoice | Refused ✔ |
| Cancel with receipts | `cancel-has-receipts` ✔ |
| Post cancelled invoice | Refused ✔ |
| EGP cash sale with only USD cashboxes active | Refused `currency-mismatch`; no stock or cash change ✔ |

### Failed steps and root causes

1. **Orphan draft voucher.**
   - `src/lib/sales-invoices-store.ts` `settlePostedInvoice` creates the draft receipt, then `postReceiptPayment` throws.
   - The rollback restores stock and the invoice but leaves the draft voucher (one orphan per failed attempt).
   - The same pattern exists in `purchase-invoices-store.settlePostedPurchaseInvoice`, which voids only posted leftovers.
2. **Dashboard shortages count seed items.** Seed catalog in the real workspace (see the environment finding).

**Status: PARTIALLY_WORKING.**

---

## B4 Returns (invoice → eligibility → partial → remainder → restock → credit → statement → reports; cancel-after-return)

**Entry functions:**
- `sales-returns-store.createSalesReturn` / `postSalesReturn` / `eligibleReturnQty` / `rejectSalesReturn` / `cancelSalesReturn` / `salesReturnFinancialCredit` (from `return-form-dialog` and `sales-returns-directory`)
- `sales-invoices-store.cancelSalesInvoice`
- AR, statements and reports as in B3, plus `profit-reports-hub`

**Inputs:**
- Invoice USD: K 10 × 30 with 30 discount (net 270, unit net 27); L 4 × 50 = 200. Total 470.
- Receipt 100.
- Return 1: K 4 sellable.
- Return 2: K 6 sellable + L 4 damaged.
- EGP invoice with a return of 1 × 1500.

### Expected vs actual (all ✔)

**Eligibility and partial return**
- Eligibility starts at 10.
- Draft return has no stock effect; credit preview 108.
- Post (twice): K 10 → 14 once; eligibility 6; outstanding 262.

**Remainder**
- K back to 20; L stays at 6 (damaged, not restocked).
- Exactly one restock movement.
- Credit 362; eligibility 0/0; invoice outstanding 0.

**Customer credit and statements**
- AR 0; credit surplus 100 USD.
- Statement: debits 470, credits 570, closing −100.
- Hub statement agrees; no aging row; `customerReceivable` 0.

**Reports**
- Sales: invoiceNet 470, returns 470, net 0, units returned 14, 2 return documents.
- COGS 80: damaged returns keep their cost.
- Dashboard: sales 0, GP −4000 EGP. Profit hub: net 0, GP −80.

**EGP leg**
- Return credit 1500 EGP; EGP statement 1500; USD statement still −100 (no cross-currency netting).

### Negative scenarios (all ✔)

| Scenario | Result |
|---|---|
| Return on draft invoice | `invoice-not-posted` |
| Item not on invoice | Refused |
| Over-return 7 > 6 | `exceeds-eligible` |
| Two concurrent drafts for the same remainder | Second refused at post |
| Reject or cancel a posted return | `not-draft` / `posted-locked` |
| Cancel invoice after return | `cancel-has-returns`, stock unchanged |

**Refund:** there is no customer-refund voucher type. `receipts-payments` UI maps receipt → customer and payment → supplier. The `finance-balances` note marks a cash refund of surplus as outside Annex §10.3, and Annex §9.3 requires only "record the financial effect of the return". Recorded as not applicable, not as a defect.

**Status: VERIFIED** for the annex scope, with refund not applicable.

---

## B5 Treasury (opening → receipt/payment → movements → account statement → reconciliation)

**Entry functions:**
- `cashboxes-store.createCashbox` / `bank-accounts-store.createBankAccount` with `openingBalance` (as `treasury-accounts-workspace`)
- `transferBetweenBankAccounts`
- `receipts-payments-store` post and `voidReceiptPayment` (from `voucher-details`)
- Statements and ledgers: `finance-hub.buildAccountStatement` / `buildTreasurySnapshot` (as `treasury-account-details`), `cash-flow-statement.buildCashFlowStatement`, `financial-reports-hub.buildCashFlowReport` / `listTreasuryLedger`

**Inputs:**
- Openings: cashbox USD 1000, cashbox EGP 20000, bank USD1 5000, bank USD2 0, bank EGP 100000.
- Customer invoice 500 USD.
- Receipts: 300 unlinked (cash) and 200 linked (bank), later voided.
- Supplier payment 5000 EGP.
- Bank transfer 1000 USD.
- Backdated receipt of 50 (document date 11-02, posted 11-07).
- 505 receipts of 1 USD to test the history cap.

### Expected vs actual

**Openings, vouchers and transfers**
- Openings correct. ✔
- Receipts: cashbox 1300, bank 5200. ✔
- AR summary 0; aging shows no row (FIFO). ✔
- **Invoice-level outstanding = 300 ✘** (expected 0, consistent with AR).
- **`customerReceivable` = 300 ✘.**
- Supplier payment: EGP cashbox 15000. ✔
- Transfer: 4200 / 1000. ✔
- Void (twice): bank 4000. ✔
- Re-posting a voided voucher is refused. ✔

**Statements and ledgers**
- Bank USD1 from 11-04: opening 5200, transfers out 1000, closing 4000, identity holds. ✔
- Ledger newest `balanceAfter` = live; 4 rows. ✔
- Cash-flow closing = live balances; formula OK. ✔
- **Backdated receipt:** cashbox statement 11-01..11-03 closing is 1300, not 1350 ✘. The customer statement for the same period does include the 50.
- **Cash-flow "inflows"** = 6550: the 6000 of opening balances is counted as inflow ✘ (expected 550). The hub separates it as an `opening_adjustment` class.
- **Void of a receipt** appears as a 200 `other_payment` outflow in the financial-reports hub ✘. `finance-hub` nets it on the inflow side, so the two modules disagree.

**History cap**
- Balance 515 ✔, but only 500 movements are kept ✘.
- Statement for 11-08 shows closing 15 instead of 10 ✘.
- Cash flow on 11-09 shows inflows 500 instead of 505 ✘.

**Reconciliation:** no bank-reconciliation feature (no statement matching). Annex §10.2 lists accounts, movements, balances, transfers and statements only, so not applicable.

### Negative scenarios (all ✔)

| Scenario | Result |
|---|---|
| Payment > cashbox balance | `insufficient-funds` |
| USD voucher on EGP cashbox | `currency-mismatch` |
| Cross-currency bank transfer | `currency-mismatch` |
| Transfer > balance | `insufficient-funds` |
| Transfer to same account | `same-account` |
| Void twice | Idempotent |

### Root causes

1. **Two "outstanding" definitions.**
   - `receipts-payments-store.ts` `salesInvoiceReceiptOutstanding` and `sales-reports-hub.ts` `customerReceivable` count only invoice-linked receipts.
   - `customer-ar.ts` (summary and aging) applies unallocated receipts FIFO.
   - Effect: an invoice shows 300 open, and the user can post another linked receipt of 300, so the customer is collected twice. Credit surplus then appears only in the hubs.
2. **Treasury dated by posting time.** `cashboxes-store.ts` `__applyCashboxMovement` and `bank-accounts-store.ts` `__applyBankMovement` stamp `at: nowIso()`, not the voucher `documentDate`. Treasury reports and party statements therefore disagree for backdated vouchers.
3. **Opening balances as inflows.** `cash-flow-statement.ts` `classify()` treats `referenceType "adjustment"` with amount > 0 (opening balance) as `external_in`.
4. **Void classed as payment.** `financial-reports-hub.ts` `classifyMovement` maps a negative `receipt-payment` movement to `other_payment`. `finance-hub.ts` `classifyMovement` nets it as collection.
5. **History truncation.** `cashboxes-store.ts` / `bank-accounts-store.ts` keep `movements: [movement, ...].slice(0, 500)`. Every opening derived as "balance − Σ movements" (`finance-hub.balanceBefore`, `cash-flow-statement.openingBalance`) is then wrong for earlier periods.

**Status: PARTIALLY_WORKING.**

---

## B6 Reporting (all of B1–B5 in one workspace, against hand-computed numbers)

**Expected (independent):**

| Measure | Expected |
|---|---|
| Invoice net | 1335 USD + 6000 EGP |
| Returns | 470 USD + 1500 EGP |
| Net sales | 955 (USD view) / 47750 (EGP view) |
| COGS (catalog cost) | 362 USD |
| Gross profit | 593 USD |
| Purchases | 400 USD + 4000 EGP |
| Supplier payments | 400 USD + 10000 EGP |
| AR | 265 USD / 1500 EGP |
| AP | 0 |
| Cash USD / bank USD | 6915 / 7750 |
| Cash EGP / bank EGP | 15000 / 298000 |
| Inventory | 2805 USD at catalog cost |

**Matched ✔:**
- Sales hub: invoiceNet, returns, netSales, COGS, GP; EGP view.
- Profit hub equals the sales hub.
- Legacy `profit-reports` (revenue 955, cost 362, profit 593) and legacy `profitability-dashboard` agree.
- Dashboard: total sales 47750, GP 29650, liquidity 1,046,250, inventory value 140,250, shipments 0.
- Purchasing hub: purchases 480 (USD view), paid 600, payables 0.
- AR aging: 265 USD / 1500 EGP; financial hub aging report; `finance-balances` KPIs (AR, AP, cash, bank).
- Party-balance index: customers USD −190 (265 − 100 − 355 credits); suppliers EGP −6000.
- `customers-hub`: outstanding 265/1500, credit surplus 455, net sales 955. Seed `CUS-ALEX` 4500 does not leak.
- `suppliers-hub`: outstanding 0/0, purchases 480, payments 600.
- Inventory hub: currentQty = Σ balances; identity holds for every item; value 2805.
- Cash-flow closing 14665 USD; financial overview EGP cash and bank.

**Failed ✘:**
- Dashboard shortages = 17 (seed items).

**Carried-through inconsistencies:** the B5 issues (invoice-level and sales-hub receivable vs AR; void classification; cash-flow inflows include openings).

**Additional (info):**
- Legacy `purchasing-import-reports.purchasingInvoiceSummary` reports `outstandingEgp` 4000 (linked-only) while AP aging shows 0. The module is not used by the UI.
- `profit-reports` is still used by `partner-dialogs`; it agrees.

**Status: PARTIALLY_WORKING** (money figures reconcile; the carried defects and the seed KPI fail).

---

## B7 Approvals (Annex 02 TA2-APW)

**Entry functions:**
- `approvals-store.createAnnexExampleRules` / `approveRequest` / `rejectRequest` / `cancelApprovalRequest`
- `sales-invoices-store.salesInvoiceApprovalGate` / `requestSalesInvoiceDiscountApproval` / `postSalesInvoice` / `updateSalesInvoice`
- `purchase-invoices-hub.purchaseInvoiceApproval` / `purchaseInvoiceCanPost`
- `purchase-invoices-store.postPurchaseInvoice`

### Results

**No rules (empty workspace)**
- No rules exist; a 50% discount posts. Correct: no rule was invented. ✔

**After the explicit "annex example rules" action (DISC-10, PI-100K, PRICE-CHG)**
- 20% discount gate = `required`; post refused (`approval-required`); stock unchanged. ✔
- Request without a reason refused. ✔
- Pending: post refused; duplicate request refused. ✔
- Rejected: post refused. ✔
- Approve after reject → `invalid-transition`. ✔
- New request approved; approve twice and cancel-approved are refused. ✔
- Raising the discount after approval requires a new approval. ✔
- Original discount posts; approver is stamped. ✔

**PI threshold**
- PI of 3000 USD (150k EGP): hub state `required`, UI `canPost` false. ✔
- **Store `postPurchaseInvoice` posts it ✘.**

**Other operation types**
- `selling_price_change`, `stock_adjustment`, `profit_distribution`, `fiscal_year_close`, `partner_withdrawal`: no store calls `rulesRequiringApproval`, so active rules gate nothing.
- **BLOCKED on `DEC-TA2-APW-OPS`** (open: "approval operation catalog"). Not treated as defects; no rules invented. **CR-AUTH-01**: all gates are browser-local, not server authorization.

**Root cause:** `src/lib/purchase-invoices-store.ts` `postPurchaseInvoice` has no approval check. The gate exists only in `purchase-invoices-hub.purchaseInvoiceCanPost`, consulted by the UI (`purchase-invoice-details-view`, `purchase-invoices-directory.post`, `purchasing-report-actions`). The sales discount gate, by contrast, is enforced inside the store.

**Status: PARTIALLY_WORKING** (wired gates); other operation gates BLOCKED (`DEC-TA2-APW-OPS`, CR-AUTH-01).

---

## Consolidated root-cause list (file:function)

| # | Sev | Journey | Root cause |
|---|---|---|---|
| 1 | High | B2 | `stocktaking-store.ts` `applyStocktakingSession` applies `physical − liveQty` (overwrites movements after the count, e.g. a sale) instead of variance `physical − systemQty`; no warning or block when post-snapshot movements exist. |
| 2 | High | B1 | `purchase-orders-store.ts` `TRANSITIONS` / `setPurchaseOrderStatus`: `partially_received → cancelled` allowed with posted GR/PI; UI offers it (`purchase-order-details-view.tsx`, `purchase-orders-directory.tsx canCancel`). |
| 3 | High | B5/B6 | `receipts-payments-store.ts` `salesInvoiceReceiptOutstanding` and `sales-reports-hub.ts` `customerReceivable` ignore unallocated receipts, while `customer-ar.ts` uses FIFO. Invoice shows open while AR = 0, so double collection is possible. |
| 4 | Medium | B7 | `purchase-invoices-store.ts` `postPurchaseInvoice` does not enforce the PI-threshold approval (UI-only gate). |
| 5 | Medium | B5 | `cashboxes-store.ts` `__applyCashboxMovement` / `bank-accounts-store.ts` `__applyBankMovement` truncate history at 500 movements, which corrupts derived openings in `finance-hub.balanceBefore` and `cash-flow-statement.openingBalance`. |
| 6 | Medium | B5 | Same functions stamp `at: nowIso()` (posting time) instead of voucher `documentDate`; treasury vs party statements disagree for backdated vouchers. |
| 7 | Medium | B2 | `inventory-reports-hub.ts` `buildLedger` dates movements by UTC day (`createdAt.slice(0,10)`), not local. |
| 8 | Medium | B3/B6 | Real workspace seeds catalog, suppliers, customers (`CUS-ALEX` balance 4500), cashboxes, banks and "demo" FX when storage is empty (`items-store` `CATALOG_ITEMS`, `suppliers-store` / `customers-store` `INITIAL_*`, `exchange-rates-store` `SEED`). The dashboard shortages KPI counts 17 seed items (`dashboard-metrics` → `inventory-low-stock.listLowStockRows`). |
| 9 | Low-Med | B1 | `suppliers-store.ts` `applySupplierPurchasePosting` / `applySupplierPaymentPosting` blend currencies; exported as `totalPurchasesUSD` in `supplier-query.ts` CSV and used in the `purchasesDesc` sort. |
| 10 | Low | B1 | `purchase-invoices-store.ts` `createPurchaseInvoice` does not compare PI currency with PO currency (UI-mitigated). |
| 11 | Low | B3 | `sales-invoices-store.ts` `settlePostedInvoice` (and `purchase-invoices-store.settlePostedPurchaseInvoice`) leave an orphan draft voucher when the settlement post fails. |
| 12 | Low | B5 | `cash-flow-statement.ts` `classify()` counts opening-balance adjustments as `external_in` (inflows overstated). |
| 13 | Low | B5 | `financial-reports-hub.ts` `classifyMovement` classes a voided receipt as an `other_payment` outflow (inconsistent with `finance-hub.classifyMovement`). |
| 14 | Low | B2 | `stocktaking-integration.ts` `buildLineReconciliationBreakdown` recomputes the posted adjustment against current live stock, so the variance report shows null for applied sessions. |
| 15 | Low | B2 | `inventory-reports.ts` `computeBalanceAfterByMovementIdStrict` leaves `balanceAfter` null and stale after adjustments (used by `stock-adjustments-overview`). |
| 16 | Low | B1 | `finance-balances.ts` `buildSupplierBalanceRows` has no supplier advance or credit-surplus field. |

**Open decisions kept pending:** `DEC-TA2-APW-OPS` (approval operation catalog), CR-AUTH-01 (browser-local authorization), `DEC-TA2-COST-01` (catalog-cost COGS basis, used consistently by every report checked).
