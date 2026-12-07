# Accounting & Finance — Technical Annex Compliance Audit

**Date:** 2026-12-05  
**Authority:** Arabic [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) §2.4, §9.3, §10, §11  
**Architecture:** Frontend-only browser persistence — **not** server GL / ACID / multi-user audit  
**Chrome context:** isolated `azzam-chrome-qa` @ `http://localhost:3000` (v0.5.0)  
**Companion:** [`ACCOUNTING_FINANCE_CHROME_E2E_REPORT.md`](./ACCOUNTING_FINANCE_CHROME_E2E_REPORT.md) · [`ACCOUNTING_FINANCE_RECONCILIATION_REPORT.md`](./ACCOUNTING_FINANCE_RECONCILIATION_REPORT.md)

---

## 1. Annex requirements extracted (original Arabic)

### §2.4 قسم الحسابات

- تسجيل المقبوضات والمدفوعات  
- إدارة الصندوق والحسابات البنكية  
- متابعة أرصدة العملاء والموردين  
- كشوف الحساب وأعمار الديون  
- استخراج التقارير المالية  

### §10.1 الصندوق

- الحركة النقدية اليومية · المقبوضات · المدفوعات · الرصيد الحالي · كشف حركة الصندوق  

### §10.2 البنوك

- إدارة الحسابات · تسجيل الحركات · متابعة الأرصدة · التحويلات · كشوف الحساب  

### §10.3 حسابات العملاء

- الأرصدة · المدفوعات · المستحقات · أعمار الديون · كشوف الحساب  

### §10.4 حسابات الموردين

- الأرصدة · المدفوعات · المستحقات · أعمار الديون · كشوف الحساب  

### §11 التقارير المالية

- كشف حساب العميل / المورد · حركة الصندوق / البنوك · أعمار الديون  

### §9.3 مرتجعات المبيعات (financial effect)

- مرتجع مرتبط بفاتورة بيع → أثر على المخزون وأرصدة العميل (ائتمان)  

### Explicitly NOT in Annex §10

| Topic | Classification |
| --- | --- |
| Chart of Accounts / GL / Journal entries / fiscal periods / formal FS | **OUT_OF_SCOPE** |
| Cross-currency bank FX conversion | **OUT_OF_SCOPE** (same-currency transfers only) |
| Customer credit **cash refund** workflow | **OUT_OF_SCOPE** (surplus retained/displayed; §10.3 interpretation) |
| Server ACID / multi-user durable audit | **BLOCKED** (FE-only architecture) |

---

## 2. Source-of-truth map (verified in code)

| Domain | Authoritative source | Notes |
| --- | --- | --- |
| Cashbox balances | `cashboxes-store` | Opening + `__applyCashboxMovement` on post |
| Bank balances | `bank-accounts-store` | Opening + movements + `transferBetweenBankAccounts` |
| Customer AR / surplus | `customer-ar` / `finance-balances` | Posted credit SI − returns − posted receipts |
| Supplier AP | `accounts-payable` (`listApAgingRows`) | PI total − dated linked payments − FIFO unallocated |
| Inventory | `inventory-stock-store` / warehouse-stock | SI issue / GR receive / returns |
| Reports | `finance-reports` selectors | Same stores — no second engine |
| Vouchers | `receipts-payments-store` (`postReceiptPayment`) | Draft ≠ balances; party-first post |

Legacy scalar `customer.balance` / `supplier.balance` are **not** SoT for finance UIs.

---

## 3. Requirement → implementation → Chrome matrix

| Annex Clause | Requirement | Route | Implementation | Chrome Test | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| §10.1 / TA-10-01-01 | Daily cash movement | `/cashboxes` | movements[] on cashbox | Statement shows RCT/PAY once | expandable CB-MCP-AUD | **PASS** |
| §10.1 / TA-10-01-02 | Receipts & payments | `/receipts-payments` | create + post voucher | RCT-0001 / PAY-0002 | draft→post; balance Δ | **PASS** |
| §10.1 / TA-10-01-03 | Balance & statement | `/cashboxes` | balance + movements | 100→200→175→…→290 | statement lines | **PASS** |
| §10.2 / TA-10-02-01 | Manage bank accounts | `/bank-accounts` | createBankAccount | BANK-QA-B opening 400 | directory | **PASS** |
| §10.2 / TA-10-02-02 | Bank movements | RP + bank store | RCT-0003 / PAY-0004 | 0→300→260 | movements | **PASS** |
| §10.2 / TA-10-02-03 | Same-currency transfer | Transfer dialog | transferBetweenBankAccounts | 50 BANK-USD→QA-B; total 660 | conservation | **PASS** |
| §10.3 / TA-10-03-01 | Customer balances | `/customer-balances` | finance-balances | QA AR 200→120→0; surplus 100 | directory KPIs | **PASS** |
| §10.3 / TA-10-03-02 | AR aging | balances + reports | listArAgingRows | Settled QA → empty/current | reports tab | **PASS** |
| §10.3 / TA-10-03-03 | Customer statement | reports + detail | derived lines | SI/RCT/SR lines | reports party select | **PASS** |
| §10.3 / surplus | Credit surplus retained | customer-balances | creditSurplus column | QA 100; Alexandria 400 | no silent discard | **PASS** |
| §9.3 + §10.3 | Sales return credit | `/sales-returns` | postSalesReturn | SR-2026-0001; stock 48→49 | surplus + stock | **PASS** |
| §10.4 / TA-10-04-01 | Supplier balances | `/supplier-balances` | finance-balances | Yanmar AP 185→100 | FIFO + linked | **PASS** |
| §10.4 / TA-10-04-02 | AP aging | PI list + reports | listApAgingRows | USD 100 Current | 250−65−85 | **PASS** |
| §10.4 / TA-10-04-03 | Supplier statement | reports | derived PI+PAY | PI + PAY-0002/4/7 | reports | **PASS** |
| §10.4 FIFO | Unallocated ≠ explicit | RP allocation UI | FIFO aging may apply | PAY without PI link | DEF-08 labels | **PASS** |
| §2.4 / RP lifecycle | Draft / post / validate | RP directory | createReceiptPayment | draft cash unchanged | integrity | **PASS** |
| §11 / TA-11-05 | Financial reports | `/reports/financial` | finance-reports | Cash 290 / Bank 660 / AR 0 / AP 100 | KPIs match SoT | **PASS** |
| §11 Export | Snapshot CSV | Export button | exportFinancialSnapshotCsv | client download | FE export | **PASS** |
| — | CoA / GL / JE | — | — | — | — | **OUT_OF_SCOPE** |
| — | Customer cash refund | — | surplus UI only | — | — | **OUT_OF_SCOPE** |
| — | Server ACID audit | — | — | — | — | **BLOCKED** |

---

## 4. Integrity checks (mandatory)

| # | Check | Result |
| --- | ---: | --- |
| 1 | Posted tx updates SoT | **PASS** |
| 2 | Draft does not move balances | **PASS** (cash stayed 100 / 175 / 300 during drafts) |
| 3 | No double-post UI on posted | **PASS** (Post → Void) |
| 4 | Receipts/payments not double-counted | **PASS** |
| 5 | Linked payments represented | **PASS** (PAY-0007 → pi-0001) |
| 6 | Unallocated not shown as explicit | **PASS** (“No invoice link” + FIFO hint) |
| 7 | FIFO AP correct | **PASS** (aging 100) |
| 8 | Credit surplus not discarded | **PASS** |
| 9 | Statements agree with balances | **PASS** |
| 10 | Reports use same selectors | **PASS** |

---

## 5. Annex compliance verdict

| Class | Count |
| --- | ---: |
| Mapped applicable requirements | 18 |
| **PASS** | 18 |
| **PARTIAL** | 0 |
| **FAIL** | 0 |
| **BLOCKED** | 1 (server ACID — architecture) |
| **OUT_OF_SCOPE** | 3 (GL/JE, FX transfer, cash refund) |

### Decision

**PASS — Annex-compliant (FE scope) and all applicable Chrome workflows verified.**

Honest limits remain: frontend-local persistence only; no Chart of Accounts; no customer cash refund.
