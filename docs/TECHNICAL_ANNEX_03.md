# الملحق رقم (3) — Technical Annex 03

# فجوات التكافؤ مع النظام السابق (Quick Systems) — Legacy Parity Gaps & Differences

> **Document ID:** `TECHNICAL_ANNEX_03`  
> **Status:** **Scope-definition reference** — pending written commercial / client approval before it binds delivery schedule or fee (`CR-ANNEX-03`).  
> **Authority:** Defines **additional** functional requirements found by comparing the client's current desktop program (Quick Systems) with AZZAM MARINE ERP.  
> **Does not replace:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) (Annex 01) or [`TECHNICAL_ANNEX_02.md`](./TECHNICAL_ANNEX_02.md) (Annex 02). Both stay unchanged.  
> **Architecture in force:** Frontend-only Next.js + browser persistence, unless an approved Change Request changes it.  
> **Traceability prefix:** `TA3-*` (never collides with `TA-*` / `TA2-*`).  
> **Related:** [`PROJECT_COMPLIANCE_RULES.md`](./PROJECT_COMPLIANCE_RULES.md) · [`REQUIREMENTS_TRACEABILITY.md`](./REQUIREMENTS_TRACEABILITY.md) · [`change-requests/CR-ANNEX-03.md`](./change-requests/CR-ANNEX-03.md)

---

## 0. Document control

| Field | Value |
|-------|-------|
| Project | AZZAM MARINE ERP |
| Annex | Technical Annex 03 |
| Created | 2026-12-12 |
| Source | Live walkthrough of the client's Quick Systems program over AnyDesk (2026-12-12): every menu and submenu, plus the Sales Invoice, Add Item, Net Profit and "Income Statement" screens. Opened read-only; nothing was saved. |
| Purpose | Record (a) functions the legacy program has that the ERP lacks, and (b) functions both systems have but that behave differently |
| Supersedes | Nothing. Where an item overlaps an existing CR, this annex references it and does not silently override it |
| Commercial adoption | **Pending** (`CR-ANNEX-03`) |

### 0.1 Relationship to Annex 01 / 02 and existing CRs

| Topic | Rule |
|-------|------|
| Annex 01 / 02 | Keep their authority. Annex 03 adds scope; it does not rewrite them |
| Overlap with Annex 01 | Where a module completes an Annex 01 requirement already listed as PARTIAL (for example net profit, TA-11-03), the Annex 01 ID stays the acceptance anchor and the `TA3-*` ID adds depth |
| `CR-PURCHASE-RETURN-01` | Module 02 below formalizes that CR's scope. The CR's open decisions remain open until answered (see `DEC-TA3-PRT-*`) |
| `CR-HW-01` | Thermal receipt and barcode-label printing (Module 09) depend on it. Browser print output is allowed; claims of device integration are not |
| `CR-FX-MULTI-01` | Module 06 (currency conversion) and Module 12 (multi-currency sell prices) depend on its decision |
| Honesty | Same rules as Annex 02 §0.2: no claim of backend, multi-user, server enforcement or GL that does not exist |

### 0.2 Legacy program inventory (as observed)

| Legacy menu | Items observed |
|-------------|----------------|
| البيانات الأساسية | القائمة (إضافة صنف جديد، مجموعة أصناف القائمة) · العملاء (إضافة عميل، بحث) · الموردين (إضافة مورد، بحث) |
| المعاملات التجارية | فاتورة مبيعات · فاتورة مشتريات · مرتجع مبيعات · مرتجع مشتريات · تحويل أصناف · رصيد افتتاحي · إذن صرف بضاعة · إذن استلام بضاعة · تسوية المخزون · عرض أسعار · جرد المخزن · الأصناف المطلوبة — each with "إضافة" and "تعديل/حذف" |
| المصروفات | إضافة مصروف · تعديل/حذف · أنواع المصروفات |
| النقدية | سداد عميل · خصم مسموح به · سداد مورد · خصم مكتسب · توريد · صرف · تحصيل شيك · سداد شيك · قائمة الدخل · تحويل عملة |
| التقارير | صافي الربح · كارت الصنف · كشف المبيعات (إجمالي / تفصيلي) · كشف المشتريات (إجمالي / تفصيلي) · كشف مبيعات الأصناف · حركة اليومية · المصروفات · كشف حساب الموردين · كشف حساب العملاء · كشف حساب الخزينة · بحث في المخزن · الأصناف المنتهية |
| اعداد البرنامج | الخزائن العامة · البنوك · الشركاء · البائع · المخازن · مسمى وظيفي · المستخدمون · سعر العملة · الوحدة |
| طباعة الباركود | طباعة باركود حراري |

Screens observed in detail:

- **فاتورة مبيعات:** invoice number with previous/next navigation · customer · warehouse · treasury · operation type (نقدي/آجل) · seller (البائع) · barcode-first line entry · currency per line · invoice discount · total before/after discount · **paid / remaining at invoice time** · print receipt / preview before print · shortcut keys F1–F9 (close, search item, discount, sales return, barcode field, reprint last receipt, delete line, sub sales invoice, reprint receipt) · "سداد عميل" button.
- **إضافة صنف:** item number · barcode toggle · code · Arabic name · English name · group · item type · unit · active flag · sell price · reorder limit. The item list shows sell prices in **EUR, USD, EGP, GBP and Lira** side by side.
- **كشف صافي الربح:** filters warehouse, group, seller, date range · totals: gross profit, expenses, **net profit** · print.
- **قائمة الدخل:** not an income statement. It is a **net-worth snapshot**: total inventory + total treasury + total customers (receivable) − total suppliers (payable) = one figure, saved with notes.

---

## 1. Scope of Technical Annex 03

### 1.1 New capabilities (missing in the ERP)

| # | Module | Trace prefix | Legacy source | Depends on |
|---|--------|--------------|---------------|------------|
| 01 | Operating expenses & expense types | `TA3-EXP-*` | المصروفات · تقرير المصروفات · صافي الربح | Completes TA-11-03 net profit |
| 02 | Purchase returns to supplier | `TA3-PRT-*` | مرتجع مشتريات | `CR-PURCHASE-RETURN-01` decisions |
| 03 | Settlement discounts (allowed / earned) | `TA3-SDS-*` | خصم مسموح به · خصم مكتسب | AR / AP balances |
| 04 | General treasury deposit / withdrawal | `TA3-GTM-*` | توريد · صرف | Cashboxes, banks, cash flow |
| 05 | Cheques (receivable / payable) | `TA3-CHQ-*` | تحصيل شيك · سداد شيك | Receipts / payments, banks |
| 06 | Treasury transfer & currency conversion | `TA3-TFX-*` | تحويل عملة | `CR-FX-MULTI-01`, TA2-CFM-04 |
| 07 | Salespeople & job titles | `TA3-SLP-*` | البائع · مسمى وظيفي · seller filter | Sales invoices, reports |
| 08 | Net-worth snapshot | `TA3-NWS-*` | قائمة الدخل (legacy) | Inventory value, treasury, AR, AP |
| 09 | Fast sales entry & printing | `TA3-POS-*` | Sales invoice F-keys, receipt, barcode labels | `CR-HW-01` for devices |
| 10 | Daily journal report | `TA3-DJR-*` | حركة اليومية | All posted documents |

### 1.2 Different behaviour (both systems have it)

Recorded in §12. Each row says whether the ERP should **adopt**, **retain** its own behaviour, or **await a decision**.

---

## 2. MODULE 01 — Operating Expenses & Expense Types — `TA3-EXP`

**Purpose:** Record company operating expenses (rent, salaries, utilities, maintenance, …) paid from a cashbox or bank account, so net profit (Annex 01 § تقارير الأرباح "صافي الربح وفق البيانات المسجلة بالنظام") can be computed.

| ID | Requirement |
|----|-------------|
| TA3-EXP-01 | Expense types master: bilingual name (EN/AR), active flag; add / edit / deactivate (no hard delete once used) |
| TA3-EXP-02 | Expense voucher: number (auto), date, expense type, amount, currency (USD / EGP under current FX policy), funding (cashbox or bank account), payee (optional free text), notes |
| TA3-EXP-03 | Lifecycle draft → posted → void. Posting debits the chosen cashbox / bank; void reverses once. Posted vouchers are not edited (void and re-issue) |
| TA3-EXP-04 | Posting is refused when the treasury balance is insufficient or its currency differs from the voucher |
| TA3-EXP-05 | Treasury movements from expenses are classified as **operating expense** outflows in cash flow (TA2-CFM-02-02), never as transfers or partner withdrawals |
| TA3-EXP-06 | Expenses list (dense list rules: date range, import / export, filters by type, funding, status) and expense detail page by stable ID |
| TA3-EXP-07 | Expenses report: totals by type and by period, per currency |
| TA3-EXP-08 | Company-level **net profit = gross profit − posted operating expenses** for the period and currency, shown only when gross profit is available; otherwise N/A. Per-item / per-customer net stays governed by TA2-PFI-02-05 |
| TA3-EXP-09 | Every create / post / void writes activity with user + ISO datetime |

**Architecture:** Frontend-compatible (browser-local). Not a GL; no accruals or prepaid expenses.

**Acceptance:** posting an expense of 100 EGP from a cashbox with 500 EGP leaves 400; voiding returns 500; the period's net profit drops by exactly 100 EGP when gross profit is available in EGP.

---

## 3. MODULE 02 — Purchase Returns to Supplier — `TA3-PRT`

**Purpose:** Return received goods to a supplier with stock and supplier-balance effect. Formalizes `CR-PURCHASE-RETURN-01`.

| ID | Requirement |
|----|-------------|
| TA3-PRT-01 | Purchase return document linked to a **posted purchase invoice**; number, date, warehouse, lines (item, qty, unit cost from the invoice line), reason, notes |
| TA3-PRT-02 | Returnable qty per line ≤ invoiced qty − qty already returned on posted returns; ≤ on-hand stock in the chosen warehouse |
| TA3-PRT-03 | Posting issues stock (`referenceType: purchase-return`, stable operation id) and reduces what is owed to the supplier |
| TA3-PRT-04 | Supplier effect per `DEC-TA3-PRT-AP` (default pending decision: credit against the linked invoice's outstanding, then supplier credit balance; no cash refund flow) |
| TA3-PRT-05 | Void reverses stock and supplier effect once |
| TA3-PRT-06 | List (dense list rules) + detail page by stable ID; shown in supplier history and purchasing reports (net purchases) |
| TA3-PRT-07 | Activity log with user + ISO datetime |

**Decisions:** `DEC-TA3-PRT-AP` (AP credit vs cash refund vs credit note) · `DEC-TA3-PRT-PI` (return only against a posted invoice — default yes) · `DEC-TA3-PRT-LC` (landed-cost reversal when the item's cost came from an approved import cost sheet — default: return at invoice line cost, landed cost not reversed, flagged on the document).

---

## 4. MODULE 03 — Settlement Discounts — `TA3-SDS`

| ID | Requirement |
|----|-------------|
| TA3-SDS-01 | **Discount allowed** (خصم مسموح به): reduces a customer's balance without cash movement |
| TA3-SDS-02 | **Discount earned** (خصم مكتسب): reduces what the company owes a supplier without cash movement |
| TA3-SDS-03 | Numbered voucher, optional invoice link (cap = effective outstanding), draft → posted → void |
| TA3-SDS-04 | Appears in customer / supplier statements and aging; discount allowed reduces net profit, discount earned increases it (`DEC-TA3-SDS-PL`) |

---

## 5. MODULE 04 — General Treasury Deposit / Withdrawal — `TA3-GTM`

| ID | Requirement |
|----|-------------|
| TA3-GTM-01 | **توريد:** money in to a cashbox / bank not tied to a customer (e.g. owner top-up, misc income) with a mandatory classification |
| TA3-GTM-02 | **صرف:** money out not tied to a supplier and not an operating expense, with classification |
| TA3-GTM-03 | Classifications must not duplicate partner contributions / withdrawals (TA2-PIC) or expenses (TA3-EXP); cash-flow class shown on each movement |

---

## 6. MODULE 05 — Cheques — `TA3-CHQ`

| ID | Requirement |
|----|-------------|
| TA3-CHQ-01 | Cheque register: number, bank, drawer / payee, amount, currency, issue date, due date, party |
| TA3-CHQ-02 | Received cheques: received → deposited → collected / bounced; collection moves money into the bank, bounce restores the customer balance |
| TA3-CHQ-03 | Issued cheques: issued → cleared / cancelled; clearing debits the bank |
| TA3-CHQ-04 | Due-date list and alert for cheques due within N days |

**Architecture:** Frontend-compatible tracking only; no bank integration.

---

## 7. MODULE 06 — Treasury Transfer & Currency Conversion — `TA3-TFX`

| ID | Requirement |
|----|-------------|
| TA3-TFX-01 | Transfer between cashboxes and between cashbox ↔ bank (same currency) |
| TA3-TFX-02 | Currency conversion USD ↔ EGP between two treasury accounts using an entered rate, with both amounts stored |
| TA3-TFX-03 | Classified as transfer (TA2-CFM-04); FX difference policy per `DEC-TA3-TFX-FXD` |

---

## 8. MODULE 07 — Salespeople & Job Titles — `TA3-SLP`

| ID | Requirement |
|----|-------------|
| TA3-SLP-01 | Salespeople master (name EN/AR, job title, active) |
| TA3-SLP-02 | Job titles master |
| TA3-SLP-03 | Optional salesperson on quotations and sales invoices ("without salesperson" allowed) |
| TA3-SLP-04 | Sales and profit reports filterable by salesperson |
| TA3-SLP-05 | Commission is **out of scope** unless separately requested |

---

## 9. MODULE 08 — Net-Worth Snapshot — `TA3-NWS`

| ID | Requirement |
|----|-------------|
| TA3-NWS-01 | Compute at a moment: inventory value (current cost basis, coverage % shown) + cashboxes + banks + customer receivables − supplier payables, per currency |
| TA3-NWS-02 | Save the snapshot with notes, user and datetime; list of saved snapshots |
| TA3-NWS-03 | Must be labelled "net-worth snapshot", **not** "income statement" (the legacy name is misleading) |

---

## 10. MODULE 09 — Fast Sales Entry & Printing — `TA3-POS`

| ID | Requirement |
|----|-------------|
| TA3-POS-01 | Barcode-first line entry in the sales invoice (scan or type → line added, qty 1, repeat scan increments) |
| TA3-POS-02 | Keyboard shortcuts in the invoice popup (search item, discount, delete line, save, new, print) — documented in the UI |
| TA3-POS-03 | Compact receipt print layout (80 mm) via browser print; reprint last receipt; preview before print option |
| TA3-POS-04 | Barcode label print layout via browser print |
| TA3-POS-05 | Direct device integration stays under `CR-HW-01` |

---

## 11. MODULE 10 — Daily Journal Report — `TA3-DJR`

| ID | Requirement |
|----|-------------|
| TA3-DJR-01 | One report listing every posted document of a day / range (sales, purchases, returns, receipts, payments, expenses, transfers, stock operations) with amount, currency, user and time |
| TA3-DJR-02 | Totals by document type; drill-down to each record by stable ID |

---

## 12. Differences (both systems have the function)

| # | Area | Legacy behaviour | ERP behaviour | Ruling |
|---|------|------------------|---------------|--------|
| D-01 | Editing posted documents | "تعديل/حذف" on every transaction | Posted documents are append-only; void and re-issue | **Retain ERP** (audit integrity) |
| D-02 | Partial payment at invoice | Invoice holds paid + remaining | Cash / credit / bank transfer; partial collection via a receipt after posting | **Await decision** `DEC-TA3-D02` |
| D-03 | Currencies | EUR, USD, EGP, GBP, Lira sell prices per item; currency per invoice line | USD / EGP; one currency per document | **Await** `CR-FX-MULTI-01` |
| D-04 | Goods issue / receipt permits | Numbered "إذن صرف" / "إذن استلام" documents | Stock issue / receive operations in `/stock-adjustments`; goods receipt linked to PO | **Await decision** `DEC-TA3-D04` (numbered printable permit or keep operations) |
| D-05 | Opening balance | Separate "رصيد افتتاحي" transaction | `/stock-adjustments?mode=opening` + fiscal-year opening balances (TA2-FYC) | **Retain ERP** |
| D-06 | Item master | Item type, active flag, reorder limit, single sell price per currency | Annex 01 §3.1 fields incl. OEM / part number / engine link / min stock / status | **Retain ERP**; add "item type" only if requested |
| D-07 | "Income statement" | Net-worth snapshot (§9) | Profit reports; no snapshot | **Adopt** as Module 08 under the correct name |
| D-08 | Net profit | Gross profit − expenses, filter by warehouse / group / seller | Gross profit only; net N/A | **Adopt** via Module 01 (+ seller filter from Module 07) |
| D-09 | Required items | "الأصناف المطلوبة" document list | `/low-stock` from min stock | **Retain ERP** |
| D-10 | Users | Users + job titles | Users + roles (RBAC per Annex 01) | **Retain ERP**; job titles via Module 07 |
| D-11 | Sub sales invoice (F8) | "فاتورة مبيعات فرعية" | None | **Await decision** `DEC-TA3-D11` (meaning to be confirmed with the client) |

---

## 13. Architecture capability matrix

| Module | Classification |
|--------|----------------|
| 01 Expenses | Frontend-compatible |
| 02 Purchase returns | Frontend-compatible; awaiting `DEC-TA3-PRT-*` for AP policy |
| 03 Settlement discounts | Frontend-compatible; awaiting `DEC-TA3-SDS-PL` |
| 04 General treasury movements | Frontend-compatible |
| 05 Cheques | Frontend-compatible (tracking only) |
| 06 Transfer & conversion | Partially (conversion awaits `CR-FX-MULTI-01`) |
| 07 Salespeople | Frontend-compatible |
| 08 Net-worth snapshot | Partially (inventory value = estimate until `DEC-TA2-COST-01`) |
| 09 Fast sales & printing | Partially (browser print only; devices → `CR-HW-01`) |
| 10 Daily journal | Frontend-compatible |

---

## 14. Decision register (Annex 03)

| ID | Question | Default until answered |
|----|----------|------------------------|
| DEC-TA3-PRT-AP | Supplier effect of a purchase return | Credit linked invoice outstanding, then supplier credit balance; no cash refund |
| DEC-TA3-PRT-PI | Return only against a posted purchase invoice? | Yes |
| DEC-TA3-PRT-LC | Landed-cost reversal on return | Return at invoice line cost; flag landed-cost items |
| DEC-TA3-SDS-PL | P&L treatment of settlement discounts | Allowed reduces, earned increases net profit |
| DEC-TA3-TFX-FXD | FX difference on conversion | Store both amounts; no FX gain/loss posting |
| DEC-TA3-D02 | Partial payment on the invoice itself | Keep receipt-after-posting |
| DEC-TA3-D04 | Numbered goods issue / receipt permits | Keep stock operations |
| DEC-TA3-D11 | Meaning of "sub sales invoice" | Observed 2026-12-13: same invoice and numbering, receipt without the company header, always printed. Built as a flag; report exclusion not confirmed (see traceability) |
