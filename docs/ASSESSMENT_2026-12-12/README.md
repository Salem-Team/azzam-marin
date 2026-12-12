# AZZAM MARINE ERP: Business Logic, Business Process and Frontend Assessment (2026-12-12)

> This was an independent measurement. Nothing was implemented, and no source, annex, governance or test file was changed. The only new files are under `docs/ASSESSMENT_2026-12-12/`.
> The application is frontend-only, with data kept in browser localStorage and IndexedDB. **Nothing here verifies backend authentication, server authorization, database integrity or server security.**

## 0. What was measured

| Item | Value |
|---|---|
| Branch / HEAD | `phase-0-hardening` @ `8f140f9` (PR head of `Salem-Team/azzam-marin#1`, open, not merged) |
| Tree under test | A frozen copy of the working tree taken at **11:58 EET** (`evidence/gates/snapshot-time.txt`, content hash `3b6b904a…`). It includes all uncommitted work: 127 tracked files changed (+7,995 / −6,036), 145 untracked paths and 41 staged deletions. That covers another developer's ongoing "dashboard-style modules" work (they were still editing `smart-alerts` at 11:37) and today's correctness fixes (Phase 1, Batch 2, AM-32). Nothing in the tree was reverted or overwritten |
| Uncommitted, unattributed | All changes share the single git identity "Salem Team", so ownership cannot be attributed from git |
| Method | Five independent workstreams, each on its own clone of the snapshot:<br>• Business Logic A (catalog, inventory, purchasing, pricing, FX, import costs)<br>• Business Logic B (sales, AR/AP, treasury, reports, roles, audit)<br>• Business Process (10 journeys)<br>• Data Integrity (31 invariants)<br>• Frontend (route sweep and interactions)<br>Store-level probes call the same store functions as the UI, with every expected figure computed by hand **before** the run. The coordinator spot-checked worker claims against the code: D1 and NEW-BLA-01/02 were confirmed |
| Browsers | **Headless Playwright Chromium** for the sweep, and the **built-in Claude browser** for checks during today's fixes. **Claude in Chrome (connected Chrome) was not used** |
| Server under test | A production build (`next build` + `next start`) of the frozen snapshot on `localhost:3499` |

## A. Executive scorecard

| Dimension | Verified / approved in scope | Score | Previous (same day, 02:11 snapshot) |
|---|---:|---:|---:|
| **Business Logic** (Annex 01 BL rows) | **141 / 342** | **41.2 %** | 48 / 342 = 14.0 % |
| **Business Process** (Annex 01 journeys, new 8-journey set) | **3 / 8** | **37.5 %** (strict reading 2 / 8 = 25 %) | 1 / 6 = 16.7 % |
| Business Process, same 6-journey basis as before | 1 / 6 | 16.7 % | 1 / 6 = 16.7 % |
| **Frontend** (Annex 01 FE rows; function **exercised** in the UI in EN and AR **and** BL pass) | **26 / 339** | **7.7 %** (UI side alone 62 / 339 = 18.3 %) | 22 / 338 = 6.5 % |
| Frontend routes genuinely FUNCTIONAL (primary actions exercised EN+AR, correct result) | 42 / 117 routes | 35.9 % (70 implemented only, 1 broken, 4 not reachable in-app) | not measured before (render-only 59 / 84) |
| Data Integrity (same 31 invariants), supporting | 15 / 31 | 48.4 % | 14 / 31 = 45.2 % |
| QA coverage (same 15 gates), supporting | 10 / 15 | 66.7 % | 10 / 15 on the PR head; 7 / 15 on the working tree |

**Business Process browser-level verification is missing.** Journeys J1–J10 were verified by store-level scripts. The frontend pass did click through many of the same steps in the UI (create, post, receive, pay, return, convert, stocktake), but it did not check the cross-module effects across screens. Treat the process score as store-level evidence only.

PASS is the only result that counts. FAIL, PARTIAL and NOT TESTED do not. BLOCKED and OUT_OF_SCOPE rows are taken out of the denominator and listed in §F.

**Test coverage is not requirement completion.** 962 / 962 unit tests pass, but they test store logic only, and none of them renders a screen.

## B. Business Logic

**Detail:**
- [`evidence/bl-a/FINDINGS.md`](evidence/bl-a/FINDINGS.md) and `rows.csv` (173 rows)
- [`evidence/bl-b/FINDINGS.md`](evidence/bl-b/FINDINGS.md) and `rows.csv` (182 rows)
- Every row is listed with its requirement ID, source reference, expected and actual behaviour, evidence (probe or unit test), result and severity.

### B.1 Score

| Part | Rows | OUT_OF_SCOPE | BLOCKED | Denominator | PASS | PARTIAL | FAIL | NOT TESTED | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| BL-A: TA-03…07, TA-27…33, AUD-* | 173 | 1 | 2 | 170 | 105 | 30 | 34 | 1 | 61.8 % |
| BL-B: TA-02, 08…12, 34, BK, HW, LANG, PERF, RBAC, SEC | 182 | 8 | 2 | 172 | 36 | 116 | 20 | 0 | 20.9 % |
| **Total** | **355** | **9** | **4** | **342** | **141** | **146** | **54** | **1** | **41.2 %** |

The row set and exclusions follow the previous re-audit exactly: 355 Annex 01 rows with a business-logic aspect, minus 9 OUT_OF_SCOPE and 4 BLOCKED, gives 342.

### B.2 How the counting differs from the previous audit, and why

1. **Every row was re-graded on evidence from this run.** A row counts only if a probe in this run confirmed it and no open defect touches it. The previous audit credited a row only if the 2026-12-11 matrix had already marked it FULLY. Under that old rule, BL-A would give 39 / 170. The other 66 BL-A passes became possible because their blocking defects were fixed today and re-tested here: AM-05, AM-08 / NEW-B02, AM-19 (store parts), AM-20, AM-25, AM-09 (catalog loaders), NEW-A01, NEW-B01, PO cancel guard. The increase from 48 to 141 is therefore **partly real fixes and partly the change of rule**. It should not be read as 93 rows of new functionality.
2. **Persistence defects are scored under Data Integrity**, not counted against every business-logic row. These are AM-11 cross-tab loss, AM-12 ID reuse and AM-52 non-atomic posting. If they were applied to every row, almost no row that writes data could pass. §E lists them as P1.
3. **Alternative figure:** TA-SEC-01…06, TA-RBAC-01 and TA-PERF-01/02 are pure server items (CR-AUTH-01 / CR-SCALE-01). If they are treated as OUT_OF_SCOPE, BL-B is 36 / 163 and the total is **141 / 333 = 42.3 %**.

### B.3 Results by domain (summary)

| Domain | Result | Main evidence |
|---|---|---|
| Stock quantities, movements, transfers | **PASS** for ledger = balances, signed movements and transfer conservation | DI N2: 18/18 movements signed, balances match. J4 PASS |
| Adjustments and stocktaking | **PASS** for variance at count. FAIL: a counted line with no stock record is skipped while the session reads "applied" (AM-32 residual) | J5; BL-A |
| Stock valuation | **PASS** for arithmetic and dashboard = report. **BLOCKED** for the cost basis (CD-02). Landed cost never reaches valuation (D5) | BL-A 27,400 at FX 50 / 28,040 at FX 52 / null without FX; BL-B 170,300 |
| Item cost, selling prices, margins | **FAIL**. FX-linked repricing sets EGP-only items to 0 (NEW-BLA-01/02). COGS ignores EGP catalog cost (NEW-B04). Past profit changes after a later landed-cost allocation (AM-33) | BL-A |
| Multi-currency and FX | **PARTIAL**. Screens convert. Supplier master and CSV still add USD and EGP together (AM-04 residual / D6). Returns use the return-date rate (NEW-B03). A date of 2026-13-45 is accepted | BL-A, BL-B |
| Sales invoices, returns, cancellations | **PASS** for posting, stock, cancel-guard refusals and returns (J3). FAIL: orphan draft voucher on a refused cash sale (AM-34) | J2, J3 |
| Customer balances / AR | **FAIL**. Invoice outstanding ignores unlinked receipts, so the same money can be collected twice (B5 / BP-02, P1). Aging shows 100 against a balance of 150 (AM-16) | BL-B, J7 |
| Purchasing, PO, GR, supplier invoices | **PARTIAL**. Forward flow passes. A posted invoice can be voided after goods are received (D1, P1). PI/PO currency and price mismatch and duplicate supplier invoice numbers are accepted (AM-42) | J1, BL-A |
| Import shipments, landed cost | **PARTIAL**. Allocation by value, quantity and weight is correct (600 split 407.5758 / 192.4242). An EGP-PO shipment line gives 495 instead of 20 (AM-14). Manual shares are dropped when mixed. A worksheet that was never submitted can be approved (D11) | J6, BL-A |
| Cashboxes, banks, receipts, payments, AP | **PARTIAL**. Balances are correct. Movements are dated at posting time and capped at 500 (AM-41). An unlinked overpayment can be followed by a second payment (AM-15). A funded cashbox can be deactivated and its balance disappears from liquidity (NEW-BLB-02) | BL-B, J7 |
| Fiscal years, close, openings *(Annex 02)* | PASS for closing-date validation, stock as of the date, and code uniqueness with carry-forward. **FAIL**: cash, AR and AP are taken at click time on a back-dated close (D14). BLOCKED: hard close (DEC-TA2-FY-CLOSE) | J8 |
| Partner capital *(Annex 02)* | PASS for the exact distribution (AM-24 fixed). FAIL: partner currency and validation; the dialog profit figure. BLOCKED: ownership default (DEC-TA2-PIC-OWN) | BL-B |
| Approvals, cost visibility *(Annex 02)* | FAIL: self-approval; the store posts an unapproved 150k PI (D12); an approved PI raised to 500k stays approved (D13); the sales persona sees cost in exports (AM-23). BLOCKED: operation catalog (DEC-TA2-APW-OPS), CVP-AUTH | J9, BL-A, BL-B |
| Roles and UI restrictions | **PARTIAL / FAIL**. Personas hide navigation and mask cost only; **no store or UI action checks a role**. Server RBAC is CR-AUTH-01 | BL-B q04 |
| Dashboard and report consistency | KPIs match hand values (sales 10,508.33, GP 5,658.33, inventory 170,300, liquidity 50,940). FAIL: the trend chart and category donut ignore returns (11,640); the trend's "profit" line is sales minus purchases; three different shortage counts (0 / 2 / 1, AM-37); fast-moving counts cancelled invoices | BL-B §6 |
| Audit trail | **FAIL**. Only 500 events are kept, and the actor is always the demo admin. 69 of 187 mutating functions write no row (DI F16) | BL-B, DI |

## C. Business Process

**Detail:** [`evidence/bp/FINDINGS.md`](evidence/bp/FINDINGS.md). The scripts and per-step `out-J*.json` files are in the same folder.

**Evidence level:** store level only. **No journey was clicked through in a browser in this assessment.**

| # | Journey | Scope | Status | Annex 01 steps | Inventory effect | Financial effect | Reports | Failing |
|---|---|---|---|---|---|---|---|---|
| J1 | Direct purchase invoice (PO retired, CR-PURCHASE-INVOICE-02) → GR → stock → AP → payment | A01 | PARTIAL | 55/57 | correct; partial GR and reversal OK | AP 400 → 0 correct | agree | **D1** void after GR (P1); D6 currency blend |
| J2 | Quotation → SI → issue → receipt → balance | A01 | PARTIAL | 67/69 | 30 → 26 → 24, oversell refused | AR 190 correct | agree | D9 orphan voucher; D10 seed shortages |
| J3 | Return → restock → credit → statement | A01 | **PASS** (decided scope) | 52/52 | damaged lines not restocked | credit 108 + 362 | agree | cash refund BLOCKED (CD-05) |
| J4 | Warehouse transfer | A01 | **PASS** | 23/23 | conserved, atomic | none | agree | — |
| J5 | Adjustment / stocktake → ledger → reports | A01 | PARTIAL | 54/56 | variance at count correct | — | D7 null variance, D8 UTC day | D7, D8 |
| J6 | Import shipment → charges → landed cost | A01 | PARTIAL | 30/32 | no movement (correct) | COGS 140.76 | valuation still at catalog cost | D5 two cost bases; D11 |
| J7 | Customer/supplier payments → allocation → statements → aging | A01 | PARTIAL | 22/27 | — | **invoice vs AR/AP disagree** | aging agrees with statements | **D2** (P1), D3, D4 |
| J8 | Fiscal close → snapshot → openings | A02 | PARTIAL (not counted) | 17/19 (A02) | stock as of date correct | cash/AR at click time | — | D14 |
| J9 | Approval → action → effect | A02 | PARTIAL (not counted) | 31/33 (A02) | — | — | — | D12, D13 |
| J10 | Item create / CSV import → supplier link → use | A01 (+A02 steps) | **PASS** | 8/8 (+11/11 A02) | correct | correct | agree | — |

- **Approved journeys:** 3 / 8 = 37.5 %.
- **Strict reading** (any BLOCKED step prevents a pass, so J3 drops out): 2 / 8 = 25 %.
- **Steps:** Annex 01 311 / 324 = 96.0 %, with 6 BLOCKED. Annex 02 60 / 65.

**Why most journeys are only PARTIAL.** Forward flows work. The failures are in the cross-module effects: AR and AP figures that disagree between screens, two different cost bases, treasury dates, and void paths.

## D. Frontend

**Evidence:**
- Pass 1: [`evidence/fe/FINDINGS.md`](evidence/fe/FINDINGS.md)
- Pass 2: [`evidence/fe/pass2/FINDINGS.md`](evidence/fe/pass2/FINDINGS.md)
- Route table: `pass2/route-table-v2.csv` (117 rows)
- Requirement rows: `pass2/fe-rows-v2.csv`; combined with business logic in `pass2/fe-rows-v2-combined.csv`
- Coordinator checks: [`evidence/fe/COORDINATOR_CHECKS.md`](evidence/fe/COORDINATOR_CHECKS.md)
- About 250 curated screenshots

**How it was tested:**
- Headless Playwright Chromium against the production build of the frozen snapshot.
- Coordinator checks in the built-in Claude browser.
- Connected Chrome was not used.

### D.1 Frontend score (recalculated with exact counts)

**Rule.** A requirement row counts as VERIFIED only when all of these hold:
1. Its specific function was **exercised by an interaction** in the UI, or its displayed value was checked against a known expected value.
2. This was done in both EN and AR, at the swept widths.
3. No open UI defect applies to it.
4. Every business-logic row with the same ID is PASS.

**Rendering is not enough.** In pass 1, 98 rows were credited because the page rendered and the key terms appeared. In pass 2 they were downgraded to NOT_EXERCISED.

| Count | Rows |
|---|---:|
| Annex 01 rows with a frontend aspect (current matrix) | 378 |
| OUT_OF_SCOPE (no frontend aspect: 25; change-request dependent: 11) | 36 |
| BLOCKED by a client decision | 3 |
| **Approved in-scope denominator** | **339** (previous audit: 338; see note) |
| UI_PASS (function exercised in EN and AR, no open UI defect) | 62 |
| **VERIFIED** (UI_PASS and business logic PASS) | **26** |
| UI_PASS, but business logic not PASS | 36 |
| UI_PARTIAL (rendered but not exercised, or partly working) | 135 |
| UI_FAIL (an open UI defect applies) | 120 |
| NOT TESTED | 22 |
| **Strict frontend score** | **26 / 339 = 7.7 %** |
| UI side only, before business logic is applied | 62 / 339 = 18.3 % |

**Note on the denominator.** The previous audit used 353 − 11 − 4 = 338. The current matrix gives 354 rows, with 3 blocked by a client decision. The HTTPS row (TA-SEC-07) is also excluded because it does not apply to a frontend-only repo.

**The 26 verified rows** cover:
- Warehouses: TA-05-01, -03, -04, -05, -06, -10
- Import shipments and costs: TA-06-02-01…04, AUD-IMP-02, TA-33-07, AUD-IMP-09
- Supplier master: AUD-SUP-01, -03, -04
- Customer field: TA-08-02.a
- Quotation: TA-09-01-01
- FX entry: TA-28-02
- Bulk update: TA-30-02, AUD-PRC-04, -05, -06
- Price history: TA-31-02b, TA-31-03d, TA-31-04a

**Global defects are not applied per row,** the same as in the previous audit. These are AM-51 (no focus trap), FE-02 (focus not returned) and FE-09 (no loading state). If they were applied, almost every row would fail.

### D.2 Implemented versus genuinely functional screens

| Class | Routes | Meaning |
|---|---:|---|
| **FUNCTIONAL** | **42** | Primary actions exercised end to end in EN and AR, and the visible result was correct |
| IMPLEMENTED_ONLY | 70 | Renders, but primary actions were not exercised (for example engines, cross-reference and price-list create/edit; bank and cashbox management; settings) or figures were not checked (all 29 report pages) |
| BROKEN | 1 | `/containers`: newly created shipments never appear on the board or KPIs, including one created from its own button (FE-19). Likely cause: the default "This year" filter on expected arrival |
| NOT_REACHABLE in-app | 4 | `/containers/[id]` (FE-20); legacy `/products/[partNumber]`, `/purchases/[id]`, `/supplier-payments/[id]` (FE-12). All were tested by direct URL |
| **Total** | **117** | 113 reached in-app; all 117 tested |

- Screens with no open UI defect: **74 / 117**. With an open defect: 39. Not applicable: 4.
- Of the 42 FUNCTIONAL routes, 16 still carry an open UI defect, for example FE-01 on lists and UI-N03 on sales returns. Only **26 routes are both functional and free of UI defects**.

### D.3 Coverage

| Requirement | Status |
|---|---|
| Route inventory | 117 / 117 classified (pass 1: 104) |
| Widths 375, 430, 768, 1024, 1280, 1440, 1600 × EN/AR | Every reached route. 1,496 page loads in total (1,356 in pass 1 plus 140 in pass 2). **0 horizontal overflow, 0 elements off screen, `dir`/`lang` correct on every load, correct mobile/desktop shell on every load, no 24-hour times** |
| Creates | All 19 main create types work in EN **and** AR, including purchase invoice (4-step wizard), goods receipt, shipment, import cost and partner |
| Lifecycle actions (EN and AR) | All of these work: post, cancel, void, pay supplier, approve, reject, send, accept, convert quotation to invoice, shipment stage, landed cost approve-apply-post, partner contribution, deactivate/activate, delete, stocktake count → submit → approve → post, bulk apply, alert acknowledge |
| List functions on all 61 static routes (EN and AR) | Search, zero-result empty state, export of the filtered set, honest import dialog and date range all work. Drill-down works, but on 15 lists only through the first cell (FE-01) |

### D.4 States

| State | Result |
|---|---|
| **Loading** | **FAIL (FE-09, P2).** With CPU and network throttled, the dashboard, items, sales invoices, suppliers, purchase invoices and financial reports show "EGP 0", "Total items 0" and "No posted sales…" before the data loads, instead of a skeleton or loading state |
| **Empty** | PASS on all 49 searchable lists (an empty-state message appears). However, the real workspace is never empty on first use: it is pre-seeded with demo master data and shows 17 critical alerts (FE-08 = DI-N2) |
| **Error: unreadable stored data** | **FAIL (FE-10, P2).** The module empties or silently shows seed data, with no message. Only Settings › Backup reports "Unreadable data". Confirmed by the coordinator (C2) |
| **Error: missing record** | PASS. Every one of 10 entities shows its own "not found" message with a back link in EN and AR. Unknown routes return a real 404 |
| **Error: save fails because storage is full** | PASS. "Could not save. Try again." appears, the input is kept and nothing is saved (worker and coordinator C3). P3: the message does not say that storage is full |
| **Success** | PASS: toasts appear and the user is taken to the record. Creating a warehouse or a shipment shows no toast (FE-15) |
| **Validation** | PASS on every form tested: negative quantity, discount larger than the line, duplicate codes, required fields, issuing more stock than is available, FX rate of 0 or above 10,000. A negative FX rate gets the wrong message (FE-16) |
| **Disabled** | **FAIL (FE-04).** Sales invoice Save draft and Remove item, voucher Save, import-cost Save and Submit, Export on empty lists and the cost-visibility admin switches are all disabled without saying why |

### D.5 Broken, incomplete, inaccessible or non-functional screens

No P0 or P1 UI defect was found.

| Sev | ID | Screen(s) | Defect |
|---|---|---|---|
| P2 | FE-19 | `/containers` | **Broken.** New shipments never appear |
| P2 | FE-20, FE-12 | `/containers/[id]` and 3 legacy routes | **Not reachable in-app.** `/supplier-payments/<id>` opens the list, not the record. A PO id under `/purchases/` shows "not found" |
| P2 | FE-01 | 15 lists: sales invoices, customers, suppliers, shipments, FX, engines, cross-reference, spare parts, alerts, price lists, supplier prices, repricing, purchase invoices, partners, price history | Rows look clickable, but only the first cell opens the record (design rule 13). Confirmed by the coordinator (C1) |
| P2 | FE-14 | `/approvals` | Rows have no record link at all |
| P2 | FE-11, UI-N01 residual | `/receipts-payments` | The KPI shows EGP 0 for a USD 49.40 payment in the EGP view, and "USD 49" in the USD view. The list shows 12.35 as "USD 12" |
| P2 | FE-09 | 6 main modules | Zero values shown before data loads, instead of a loading state |
| P2 | FE-10 | All modules | Unreadable data is not reported in the module |
| P2 | UI-N02 | `/reports/financial` (1280/1440), `/purchase-orders` (1024) | Money and KPI values cut off ("USD 5…", "T o.", "U") |
| P2 | UI-N03 | `/sales-returns`, `/settings/company`, `/settings/hardware`, `/settings/users/[id]` | React hydration error #418 |
| P2 | AM-51, FE-02 | Every dialog | Inaccessible: focus escapes 14 of 16 dialogs and is never returned on close |
| P2 | AM-17 | Dashboard | A gross figure labelled "Net Profit" / "صافي الربح" |
| P2 | FE-08 | Real workspace | Pre-seeded demo master data and alerts |
| P3 | FE-04, FE-06, FE-07, FE-13, FE-15…18, FE-03, FE-05, AM-54, AM-55, AM-63, UI-N05…08 | Various | Disabled buttons give no reason; CSV exports without BOM; orphaned cards; "kg kg"; missing toasts; wrong FX message; English tokens in AR; truncated dates; unlabeled inputs; drawer focus; stale FX card; duplicate toasts; mobile code truncation; grey placeholder bars; bottom-nav truncation; opening balance shown as cash flow |

### D.6 Localization, responsive design and visual reference

- **Localization:**
  - RTL/LTR is correct on every load.
  - Validation, empty states, presets, toasts and search are translated.
  - Remaining English in AR: AM-63 on 4 routes and FE-17 (price-history summary).
- **Responsive:**
  - No overflow at any width.
  - Width-specific defects: 375/430: UI-N05, FE-07, UI-N07. 768/1024: FE-07, UI-N02, FE-18. 1280/1440: UI-N02, FE-18.
- **Visual reference:**
  - The dashboard at 1440 AR matches the client reference in structure.
  - It differs in the FX card, truncated document numbers and the "صافي الربح" label.
  - No other approved references exist, and none were invented.

## E. Critical defects (ranked)

No P0 defect remains open. All five P0s from the earlier re-audit (AM-05, AM-07 closing date, AM-08, AM-09 for Annex 01 stores, AM-25) were fixed today and re-verified independently by the workers. AM-07 is partly fixed, see P2 below.

| Rank | Sev | ID | Defect | Business impact | Modules |
|---|---|---|---|---|---|
| 1 | P1 | B5 / BP-02 / D2 | Invoice outstanding ignores unlinked (FIFO) receipts and payments: AR 200 vs invoices 600; AP 500 vs PI 600 | The same debt can be collected or paid twice; open-invoice lists are wrong | Sales, Purchasing, Treasury |
| 2 | P1 | D1 (new) | A posted, unpaid PI can be voided after its goods were received | Stock with no liability; supplier statement understated | Purchasing, Inventory, AP |
| 3 | P1 | NEW-BLA-01/02 (new) | FX-confirmation repricing sets EGP-only items to price 0, in price lists and in the catalog | Items sold at 0 after a routine FX update | Pricing, FX |
| 4 | P1 | AM-52 | Multi-store posting is not atomic. Several writes report success after a failed write | Invoice posted while stock unchanged, or the reverse | All posting |
| 5 | P1 | AM-11 | Cross-tab lost update (only 6 stores reload) | Records created in a second tab disappear; duplicate numbers across tabs | All |
| 6 | P1 | AM-12 / F7 | IDs reused after delete; items deletable while referenced | Quotation lines show an unrelated item; orphaned engine and spare records | Catalog, Sales |
| 7 | P1 | AM-14 | Shipment lines have no currency (EGP-PO line landed cost 495 vs 20); manual shares dropped | Wrong item cost | Import, Costing |
| 8 | P1 | AM-15 | Unlinked supplier overpayment, then a second payment, both accepted | Double payment | AP, Treasury |
| 9 | P1 | AM-42 | PI accepted at a different currency and price than its PO; duplicate supplier invoice numbers | Wrong payables | Purchasing |
| 10 | P1 | AM-16 | Aging total does not equal balance (100 vs 150) | Wrong collections follow-up | AR |
| 11 | P1 | AM-21 / F16 | Audit log keeps 500 events, actor is always the demo admin, 69 mutating functions do not log | No usable audit trail | All |
| 12 | P1 | AM-17 / AM-19 | Trend "profit" = sales − purchases; with no FX rate, USD is added as EGP | Misleading dashboard | Dashboard |
| 13 | P1 | AM-33 | Past profit changes after a later landed-cost allocation (cost basis BLOCKED, CD-02) | Profit history unstable | Costing, Reports |
| 14 | P1 | DI-N1 residual | Approval requests, partner stores and tx-feedback still destroy unreadable data on save (Annex 02 stores) | Data loss in Annex 02 modules | Approvals, Partners |
| 15 | P1 (A02) | AM-22 / AM-23 | Self-approval; the sales persona can grant itself cost visibility | Control bypass (frontend only) | Approvals, Cost visibility |
| 16 | P2 | D5 | Profit uses landed cost, valuation uses catalog cost | Valuation and profit cannot reconcile | Costing |
| 17 | P2 | D14 / AM-07 rest (A02) | A back-dated close takes cash, AR and AP at click time; they become the next year's openings | Wrong opening balances | Fiscal |
| 18 | P2 | AM-41 / D3 / D4 | Treasury movements dated at posting time and capped at 500 | Wrong period statements | Treasury |
| 19 | P2 | AM-34 / D9 | Refused cash sale leaves an orphan draft voucher | Stray documents | Sales, Treasury |
| 20 | P2 | DI-N2 / N5 | Demo master data seeded into the real workspace and restored after deletion; a quarantined store shows seed data | Fake suppliers, customers, banks in real use | All |
| 21 | P2 | AM-37 | Three shortage counts (0 / 2 / 1) on the same data (rule CD-07) | Inconsistent alerts | Inventory |
| 22 | P2 | NEW-BLB-01/02/04 (new) | Movements carry no document date; a funded cashbox can be deactivated; with no FX rate, gross profit treats USD costs as zero | Report and liquidity errors | Inventory, Treasury, Dashboard |
| 23 | P2 | D12 / D13 (A02) | No store-level PI approval gate; approval survives an edit from 125k to 500k | Control bypass | Approvals |
| 24 | P2 | DI F13–F15 | Restore keeps keys created after the backup; restored log overwritten; non-JSON business data accepted | Unreliable restore | Backup |
| 25 | P2 | FE-19 / FE-20 / FE-01 / FE-09 / FE-10 / FE-11 / FE-14 | Containers board never shows new shipments; container records not reachable; row navigation on 15 lists; no loading state; unreadable data not reported in the module; payments KPI shows EGP 0 for a USD payment; approval rows not links | Users miss records, misread empty or zero values, and cannot reach screens | Containers, all lists, Treasury, Approvals |

Lower-severity items (P2/P3) are in each workstream's findings file. These include AM-44, AM-45, AM-47, AM-49, AM-59, AM-60, AM-61 residual, NEW-BLA-03/04, D7, D8, D10, D11 and F17.

## F. Pending decisions (excluded from denominators)

| ID | Decision needed | What waits on it |
|---|---|---|
| CD-01 | Cancel of an invoice with posted returns or receipts: forbid, or convert to credit? (safe default "forbid" is in place) | Cancel policy |
| CD-02 / DEC-TA2-COST-01 | Inventory cost basis | Valuation basis, landed-cost propagation, AM-33, D5 basis. Rows TA-05-13, AUD-INV-11-01, TA-11-03b |
| CD-03 | Unlinked supplier payment above outstanding: forbid or advance? Supplier opening balances? | AM-15 policy, J1/J7 steps |
| CD-04 | Credit terms and due dates | AM-16 aging buckets |
| CD-05 | Cash refund for returns of cash invoices | TA-09-03-05, J3 step |
| CD-06 | Damaged / quarantine return stock handling | J3 step |
| CD-07 | Minimum stock per warehouse vs company; slow/fast thresholds; count freeze | AM-37 shortage rule |
| CD-08 | Bidirectional alternatives; OEM uniqueness; serial-search scope | Catalog rows |
| CD-09 | Tax / VAT (absent from Annex 01; a CR if required) | Invoices |
| CD-10 | All 29 `DEC-TA2-*` IDs in the decision register, especially FY-CLOSE, GL-01, PIC-OWN/WD, PFI-RET/DISC/SUP, CSM-WF/MAP, XIE-DUP, CVP-AUTH, APW-OPS, IDA-CAT | Exact Annex 02 acceptance |
| CR-ANNEX-02 | Contractual sign-off still **PENDING** (`docs/ANNEX_02_DECISION_REGISTER.md`) | All Annex 02 rows (309) and journeys J8/J9 stay outside the approved denominator |
| CR-AUTH-01, CR-SCALE-01, CR-BK-01, CR-HW-01, CR-MSG-01, CR-FX-MULTI-01 | Unapproved change requests | Login, server RBAC, database, multi-user, server backup, devices, messaging (9 BL rows OUT_OF_SCOPE) |

**Decided today:** AM-32, "variance at count" (the user decided this on 2026-12-12; implemented and re-verified).

## G. Previous vs current

*Previous = `docs/RE_AUDIT_2026-12-12/` (snapshot at 02:11 the same day).*

| Dimension | Previous | Current | Change explained |
|---|---|---|---|
| Business Logic | 48 / 342 (14.0 %) | 141 / 342 (41.2 %) | **Real fixes:** all 5 P0s plus AM-24, AM-27, AM-32, AM-38, AM-61, NEW-A01, NEW-A04, NEW-B01 and the PO guard were fixed and re-verified. **Rule change:** rows are graded on this run's evidence instead of the old FULLY label; under the old rule BL-A gives 39 / 170. **Offsetting:** new defects NEW-BLA-01/02 (P1), D1 (P1), D5, NEW-BLB-01…04. No regressions |
| Business Process | 1 / 6 (16.7 %) | 1 / 6 same basis; 3 / 8 new basis | Steps improved (B1 67→68, B2 43→45) but no extra journey reached a full pass on the old basis. The new basis adds J4 transfer and J10 item use, which pass |
| Frontend | 22 / 338 (6.5 %); routes 59 / 84 render-pass | **26 / 339 (7.7 %)**; 42 / 117 routes FUNCTIONAL | **About flat on the strict rule, which is now stricter.** The previous 22 needed rendering plus BL. The current 26 needs an exercised interaction in EN and AR plus BL. Pass 1 of this assessment, using rendering plus keyword matching, gave 76 / 339; requiring interaction removed 98 UI passes. Real improvements: 9 prior UI defects fixed and verified (AM-10, AM-29, AM-30, AM-36, AM-40, AM-46, AM-50, UI-N04, UI-N01 on documents); every create flow works in EN and AR. New defects: FE-01 on 15 lists, FE-09, FE-10, FE-11, FE-14, FE-19, FE-20, and UI-N03 on 4 new routes |
| Data Integrity | 14 / 31 | 15 / 31 | F2 fixed; AM-09 fixed for the Annex 01 loaders; AM-38 fixed for a single tab; 0 regressed |
| QA coverage | 10 / 15 (PR head), 7 / 15 (working tree) | 10 / 15 (working tree) | The working tree now builds, typechecks and lints clean (0 errors); 858 → 962 tests. Journey, browser, responsive and AR/EN automation and running CI are still missing |

## H. Final verdicts

### H.1 Final independent scorecard

| Dimension | Verified / approved in scope | Score | Evidence level |
|---|---:|---:|---|
| **Business Logic** | **141 / 342** | **41.2 %** | Store-level probes with hand-computed expected values (the alternative excluding pure server rows is 141 / 333 = 42.3 %) |
| **Business Process** | **3 / 8** journeys (strict 2 / 8) | **37.5 %** (strict 25 %); 1 / 6 = 16.7 % on the previous basis | **Store level only. Browser-level journey verification is missing** |
| **Frontend** | **26 / 339** | **7.7 %** (UI side 62 / 339 = 18.3 %; 42 / 117 routes functional) | Headless Chromium, 1,496 loads, interactions in EN and AR, plus coordinator checks in the built-in browser |
| Data Integrity (supporting) | 15 / 31 | 48.4 % | Store-level probes |
| QA Coverage (supporting) | 10 / 15 | 66.7 % | Local gates pass. No automated journey, browser, responsive or AR/EN tests. Remote CI does not run |

### H.2 Business Process: what is and is not verified

The 10 journeys were verified with **store-level scripts**. These call the same functions the screens call and check every expected figure, but they **do not click through the screens**.

The frontend pass did perform many journey steps in the UI, in EN and AR:
- purchase invoice → post → goods receipt → supplier payment
- quotation → send → accept → convert → post
- sales return → post
- receipt → post → void
- stocktake → post
- import cost → approve → post to stock

It checked only each screen's own visible result. It did **not** check that the effects carried over to other screens (stock balances, AR/AP, statements, reports, dashboard) after each step.

**So no journey is browser-verified end to end.** The 37.5 % is a store-level result and must not be presented as browser-tested business processes.

### H.3 Readiness verdicts

| Readiness | Verdict | Basis |
|---|---|---|
| **Business Logic** | **NOT READY** | 41.2 %. No P0 is open, but 13 Annex 01 P1s are (15 counting Annex 02): double collection or payment (B5 / AM-15), void after goods received (D1), prices set to 0 on FX repricing, landed-cost currency, non-atomic posting, no usable audit trail |
| **Business Process** | **NOT READY** | 3 / 8 journeys pass at store level; 5 are partial because their cross-module effects disagree. **No browser-level end-to-end verification** |
| **Frontend** | **NOT READY** | 7.7 % strict and 42 / 117 routes functional. Layout and RTL are robust. Missing or wrong: loading states, error reporting for unreadable data, row navigation on 15 lists, dialog accessibility, 1 broken screen and 4 unreachable ones, plus the business-logic defects shown on screen |
| **Client demo** | **READY WITH CONDITIONS** | Forward flows work in EN and AR at every width, and demo isolation works. Conditions:<br>• avoid the FX-confirmation reprice on EGP-only items<br>• avoid voiding a received purchase invoice<br>• avoid the Containers board for new shipments<br>• avoid presenting "Net Profit" or the trend profit line as net profit<br>• open records through the first column<br>• state that this is a single-browser, frontend-only build |
| **Frontend acceptance** | **NOT READY** | 26 / 339. P2 defects are open on navigation, states, accessibility and money display |
| **Client acceptance / contractual acceptance** | **NOT READY** | Annex 01 is not met on any primary dimension. Business processes are not browser-verified. Annex 02 cannot be accepted while CR-ANNEX-02 is unsigned and 29 `DEC-TA2-*` plus CD-01…09 are open |
| **Production** | **NOT READY** | The data lives in a single browser, with no backend, server authorization, database, multi-user support or server backup (CR-AUTH-01 / CR-SCALE-01 / CR-BK-01). Cross-tab loss and non-atomic posting remain, and remote CI does not run |

### H.4 Bottom line

**This ERP is not ready for client acceptance.** The code builds, typechecks, lints and passes 962 unit tests. Those facts do not make it acceptable.

Measured against the approved Annex 01 scope:
- 41 % of business rules,
- 25–38 % of journeys (store level only),
- 8 % of frontend requirements

are verified.

**Why it falls short:**
1. **Financial correctness.** Receivables and payables can be collected or paid twice. A received purchase can be voided. A routine FX update can zero prices.
2. **No browser-verified business process.**
3. **Screens implemented but not fully working.** 70 routes are implemented but were not proven functional. One screen is broken. Loading and error states are missing.

**What is genuinely strong:**
- Layout robustness across all 7 widths in both directions
- Bilingual RTL/LTR
- Working create and lifecycle flows in both languages
- A stock ledger that now reconciles

Today's work removed every known P0. **The project is not close to 100 % on any primary dimension.**
