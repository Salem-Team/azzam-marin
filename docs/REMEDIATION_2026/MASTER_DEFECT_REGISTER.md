# Master defect register — remediation 2026

Source of truth for known defects: `docs/ASSESSMENT_2026-12-12/README.md` §E (ranked list) and the workstream findings. That assessment is unchanged.

**Status values**
- `FIXED-UNIT`: fixed, with a regression test that fails on the old code and passes now. Browser check still pending.
- `FIXED-VERIFIED`: as above, plus checked in the browser in EN and AR.
- `OPEN`: not yet worked on.
- `BLOCKED`: needs a client decision (named).
- `PARTIAL`: some of the defect is fixed; the rest is listed.

Frontend-only scope: none of these fixes is a server-side guarantee.

## Phase A: financial integrity

| Rank | Sev | ID | Defect | Status | Root cause | Fix | Regression test |
|---|---|---|---|---|---|---|---|
| 1 | P1 | B5 / BP-02 / D2 | Invoice outstanding ignores unlinked (FIFO) receipts/payments, so the same debt can be collected or paid twice | **PARTIAL** (see note 1) | Linked-receipt/payment caps and the open-invoice pickers used the invoice's linked-only figure. AR/AP aging and statements already allocated unlinked money FIFO | New `salesInvoiceEffectiveOutstanding` / `purchaseInvoiceEffectiveOutstanding` in `receipts-payments-store.ts` apply the **existing** aging FIFO rule (AR: credit invoices, oldest invoice date; AP: earliest due date). Used at voucher create **and** post, and by the allocation pickers, the supplier payment dialog and `customerReceivable`. A document's own settlement voucher is still capped by the linked figure, so cash sales and purchases keep working | `src/lib/invoice-effective-outstanding.test.ts` (6 tests; 4 fail on the old code) |
| 2 | P1 | D1 | Posted direct PI can be voided after its goods were received | **FIXED-VERIFIED** | `voidPurchaseInvoice` had no goods-receipt check | `purchaseInvoiceActiveGoodsReceiptIds()`. Void is refused with `goods-received` before any side effect while a non-reversed receipt exists on the invoice's commitment PO. New bilingual message `pi.err.goods-received`: reverse the receipts first | `src/lib/pi-void-after-receipt.test.ts` (3 tests; 1 fails on the old code) |
| 3 | P1 | NEW-BLA-01 | FX-linked repricing sets the price of EGP-only items to 0 | FIXED-UNIT | `evaluateLine` (fx_linked) converted `sellUsd = 0` | Skip reason `no_usd_sell` (EN/AR label). The item keeps its own price | `src/lib/fx-reprice-egp-only.test.ts` |
| 3 | P1 | NEW-BLA-02 | Catalog FX sync wipes `sellEgp` for items with `sellUsd = 0` | FIXED-UNIT | `syncCatalogSellEgpFromApprovedFx` had no `sellUsd > 0` guard | Guard added. An invalid FX rate is still a no-op (tested) | same file (4 tests; 3 fail on the old code) |
| 8 | P1 | AM-15 | Unlinked supplier overpayment, then a second linked payment, both accepted | **PARTIAL** | Same as D2 | The **double payment** is now refused, because the linked payment is capped at the FIFO remainder. Whether an unlinked payment above the outstanding amount is forbidden or kept as an advance is still **BLOCKED (CD-03)** and was not decided here | `invoice-effective-outstanding.test.ts` |
| 19 | P2 | AM-34 / D9 | A refused cash or bank sale leaves an orphan draft receipt | FIXED-UNIT | Settlement funding fell back to an account in another currency, which always failed at post, and the draft was never removed | Same-currency accounts only. The existing `settlement-funding-missing` message now names the currency (EN/AR). A settlement draft that fails to post is discarded in both the sales and purchase paths (`__discardUnpostedSettlementDraft`, drafts only) | `src/lib/treasury-guards-remediation.test.ts` |
| 22 | P2 | NEW-BLB-02 | A funded cash box or bank account can be deactivated, and its balance then disappears from liquidity | **FIXED-VERIFIED** | `updateCashbox` / `updateBankAccount` had no balance check | Refused with `has-balance` while the balance is not 0. EN/AR message: transfer the balance out first. Accounts that were already inactive with a balance (legacy data) are not changed | same file (2 tests) |
| 10 | P1 | AM-16 | Aging total ≠ balance (cash invoice with a voided settlement) | **PARTIAL** (total FIXED-UNIT; buckets BLOCKED CD-04) | AR aging took credit invoices only, but the balance counts every posted invoice | Aging, the B5 effective outstanding and the receipt allocation list now include any posted invoice with money still due. A settled cash sale nets to 0 and drops out. Bucket by due date still needs credit terms (CD-04) | `ar-aging-balance.test.ts` (1 of 2 fails on the old code: 100 vs 150). The existing `customer-ar.test.ts` row-count assertion was replaced by "aging total = balance" (see progress log) |
| 12 | P1 | AM-17 / AM-19 / NEW-BLB-04 | Trend "profit" = sales − purchases; trend ignores returns; USD added as EGP with no FX; GP/sales/liquidity shown as silent partials with no FX; "Net Profit" label on gross profit | FIXED-UNIT | The trend had its own formula and an `?? amount` fallback. The KPIs returned partial values unless the total was 0 | The trend uses the exact KPI functions (`salesNetEgpForRange`, `grossProfitEgpForRange`). Any unconvertible amount gives null ("—"), the same rule as Inventory Value. The labels are now "Gross Profit / مجمل الربح" and "Gross profit" on the chart | `dashboard-profit-consistency.test.ts` (2 of 2 fail on the old code: 24,250 vs 19,400; 1,940 vs null) |
| 13 | P1 | AM-33 | Past profit changes after a later landed-cost allocation | BLOCKED (CD-02 cost basis) | | | |
| 16 | P2 | D5 | Profit uses landed cost, valuation uses catalog cost | BLOCKED (CD-02) | | | |
| 17 | P2 | D14 / AM-07 | Back-dated close takes cash, AR and AP at click time | OPEN (Annex 02; FY-CLOSE decision open) | | | |
| 18 | P2 | AM-41 / D3 / D4 | Treasury movements dated at posting time; capped at 500 | OPEN | | | |
| — | P2 | NEW-B03 / NEW-B04 | Returns use the return-date FX rate; COGS ignores EGP catalog cost | OPEN | | | |

**Note 1, D2 remainder.** The purchase-invoice record still stores `outstandingAmount` as the linked-only figure. The PI details page already shows the FIFO breakdown (`buildPurchaseInvoiceApBreakdown`). Moving every list column to the effective figure is still open.

## Proposed client decisions raised by this work

| ID | Question | Raised by |
|---|---|---|
| REM-CD-01 | Must a supplier invoice number be unique per supplier (block, warn, or allow)? | AM-42 |
| REM-CD-02 | May a matched PI price differ from the PO price (variance tolerance)? | AM-42 |
| REM-CD-03 | Which FX rate converts an EGP PO price into a USD shipment line (PO date, ship date, latest)? | AM-14c |
| REM-CD-04 | A stocktake line counted where the warehouse had no stock record: post the count as found stock (baseline 0), or keep the session open until resolved? | AM-32 residual |

## Found during remediation

| ID | Sev | Observation | Status |
|---|---|---|---|
| REM-OBS-01 | P3 | The direct-PI wizard (step 2) asks for a treasury account even when "Credit (pay later)" is selected, so a credit invoice cannot continue without one. Seen in AR on :3518 | OPEN (to confirm against TA-07 before changing) |

## Phase B: inventory and purchasing

| Rank | Sev | ID | Defect | Status |
|---|---|---|---|---|
| 4 | P1 | AM-52 | Multi-store posting is not atomic | **FIXED-UNIT, browser AR (F11 quota case)**, browser-local only. New `storage-transaction.ts`. While a posting runs, the workspace storage accessor records each key's original value and any failed `setItem`, including ones a store swallows. If the body throws or any write failed, every touched key is restored, each touched store reloads its memory (memory = storage), and the store's own error is re-raised (`StorageTransactionError` only when the store hid the failure). Reloaders are registered by 33 stores plus document numbering and retired IDs. Wrapped: sales invoice post/cancel, sales return post/cancel, direct PI create, PI post/void/payment apply/reverse, GR create/reverse, shipment stock posting, receipt/payment post/void, import-cost approve, stocktake apply, bank transfer, partner share/withdrawal/distribution, auto-reprice, bulk price update, quotation delete, supplier add/update/remove. Tests: `atomic-posting-am52.test.ts`, 4 of 6 fail without the transaction (the other 2 are success controls): A stock write fails, B invoice write fails, F11 quotation delete under quota, direct PI with no PO/GR/stock/numbers left behind. A whole-suite audit found no key written inside a transaction without a reloader. **Not covered:** single-store mutations not listed here still use each store's own persist handling; not a server transaction; not multi-tab ACID (AM-11) |
| 6 | P1 | AM-12 / F7 | IDs reused after delete; referenced items can be deleted | FIXED-UNIT, browser EN + AR. AM-12: a retired high-water mark per prefix (`azzam-marine:id-retired:v1`, in backups) is written on every hard delete (items, quotations, customers, warehouses, alert and approval rules, partners, price lists, import-cost drafts). The next ID is max(count, highest live, retired) + 1, so numbering is unchanged where nothing was deleted. F7: `deleteItemChecked` refuses has-stock, has-movements, linked spare part, linked engine, or on quotations/invoices/returns/POs/PIs/GRs/shipments, with an EN/AR reason. The details view now checks before removing supplier links (previously a refused delete still dropped them). `deleteItem` keeps its stock guard; the reference guard lives in `item-delete.ts` to avoid a module-init cycle. Test `id-reuse-item-delete-am12.test.ts`: 5 of 5 fail on the old logic. Browser: deleting ITM-6LY2-OF (linked to sp-001) is refused in EN and AR and the item is kept |
| 7 | P1 | AM-14 | Shipment lines have no currency; manual shares dropped | **PARTIAL**. (b) manual shares: FIXED-UNIT. A manual worksheet honours its shares despite stale per-charge methods; a per-charge manual under a value worksheet is refused with a bilingual message. (c) every line now carries `currency: "USD"` (normalised for legacy data); the form already labels "Unit price (USD)" and pre-fills catalog USD cost for EGP POs. Converting EGP PO prices needs an FX rule: **BLOCKED (CR-FX-MULTI-01)**. Test: `import-landed-cost-am14.test.ts` (3 of 3 fail on the old code) |
| 9 | P1 | AM-42 | PI accepted at a currency/price different from its PO; duplicate supplier invoice numbers | **PARTIAL**. Currency: FIXED-UNIT, a matched PI must be in its PO currency (`po-currency-mismatch`, EN/AR), on create and on draft edit (`pi-po-currency.test.ts`, fails on the old code). Price variance vs PO and supplier-invoice-number uniqueness: the annex states neither rule, so they are logged as **proposed client decisions REM-CD-01/02** and not enforced |
| — | P2 | AM-32 residual / D7 / D8 | Counted line with no stock record skipped; UTC-day dating | D7 FIXED-UNIT: the variance report shows the posted adjustment (−2) after later movements (was null). D8 FIXED-UNIT: the inventory hub ledger, idle days and the stocktake session filter use the local calendar day (a 01:00 Cairo receipt was filed under the previous UTC day). Test `stocktake-reports-d7-d8.test.ts`: 2 of 2 fail on the old code. AM-32 residual: **BLOCKED, proposed REM-CD-04** (post the count against a zero baseline, or hold the session; the assessment calls it an open design choice) |
| — | P2 | D11 | Unsubmitted import worksheet can be approved | FIXED-UNIT. `allocateImportCosts` (and so approve) refuses `not-submitted` (EN/AR message already existed). Test `import-cost-approval-d11.test.ts` fails on the old code. Three existing tests approved without submitting; they now submit first, with assertions unchanged |
| 21 | P2 | AM-37 | Three shortage counts (rule CD-07) | BLOCKED (CD-07) |

## Phase C: persistence

| Rank | Sev | ID | Defect | Status |
|---|---|---|---|---|
| 5 | P1 | AM-11 | Cross-tab lost update | OPEN |
| 14 | P1 | DI-N1 residual | Annex 02 stores destroy unreadable data on save | OPEN |
| 20 | P2 | DI-N2 / N5 / FE-08 / FE-10 | Demo master data in the real workspace; quarantined store shows seed data | OPEN |
| 24 | P2 | DI F13–F15 | Restore keeps newer keys; non-JSON accepted | OPEN |

## Phase D: approvals, cost visibility, audit

| Rank | Sev | ID | Defect | Status |
|---|---|---|---|---|
| 11 | P1 | AM-21 / F16 | Audit log keeps 500 events; actor is always the demo admin | OPEN |
| 15 | P1 (A02) | AM-22 / AM-23 | Self-approval; sales persona sees cost in exports | OPEN (CVP-AUTH / APW-OPS open) |
| 23 | P2 (A02) | D12 / D13 | No store-level PI approval gate; approval survives an amount edit | OPEN |

## Phase F: frontend

| Sev | ID | Defect | Status |
|---|---|---|---|
| P2 | FE-19 | `/containers`: new shipments never appear | FIXED-UNIT. Root cause: rows were anchored on the arrival date, so a December shipment with a +30-day ETA fell into 2027 and out of "This year". Now a shipment is in a period when its loading → arrival window overlaps it. The same hub drives `/import-shipments`. Test: `containers-period-fe19.test.ts` (fails on the old code). Browser: EN + AR on :3518 |
| P2 | FE-20 / FE-12 | 4 routes not reachable in the app | FIXED-BROWSER (3 of 4), FIXED-BUILD (FE-20). FE-20: container cards on the live `/containers` board now open `/containers/[id]` (the "received vs expected" and "delayed" lists stay on shipments, because they are labelled by shipment number). FE-12: `/purchases/po-…` goes to the PO resolver, not "Purchase invoice not found"; `/supplier-payments/[id]` opens that voucher, not the list; an unknown `/products/[part]` shows a bilingual not-found card, not a silent jump to `/items`. Browser AR: all three redirects checked. FE-20 not browser-checked: the clean test workspace has no shipments |
| P2 | FE-01 / FE-14 | Row navigation works only through the first cell (15 lists); approval rows have no link | FIXED-BROWSER (FE-01), CODE-CHECKED (FE-14). Root cause: the first `<td className="relative">` holds the stretched-link overlay inside the first cell. The shared `RecordTableRow` now forwards a plain row click to the row's stretched link (Ctrl/Cmd/Shift kept; controls, labels, `[data-row-ignore]` and text selections are skipped), so all 57 users get it. Browser AR: clicking the net-sales cell on `/customers` opened `/customers/cus-alexandria-marine`. FE-14: `/approvals` request rows already use `RecordTableRow` and `StretchedRecordLink` to the request page; the other table is a per-type summary, not a record list |
| P2 | AM-51 / FE-02 / FE-05 | Dialog focus trap and focus return | FIXED-BROWSER. Shared `ModalDialog` (109 users): Tab and Shift+Tab wrap inside the top-most dialog, focus that escapes is pulled back (portaled menus, listboxes and toasts are allowed), and on close focus returns to the trigger. If a child `autoFocus` moved focus in first, the last element focused outside any dialog is used. Mobile drawer: focus moves to Close on open and back to the menu button on close. Browser: AR customer edit (wrap, pull-back, return to "تعديل"); EN FX dialog with `autoFocus` (return to "Update rate"); mobile drawer at 375 px |
| P2 | FE-09 / FE-10 / FE-04 | Loading, unreadable-data and disabled-reason states | OPEN |
| P2 | FE-11 / UI-N02 / UI-N03 / AM-17 | Money display, clipping, hydration #418, "Net Profit" label | PARTLY FIXED. UI-N01 residual: voucher amounts on `/receipts-payments` use `formatMoneyExact` (12.35 no longer shows as "USD 12"); KPIs still round. FE-11 KPI showing "EGP 0" for USD vouchers when viewing EGP is not changed: the KPI is per currency by design, and converting it would be a business rule (open). UI-N03: no #418 on `/sales-returns`, `/settings/company` or `/settings/hardware` in the current production build (AR, clean workspace). Recorded as NOT REPRODUCED, not as fixed. UI-N02: OPEN. AM-17: fixed in batch 2 |
| P3 | FE-13 | "kg kg" on the shipment weight KPI | FIXED-BUILD. The footer now reads "Declared weight" / "الوزن المُعلن" |
| P3 | FE-15 | No toast after creating a warehouse | FIXED-BROWSER. Root cause: the toast went to the list page's provider, which Next keeps hidden (`display:none`) after moving to the new record. New `queueToastForNextPage` (in memory, no storage) is shown by the next provider that mounts. Browser EN: "Warehouse created." visible on `/warehouses/wh-0005` |
| P3 | FE-16 | Negative FX rate gives the wrong message | FIXED-BROWSER. "-5" was classified as malformed ("Use a number with up to 4 decimals"); now it is out of range ("Rate must be above 0 and at most 10,000"). Test: `frontend-messages-fe16-fe17.test.ts` (fails on the old code). Browser EN checked |
| P3 | FE-17 | AR price history shows English "percent" and "17.5" | FIXED-UNIT. The bulk-update summary used the raw mode token and unformatted numbers. New `bulkPriceChangeSummary` (EN/AR, 2-decimal formatting). Same test file (fails on the old code). Applies to new history rows only; old stored summaries are unchanged |
| P3 | FE-06 | Items and voucher CSV exports have no UTF-8 BOM (Arabic breaks in Excel) | FIXED-BUILD. Both use `downloadCsvFile`, which adds the BOM. The items filename uses the local day |
| P3 | FE-18 | Truncated dates on GR and import-cost records; orphan KPI cards on the PO record | OPEN |

## Pending client decisions (not decided by this work)

CD-01 … CD-10, all `DEC-TA2-*` entries, CR-ANNEX-02, CR-AUTH-01, CR-SCALE-01, CR-BK-01, CR-HW-01, CR-MSG-01, CR-FX-MULTI-01 and CR-PURCHASE-RETURN-01. See assessment §F.
