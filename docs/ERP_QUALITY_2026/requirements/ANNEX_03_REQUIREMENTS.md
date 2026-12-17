# Annex 03 Requirements Map  — `TA3-*`

> **Draft working file.** Source: [`docs/TECHNICAL_ANNEX_03.md`](../../TECHNICAL_ANNEX_03.md) (read in full, 255 lines). Status values below are **quoted from** [`docs/REQUIREMENTS_TRACEABILITY.md`](../../REQUIREMENTS_TRACEABILITY.md) §9 (lines 1024–1041) and are never upgraded here. The compliance matrix [`docs/TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md`](../../TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md) has **no `TA3-*` rows**; it only cites TA3 inside TA-11-03 (row 448) and TA-11-06 (row 451).
> Code evidence was found by grep over `src/lib`, `src/components`, `src/app/(erp)`, `src/config` on 2026-12-12. "Evidence" lists files, not verification; this file does not mark anything VERIFIED.
> Architecture in force: frontend-only, browser localStorage. Anything needing server enforcement, multi-user consistency, a GL or device integration is marked `BACKEND_DEPENDENCY`.

---

## A. Adoption / approval status

- Annex header: *"Scope-definition reference — pending written commercial / client approval"* (`CR-ANNEX-03`); §0 "Commercial adoption: **Pending**".
- [`change-requests/CR-ANNEX-03.md`](../../change-requests/CR-ANNEX-03.md) line 3: "PENDING WRITTEN CLIENT APPROVAL"; checklist "Client written approval (scope / schedule / fee)" unchecked.
- Traceability line 5: "FE start authorized by project owner 2026-12-12 for Modules 01–02 only; commercial binding of CR-ANNEX-03 PENDING."
- Net: Annex 03 is **not commercially adopted**. Only Modules 01 (Expenses) and 02 (Purchase returns) have owner FE-start authorization. Modules 03–10 are "Pending" authorization in traceability.

## B. Supplier purchase returns — scope finding and CONFLICT (not resolved here)

**Annex 03 covers purchase returns.** §1.1 row 02 "Purchase returns to supplier — `TA3-PRT-*` … Depends on `CR-PURCHASE-RETURN-01` decisions"; §0.1: "`CR-PURCHASE-RETURN-01` — Module 02 below formalizes that CR's scope. The CR's open decisions remain open until answered (see `DEC-TA3-PRT-*`)"; §3 Purpose: "Formalizes `CR-PURCHASE-RETURN-01`."

**CONFLICT — older documents still classify supplier returns as OUT_OF_ANNEX / pending CR:**

| Side | Reference | Statement |
|------|-----------|-----------|
| In scope (Annex 03) | `docs/TECHNICAL_ANNEX_03.md` §0.1, §1.1 #02, §3 (`TA3-PRT-01…07`), §14 `DEC-TA3-PRT-*` | Module 02 formalizes CR-PURCHASE-RETURN-01 |
| In scope (traceability) | `docs/REQUIREMENTS_TRACEABILITY.md` line 1032 | `TA3-PRT-01…07` "PARTIALLY_IMPLEMENTED (FE)", "FE authorized 2026-12-12" |
| CR status | `docs/change-requests/CR-PURCHASE-RETURN-01.md` line 3 | "SUPERSEDED BY CR-ANNEX-03 Module 02 … FE start authorized by project owner 2026-12-12"; but line 5 still says purchase-to-supplier returns "are **not** specified in Technical Annex 01 §9.3 or Annex 02" |
| Out of scope (remediation register) | `docs/REMEDIATION_2026/MASTER_DEFECT_REGISTER.md` line 32 (NEW-B03: "Purchase returns are not covered (separate module, CR-PURCHASE-RETURN-01)") and line 105 (lists CR-PURCHASE-RETURN-01 under "Pending client decisions") | Treats it as a pending/separate CR |
| Out of scope (older QA docs) | `docs/PURCHASE_RETURN_INVENTORY_INTEGRATION_REPORT.md` line 8 ("**OUT_OF_ANNEX.** Technical Annex 01 and Technical Annex 02 do not define…"; line 40 "Do not implement stock or AP effects without signed policy"); `docs/CROSS_MODULE_REQUIREMENTS_MATRIX.md` line 11; `docs/CROSS_MODULE_INTEGRATION_AUDIT.md` lines 16, 28; `docs/MASTER_BUSINESS_QA_REQUIREMENTS_MATRIX.md` line 40; `docs/FINAL_SYSTEM_ACCEPTANCE_REPORT.md` lines 18, 68; `docs/ERP_END_TO_END_INTEGRATION_UX_AUDIT.md` lines 76, 223 (`/purchase-returns` 404); `docs/AUTONOMOUS_E2E_QA_FINAL_REPORT.md` lines 71, 81; `docs/BROWSER_BUSINESS_E2E_ACCEPTANCE_MATRIX.md` line 54 | OUT_OF_ANNEX, route expected 404 |

Additional tension: CR-PURCHASE-RETURN-01 §3 proposed returns "linked to GR (and optionally PI)" with qty ≤ received − returned; Annex 03 `TA3-PRT-01/02` links to a **posted purchase invoice** with qty ≤ invoiced − returned. The route `/purchase-returns` now exists, so older "404 expected" evidence is stale.

`AMBIGUOUS:` Annex 03 itself is commercially pending, so "in annex" here means "in a pending annex with owner FE authorization", not contractually bound scope. Resolution belongs to the project owner/client.

---

## C. Requirement map

Field legend per requirement: **Phrase** (≤12 words from annex) · **Actions** · **Rules/fields/calcs** · **States** · **Acceptance** · **Decisions** · **Evidence**. Module-level fields (objective, routes, upstream, downstream, reports, permissions, traceability status) are given once per module.

### Module 01 — Operating Expenses & Expense Types (`TA3-EXP`)

- **Objective:** record operating expenses paid from cashbox/bank so company net profit (Annex 01 TA-11-03) can be computed.
- **Routes/screens:** `/expenses` (`src/app/(erp)/expenses/page.tsx` → `src/components/expenses/expenses-workspace.tsx`), `/expenses/[id]` (`expense-details.tsx`), dialogs `expense-form-dialog.tsx`, `expense-types-dialog.tsx`. Nav: `src/config/navigation.ts` line ~339, permission `finance.expenses.view`.
- **Upstream:** cashboxes (`cashboxes-store.ts`), bank accounts (`bank-accounts-store.ts`), FX policy, gross profit (`profit-reports-hub.ts`).
- **Downstream:** treasury balances (movement `referenceType: "expense"`), cash flow class `operating_expense` (`financial-reports-hub.ts` line 80, `finance-hub.ts` lines 79/434), company net profit, activity log.
- **Reports:** expenses by type/period (workspace "by type" panel), profit reports net profit.
- **Permissions/approval:** view permission `finance.expenses.view` (demo persona `src/lib/settings/demo-persona-store.ts`). No approval workflow in annex. Server-enforced authz → `BACKEND_DEPENDENCY`.
- **Traceability status (line 1031):** "IMPLEMENTED (FE)" — "FE authorized 2026-12-12"; "Browser-local, not a GL". Compliance matrix TA-11-03: "PARTIAL".

| ID | Phrase | Actions | Rules / fields / calcs | States | Acceptance | Decisions | Evidence |
|----|--------|---------|------------------------|--------|-----------|-----------|----------|
| TA3-EXP-01 | "Expense types master: bilingual name (EN/AR), active flag" | add / edit / deactivate type | No hard delete once used | active / inactive | Used type cannot be deleted | — | `expenses-store.ts` `createExpenseType`, `updateExpenseType`, `expenseTypeUsage`; `expense-types-dialog.tsx`; form filters `t.active` |
| TA3-EXP-02 | "Expense voucher: number (auto), date, expense type, amount, currency" | create / edit draft voucher | Fields: auto number, date, type, amount, currency USD/EGP, funding cashbox or bank, payee (optional), notes | — | Voucher saved with all fields | `AMBIGUOUS:` "under current FX policy" — depends on CR-FX-MULTI-01 | `createExpense`, `updateExpenseDraft`, `expense-form-dialog.tsx`, `src/types/expense.ts` |
| TA3-EXP-03 | "Lifecycle draft → posted → void" | post, void, delete draft | Post debits treasury; void reverses once; posted not edited | draft → posted → void; draft deletable | 100 EGP from 500 cashbox → 400; void → 500 | — | `postExpense`, `voidExpense`, `deleteExpenseDraft` (status guards `not-draft`, `voided`, `not-posted`) |
| TA3-EXP-04 | "Posting is refused when treasury balance is insufficient" | post | Refuse on shortfall or currency mismatch | stays draft | Insufficient/mismatch → error | — | `expenseTreasuryBalance`, `expenseFundingShortfall` (also refuses inactive treasury); form filters accounts by currency |
| TA3-EXP-05 | "classified as operating expense outflows in cash flow" | — | Never transfer / partner withdrawal (TA2-CFM-02-02) | — | Cash-flow report shows class operating expense | — | `financial-reports-hub.ts` line 80; `finance-hub.ts` line 79 |
| TA3-EXP-06 | "Expenses list (dense list rules … ) and expense detail page" | filter, date range, export, import, open record by ID | Filters type, funding, status; date range; import/export | — | List + detail by stable ID | Observation: no Import control found in `expenses-workspace.tsx` by grep (dense-list rule 15a requires Import). Not a status change — flag for verification | `expenses-workspace.tsx` (`DateRangeFilter`, `RecordTableRow`/`RecordCardLink`, `exportExpensesCsv`); `/expenses/[id]` |
| TA3-EXP-07 | "Expenses report: totals by type and by period, per currency" | view report | Totals by type, period, currency | — | Totals reconcile to posted vouchers | `AMBIGUOUS:` whether a separate report route is required vs the in-list panel | `expenses-workspace.tsx` `byTypeMap`, `CurrencySwitch`; `postedExpensesTotal` |
| TA3-EXP-08 | "net profit = gross profit − posted operating expenses" | view profit | Company level, per period + currency; N/A when GP unavailable; per-item/customer net governed by TA2-PFI-02-05 | — | Net drops by exactly 100 EGP after posting 100 EGP | — | `profit-reports-hub.ts` (`netProfitStatus`, `buildProfitReport().net`); `profit-reports-hub.test.ts` |
| TA3-EXP-09 | "Every create / post / void writes activity" | — | User + ISO datetime (frontend-local, not server audit) | — | Activity entries per action | Server audit → `BACKEND_DEPENDENCY` | `expenses-store.ts` `log(...)` → `logClientActivity` (lines 235, 358, 391, 408, 498) |

### Module 02 — Purchase Returns to Supplier (`TA3-PRT`)

- **Objective:** return received goods to a supplier with stock and supplier-balance effect (formalizes CR-PURCHASE-RETURN-01). See conflict in §B.
- **Routes/screens:** `/purchase-returns` (`purchase-returns-workspace.tsx`), `/purchase-returns/[id]` (`purchase-return-details.tsx`), `purchase-return-form-dialog.tsx`. Nav permission `purchasing.returns.view`.
- **Upstream:** posted purchase invoices (`purchase-invoices-store.ts`), on-hand stock per warehouse, item landed cost (`lastLandedCostUsd`).
- **Downstream:** stock issue (`purchase-return` reference), PI outstanding / supplier credit, AP aging (`accounts-payable.ts`), supplier statements/history (`suppliers-hub.ts`, `party-accounts-workspace.tsx`), purchasing reports net purchases (`purchasing-reports-hub.ts`), PI details (`purchase-invoice-details-view.tsx`), PI void blocked.
- **Reports:** purchasing reports hub (net of returns by return date, TA-11-06).
- **Permissions/approval:** `purchasing.returns.view`; no approval workflow in annex.
- **Traceability status (line 1032):** "PARTIALLY_IMPLEMENTED (FE)" — "Defaults of `DEC-TA3-PRT-*` still awaiting approval".

| ID | Phrase | Actions | Rules / fields / calcs | States | Acceptance | Decisions | Evidence |
|----|--------|---------|------------------------|--------|-----------|-----------|----------|
| TA3-PRT-01 | "Purchase return document linked to a posted purchase invoice" | create / edit draft | Number, date, warehouse, lines (item, qty, unit cost from PI line), reason, notes | draft | Return created only from posted PI | DEC-TA3-PRT-PI (default yes) | `createPurchaseReturn`, `updatePurchaseReturnDraft`, `deletePurchaseReturnDraft` |
| TA3-PRT-02 | "Returnable qty per line ≤ invoiced qty − already returned" | enter qty | ≤ invoiced − returned on posted returns; ≤ on-hand in warehouse | — | Over-qty refused | — | `returnedQtyForInvoiceLine`, `returnableQty`, `purchaseReturnStockShortfalls` |
| TA3-PRT-03 | "Posting issues stock … and reduces what is owed" | post | Stock issue `referenceType: purchase-return`, stable operation id | draft → posted | Stock and AP reduced | — | `postPurchaseReturn`; `purchase-returns-store.test.ts` |
| TA3-PRT-04 | "Supplier effect per DEC-TA3-PRT-AP" | — | Default: credit linked PI outstanding, then supplier credit; no cash refund | — | PI 200 − return 60 → remaining 140 (traceability demo) | DEC-TA3-PRT-AP open | `postedPurchaseReturnCredits`; `accounts-payable.ts`; `purchase-invoices-store.ts` |
| TA3-PRT-05 | "Void reverses stock and supplier effect once" | void | Idempotent reversal | posted → void | Void restores stock + AP once | — | `voidPurchaseReturn` |
| TA3-PRT-06 | "List … detail page by stable ID; shown in supplier history" | list, filter, export, import (honest unavailable), open by ID | Net purchases in purchasing reports | — | Supplier history + net purchases reflect returns | — | `purchase-returns-workspace.tsx` (Import → `prt.importUnavailable`, `exportPurchaseReturnsCsv`); `suppliers-hub.ts` line 28; `purchasing-reports-hub.ts`; `purchasing-reports-hub.test.ts` |
| TA3-PRT-07 | "Activity log with user + ISO datetime" | — | Frontend-local | — | Activity per action | Server audit → `BACKEND_DEPENDENCY` | `purchase-returns-store.ts` `logClientActivity` (line 281) |

Decision note: DEC-TA3-PRT-LC default implemented as flag (`landedCostFlag`, `hasLandedCost`, lines 10–11, 223, 272). Remediation register FE-04 (line 93) notes `purchase-returns-workspace.tsx` was exempted from the disabled-reason fix — follow-up.

### Module 03 — Settlement Discounts (`TA3-SDS`)

- **Objective:** reduce customer / supplier balances without cash movement (legacy خصم مسموح به / خصم مكتسب).
- **Routes:** none found. **Upstream:** AR (`customer-ar.ts`), AP (`accounts-payable.ts`), posted invoices. **Downstream:** customer/supplier statements, aging, net profit. **Reports:** statements, aging, profit. **Permissions:** none defined.
- **Traceability status (line 1033):** "NOT_IMPLEMENTED" — "Pending"; `DEC-TA3-SDS-PL`.
- **Evidence:** none. (grep "settlement" hits are invoice settlement vouchers in `receipts-payments-store.ts`, not settlement discounts.)

| ID | Phrase | Actions | Rules / fields / calcs | States | Acceptance | Decisions |
|----|--------|---------|------------------------|--------|-----------|-----------|
| TA3-SDS-01 | "Discount allowed: reduces a customer's balance without cash movement" | issue voucher | Customer balance − amount; no treasury movement | per SDS-03 | Customer balance drops, treasury unchanged | DEC-TA3-SDS-PL |
| TA3-SDS-02 | "Discount earned: reduces what the company owes a supplier" | issue voucher | Supplier payable − amount; no treasury movement | per SDS-03 | Payable drops, treasury unchanged | DEC-TA3-SDS-PL |
| TA3-SDS-03 | "Numbered voucher, optional invoice link (cap = effective outstanding)" | create, link invoice, post, void | Cap = effective outstanding of linked invoice | draft → posted → void | Over-cap refused; void reverses | `AMBIGUOUS:` cap when no invoice linked (party balance?) |
| TA3-SDS-04 | "Appears in customer / supplier statements and aging" | view statements | Allowed reduces net profit; earned increases | — | Statements/aging/profit reflect discount | DEC-TA3-SDS-PL open |

### Module 04 — General Treasury Deposit / Withdrawal (`TA3-GTM`)

- **Objective:** misc money in/out of cashbox/bank not tied to parties, expenses or partner capital.
- **Routes:** none dedicated found. Existing related: cashbox/bank openings (`cashboxes-store.ts` `__applyCashboxMovement`, internal), partner contributions/withdrawals (`partners-capital-store.ts`, TA2-PIC). **Downstream:** treasury balances, cash flow class. **Permissions:** none defined.
- **Traceability status (line 1034):** "NOT_IMPLEMENTED" — "Pending".

| ID | Phrase | Actions | Rules | States | Acceptance | Decisions |
|----|--------|---------|-------|--------|-----------|-----------|
| TA3-GTM-01 | "توريد: money in … not tied to a customer" | record deposit | Mandatory classification | `AMBIGUOUS:` lifecycle not stated (draft/post/void?) | Treasury balance increases with class | Classification list not defined |
| TA3-GTM-02 | "صرف: money out not tied to a supplier" | record withdrawal | Not an operating expense; classification | `AMBIGUOUS:` as above | Treasury decreases with class | Sufficient-balance rule not stated (`AMBIGUOUS:`) |
| TA3-GTM-03 | "Classifications must not duplicate partner contributions / withdrawals" | — | No overlap with TA2-PIC / TA3-EXP; cash-flow class shown per movement | — | Each movement shows cash-flow class | — |

### Module 05 — Cheques (`TA3-CHQ`)

- **Objective:** track received/issued cheques and their effect on bank and party balances.
- **Routes:** none found. (grep "cheque" only hits `partner-dialogs.tsx`, `partner-details-view.tsx` — partner payment method text, not a register.) **Upstream:** receipts/payments, bank accounts, parties. **Downstream:** bank balance, customer balance (bounce), due-date alerts (`/alerts`). **Permissions:** none defined.
- **Architecture:** "tracking only; no bank integration".
- **Traceability status (line 1035):** "NOT_IMPLEMENTED" — "Pending".

| ID | Phrase | Actions | Rules | States | Acceptance | Decisions |
|----|--------|---------|-------|--------|-----------|-----------|
| TA3-CHQ-01 | "Cheque register: number, bank, drawer / payee, amount, currency" | register cheque | + issue date, due date, party | — | Register lists all fields | — |
| TA3-CHQ-02 | "Received cheques: received → deposited → collected / bounced" | deposit, collect, bounce | Collect → money into bank; bounce restores customer balance | received → deposited → collected \| bounced | Bank +amount on collect; customer balance restored on bounce | `AMBIGUOUS:` whether receipt reduces customer balance at "received" or at "collected" |
| TA3-CHQ-03 | "Issued cheques: issued → cleared / cancelled" | clear, cancel | Clearing debits bank | issued → cleared \| cancelled | Bank −amount on clear | `AMBIGUOUS:` supplier balance effect at issue vs clear not stated |
| TA3-CHQ-04 | "Due-date list and alert for cheques due within N days" | view due list | N configurable | — | Alert shows cheques due ≤ N days | `AMBIGUOUS:` value/owner of N |

### Module 06 — Treasury Transfer & Currency Conversion (`TA3-TFX`)

- **Objective:** move money between treasury accounts; convert USD ↔ EGP.
- **Routes/evidence (partial, related):** bank↔bank same-currency transfer `transferBetweenBankAccounts` in `src/lib/bank-accounts-store.ts` line 362 (TA-10-02-03), surfaced under `/bank-accounts`. No cashbox↔cashbox or cashbox↔bank transfer, and no conversion, found. **Upstream:** cashboxes, banks, exchange rates (`exchange-rates-store.ts`). **Downstream:** treasury balances, cash flow class transfer (TA2-CFM-04). **Permissions:** none defined.
- **Traceability status (line 1036):** "NOT_IMPLEMENTED" — "Bank same-currency transfer exists (TA-10-02-03); conversion awaits CR-FX-MULTI-01".

| ID | Phrase | Actions | Rules | States | Acceptance | Decisions |
|----|--------|---------|-------|--------|-----------|-----------|
| TA3-TFX-01 | "Transfer between cashboxes and between cashbox ↔ bank" | transfer | Same currency | — | Source −X, target +X | — (bank↔bank only exists) |
| TA3-TFX-02 | "Currency conversion USD ↔ EGP … using an entered rate" | convert | Both amounts stored | — | Source −A (cur1), target +B (cur2), rate stored | CR-FX-MULTI-01 |
| TA3-TFX-03 | "Classified as transfer (TA2-CFM-04); FX difference policy" | — | Cash-flow class = transfer | — | Not counted as in/outflow | DEC-TA3-TFX-FXD (default no FX gain/loss) |

### Module 07 — Salespeople & Job Titles (`TA3-SLP`)

- **Objective:** attribute sales to salespeople and filter reports.
- **Routes:** none found (no `salesperson`/`jobTitle` symbols; "seller" hits are best-seller reports). **Upstream:** masters. **Downstream:** quotations (`quotations-store.ts`), sales invoices (`sales-invoices-store.ts`), sales/profit reports. **Permissions:** none defined.
- **Traceability status (line 1037):** "NOT_IMPLEMENTED" — "Pending".

| ID | Phrase | Actions | Rules | Acceptance | Decisions |
|----|--------|---------|-------|-----------|-----------|
| TA3-SLP-01 | "Salespeople master (name EN/AR, job title, active)" | add/edit/deactivate | Bilingual, active flag | Master CRUD | — |
| TA3-SLP-02 | "Job titles master" | add/edit | — | Master CRUD | `AMBIGUOUS:` fields not listed (assume bilingual name) |
| TA3-SLP-03 | "Optional salesperson on quotations and sales invoices" | select on document | "without salesperson" allowed | Saved on doc | `AMBIGUOUS:` carry-over quotation → invoice |
| TA3-SLP-04 | "Sales and profit reports filterable by salesperson" | filter | — | Filter narrows totals | Annex §12 D-08 also wants net-profit filter by seller (`AMBIGUOUS:` net profit is company-level per TA3-EXP-08) |
| TA3-SLP-05 | "Commission is out of scope unless separately requested" | — | Exclusion | No commission built | Any request → Change Request |

### Module 08 — Net-Worth Snapshot (`TA3-NWS`)

- **Objective:** point-in-time net worth (legacy "قائمة الدخل").
- **Routes:** none found. **Upstream:** inventory value (`inventory-stock-store.ts`, cost coverage), cashboxes, banks, AR, AP. **Downstream:** saved snapshot list. **Permissions:** none defined (`AMBIGUOUS:` likely cost-visibility masking TA2-CVP applies).
- **Architecture:** "Partially (inventory value = estimate until `DEC-TA2-COST-01`)".
- **Traceability status (line 1038):** "NOT_IMPLEMENTED" — "Inventory value estimate until `DEC-TA2-COST-01`".

| ID | Phrase | Actions | Rules / calc | Acceptance | Decisions |
|----|--------|---------|--------------|-----------|-----------|
| TA3-NWS-01 | "inventory value … + cashboxes + banks + customer receivables − supplier payables" | compute | Per currency; coverage % shown; current cost basis | Figure = sum per formula | DEC-TA2-COST-01 |
| TA3-NWS-02 | "Save the snapshot with notes, user and datetime" | save, list | Immutable saved record (`AMBIGUOUS:` edit/delete not stated) | Saved list shows user + datetime | — |
| TA3-NWS-03 | "Must be labelled 'net-worth snapshot', not 'income statement'" | — | Naming rule EN/AR | Label check | — |

### Module 09 — Fast Sales Entry & Printing (`TA3-POS`)

- **Objective:** legacy-speed barcode entry, shortcuts, receipt and label printing.
- **Routes/related evidence:** sales invoice popup `src/components/sales/sales-invoice-form-dialog.tsx` (item search keywords include barcode, line 684; Ctrl/Cmd+Enter saves, line 461); camera/scan utilities `src/lib/barcode-scan.ts`, `src/components/ui/barcode-scanner.tsx`; Code128 SVG `src/lib/barcode-code128.ts` used in `src/lib/document-html.ts` (barcode on printed documents); `src/lib/document-print.ts` (`printDocument`, `openDocumentPdf`); device settings `src/components/settings/hardware-hub.tsx` (scanner / invoice printer / label printer config). None implements scan-to-add-line, documented shortcut set, 80 mm receipt layout, reprint-last, or label layout.
- **Upstream:** items/barcodes, sales invoices. **Downstream:** printed output only. **Device integration:** `BACKEND_DEPENDENCY` / CR-HW-01.
- **Traceability status (line 1039):** "NOT_IMPLEMENTED" — "Devices under CR-HW-01".

| ID | Phrase | Actions | Rules | Acceptance | Decisions |
|----|--------|---------|-------|-----------|-----------|
| TA3-POS-01 | "Barcode-first line entry … repeat scan increments" | scan/type barcode | New line qty 1; repeat increments | Scan twice → qty 2 | — |
| TA3-POS-02 | "Keyboard shortcuts in the invoice popup … documented in the UI" | search, discount, delete line, save, new, print | Shortcuts listed in UI | Each shortcut works, help visible | `AMBIGUOUS:` exact key map (legacy F1–F9 vs new) |
| TA3-POS-03 | "Compact receipt print layout (80 mm) via browser print" | print, reprint last, preview | Browser print only | 80 mm layout prints; reprint last works | CR-HW-01 for direct printing |
| TA3-POS-04 | "Barcode label print layout via browser print" | print labels | Browser print | Label sheet prints scannable code | `AMBIGUOUS:` label size/fields |
| TA3-POS-05 | "Direct device integration stays under CR-HW-01" | — | Exclusion | No device claim | CR-HW-01 (`BACKEND_DEPENDENCY`) |

### Module 10 — Daily Journal Report (`TA3-DJR`)

- **Objective:** one report of every posted document per day/range (legacy حركة اليومية).
- **Routes:** none found (`/reports/*` has financial, inventory, profit, profitability-dashboard, purchasing-import, sales). Related but not equivalent: treasury movement report (`src/components/reports/financial/treasury-movement-report-view.tsx`), audit log (`/audit-log`). **Upstream:** all posted documents (sales, purchases, returns, receipts, payments, expenses, transfers, stock ops). **Permissions:** none defined.
- **Traceability status (line 1040):** "NOT_IMPLEMENTED" — "Pending".

| ID | Phrase | Actions | Rules | Acceptance | Decisions |
|----|--------|---------|-------|-----------|-----------|
| TA3-DJR-01 | "One report listing every posted document of a day / range" | filter day/range | Amount, currency, user, time (12-hour) | All posted doc types appear | `AMBIGUOUS:` voided documents shown or not |
| TA3-DJR-02 | "Totals by document type; drill-down to each record by stable ID" | drill down | Totals per type (per currency) | Totals reconcile; row opens record | — |

---

## D. Behaviour differences (§12) — recorded, not requirements

Traceability line 1041: `TA3-D-01…11` "RECORDED". Rulings: D-01 Retain ERP (no editing posted) · D-02 Await `DEC-TA3-D02` (partial payment on invoice) · D-03 Await `CR-FX-MULTI-01` (5 currencies, per-line currency) · D-04 Await `DEC-TA3-D04` (numbered issue/receipt permits) · D-05 Retain ERP (opening balance) · D-06 Retain ERP (item master; "item type" only if requested) · D-07 Adopt → Module 08 · D-08 Adopt → Module 01 (+ seller filter Module 07) · D-09 Retain ERP (`/low-stock`) · D-10 Retain ERP (RBAC; job titles via Module 07) · D-11 Await `DEC-TA3-D11` ("sub sales invoice", meaning unknown — `AMBIGUOUS:`).

## E. Open decisions (§14)

`DEC-TA3-PRT-AP`, `DEC-TA3-PRT-PI`, `DEC-TA3-PRT-LC` (defaults implemented in FE, awaiting approval) · `DEC-TA3-SDS-PL` · `DEC-TA3-TFX-FXD` · `DEC-TA3-D02` · `DEC-TA3-D04` · `DEC-TA3-D11`. Cross-CRs: `CR-ANNEX-03` (commercial), `CR-FX-MULTI-01`, `CR-HW-01`, `DEC-TA2-COST-01`.

## F. Cross-cutting BACKEND_DEPENDENCY

All modules: server-side authorization, multi-user consistency, server audit trail, GL posting (annex explicitly says "Not a GL"). Module 09 devices (CR-HW-01). Module 05 bank integration excluded by annex.

## G. Summary counts

- Requirements: **45** (EXP 9, PRT 7, SDS 4, GTM 3, CHQ 4, TFX 3, SLP 5, NWS 3, POS 5, DJR 2) + 11 recorded differences + 8 decisions.
- Implementation found: EXP-01…09 (traceability "IMPLEMENTED (FE)"), PRT-01…07 ("PARTIALLY_IMPLEMENTED (FE)").
- Related-but-not-satisfying code only: TFX-01 (bank↔bank transfer), POS-01/03/04 (barcode/print utilities).
- No implementation found: SDS-01…04, GTM-01…03, CHQ-01…04, TFX-01 (cashbox legs), TFX-02, TFX-03, SLP-01…05, NWS-01…03, POS-01…05, DJR-01…02 (29 requirements).
