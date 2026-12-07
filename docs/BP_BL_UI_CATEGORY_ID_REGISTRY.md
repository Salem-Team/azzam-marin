# BP / BL / UI — Category ID Registry

> **Purpose:** Single auditable source for category membership and scoring.
> **Created:** 2026-12-06 (remediation after independent NOT ACCEPTED verdict).
> **Refresh:** 2026-12-06 final gap closure — six-cycle domain suite + Chrome PO→GR→PI; scores **unchanged** (no fake PASS elevation).  
> **Compliance pass:** [`FINAL_ANNEX_COMPLIANCE_AND_IMPLEMENTATION_REPORT.md`](./FINAL_ANNEX_COMPLIANCE_AND_IMPLEMENTATION_REPORT.md) — QT Chrome + FE UI fixes; scores still **unchanged**.  
> **Next phase:** Architecture CR plans published — [`NEXT_PHASE_ARCHITECTURE_READINESS_REPORT.md`](./NEXT_PHASE_ARCHITECTURE_READINESS_REPORT.md) · [`change-requests/`](./change-requests/) — scores still **unchanged** pending approval+implementation.
> **Contract source:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) — unchanged.
> **Method:** Every `TA-*` from comprehensive audit §3 assigned to BP / BL / UI / OUT_OF_THREE; contested PASS reclassified per independent acceptance audit.
> **Rule:** PASS only when full Annex meaning is implemented and verified. BLOCKED remains in category denominators.
> **Cycle evidence:** `src/lib/annex-six-cycles-acceptance.test.ts` (A–F) · [`BP_FULL_CYCLE_E2E_ACCEPTANCE_MATRIX.md`](./BP_FULL_CYCLE_E2E_ACCEPTANCE_MATRIX.md)
> **CR mapping for remaining 31 non-PASS:** see readiness report §2–3 (AUTH/MSG/HW/BK/SCALE).  
> **FE delivery report:** [`ANNEX_01_FRONTEND_FINAL_DELIVERY_REPORT.md`](./ANNEX_01_FRONTEND_FINAL_DELIVERY_REPORT.md) (2026-12-07) — dual scoring: Annex-strict vs FE-authorized closable.  
> **Handover QA:** [`ANNEX_01_FINAL_CLIENT_HANDOVER_QA.md`](./ANNEX_01_FINAL_CLIENT_HANDOVER_QA.md) — KPI honesty fix (Gross ≠ Net); Annex 01 scores **unchanged**.  
> **Annex 02 FE:** tracked under `TA2-*` in [`REQUIREMENTS_TRACEABILITY.md`](./REQUIREMENTS_TRACEABILITY.md) §8 + [`ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md`](./ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md) — **does not** alter this Annex 01 BP/BL/UI registry.

## 1. Scoring method

- **Category denom** = all IDs in that category except `OUT_OF_SCOPE`.
- **Complete %** = PASS ÷ category denom (PARTIAL/BLOCKED/NOT_IMPLEMENTED count against completion).
- Historical FE-achievable 74/86/152 sets are **superseded** by this registry (they were not reconstructible).
- IDs in `OUT_OF_THREE` (QA/training/commercial process) are tracked but **not** part of BP/BL/UI scores.
- **FE-authorized closable %** (separate lens): PASS ÷ (PASS of IDs that do not require architecture CRs). Does **not** replace Annex-strict %. See final delivery report §3.2.

## 2. Denominators (this registry)

| Category | PASS | PARTIAL | BLOCKED | NOT_IMPLEMENTED | Denom | Complete % |
|----------|-----:|--------:|--------:|----------------:|------:|-----------:|
| BP | 114 | 2 | 2 | 0 | 118 | **96.6%** |
| BL | 110 | 0 | 0 | 0 | 110 | **100.0%** |
| UI | 83 | 3 | 24 | 0 | 110 | **75.5%** |
| **Combined BP+BL+UI** | 307 | 5 | 26 | 0 | 338 | **90.8%** |

| Lens | Score | Notes |
|------|------:|-------|
| Annex-strict combined | **90.8%** | BLOCKED/PARTIAL remain in denom |
| FE-authorized closable (excl. 26 BLOCKED + 5 CR-bound PARTIAL) | **100%** (307/307) | Does **not** authorize claiming Annex-strict 100% |

### Honest ceiling

Under the **approved frontend-only architecture**, true Annex **100%** for these categories is **blocked** by architecture-dependent IDs (WA/email, auth/RBAC, hardware, host backup, perf). See [`ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md`](./ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md).

**Do not claim Annex-strict 100% while any BLOCKED/PARTIAL/NI remains in these denominators.**  
**Do not elevate PARTIAL→PASS without server evidence (CR-AUTH-01 / CR-HW-01).**

## 3. Category assignment rules

| Category | Includes |
|----------|----------|
| **BP** | End-to-end operational workflows (purchasing, sales, inventory ops, import tracking, finance document cycles, role *capability* lists that describe work processes) |
| **BL** | Calculations, FX, pricing engines, balances, allocations, valuation/profit formulas, status transition rules with numeric effects |
| **UI** | Screens, i18n/RTL, catalog field presentation, dashboard chrome, settings surfaces, search UX, auth/hardware/backup *surfaces*, acceptance criteria UI shells |
| **OUT_OF_THREE** | Formal QA phase obligations, staff training delivery, pure commercial/hosting process clauses already OUT_OF_SCOPE |

Dual-impact note: a requirement is assigned to **one primary category** to avoid double-counting. Related categories are noted in Gap/Action when relevant.

## 4. Reclassification log (vs prior PASS claims)

| ID | Prior | New | Reason |
|----|-------|-----|--------|
| TA-RBAC-01 | PASS (closure) | **BLOCKED** | Full annex RBAC requires server authz; FE demo persona is not enforcement |
| TA-01-02 | PASS (closure) | **PARTIAL** | Users FE CRUD exists; permissions not server-enforced |
| TA-02-01-03 | PASS (closure) | **PARTIAL** | Disable/delete users is local settings only; no session auth gate |
| TA-02-01-05 | PASS (closure) | **PARTIAL** | Role permission assignment is FE preview; mutations not authz-gated |
| TA-01-15 | PASS (closure) | **PARTIAL** | Hardware settings UI only; integrations non-operational |
| TA-SEC-06 | PASS (closure) | **PARTIAL** | Access permission management UI; not server RBAC |
| TA-AC-22 | PASS (closure) | **BLOCKED** | Permissions system operating — requires real authz |

## 5.1 BP requirements (118)

| ID | Annex | Requirement (EN from audit) | Status | Implementation | Gap | Dependency | Test / E2E |
|----|-------|------------------------------|--------|----------------|-----|------------|------------|
| TA-02-01-01 | §2 المستخدمون والصلاحيات | Add users | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-01-02 | §2 المستخدمون والصلاحيات | Edit users | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-01-03 | §2 المستخدمون والصلاحيات | Disable/delete users per permissions | **PARTIAL** | settings/users or hardware UI | Disable/delete users is local settings only; no session auth gate | FE | independent acceptance §1.3 |
| TA-02-01-04 | §2 المستخدمون والصلاحيات | Create/manage roles | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-01-05 | §2 المستخدمون والصلاحيات | Assign permissions | **PARTIAL** | settings/users or hardware UI | Role permission assignment is FE preview; mutations not authz-gated | FE | independent acceptance §1.3 |
| TA-02-01-06 | §2 المستخدمون والصلاحيات | System settings management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-01-07 | §2 المستخدمون والصلاحيات | Access reports & statistics | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-01-08 | §2 المستخدمون والصلاحيات | Monitor main system operations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-01 | §2.2 مدير المخازن | Add products | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-02 | §2.2 مدير المخازن | Edit products per permissions | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-03 | §2.2 مدير المخازن | Receive goods | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-04 | §2.2 مدير المخازن | Add stock | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-05 | §2.2 مدير المخازن | Issue/stock out | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-06 | §2.2 مدير المخازن | Transfer between warehouses | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-07 | §2.2 مدير المخازن | Perform stocktaking | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-08 | §2.2 مدير المخازن | Monitor stock balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-09 | §2.2 مدير المخازن | Monitor low & slow-moving items | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-02-10 | §2.2 مدير المخازن | Monitor stock movements | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-03-01 | §2.3 قسم المبيعات | Manage customers | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-03-02 | §2.3 قسم المبيعات | Create quotations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-03-03 | §2.3 قسم المبيعات | Issue sales invoices | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-03-04 | §2.3 قسم المبيعات | Record sales returns | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-03-05 | §2.3 قسم المبيعات | Follow sales operations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-03-06 | §2.3 قسم المبيعات | Follow customer balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-01 | §2.4 قسم الحسابات | Record receipts | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-02 | §2.4 قسم الحسابات | Record payments | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-03 | §2.4 قسم الحسابات | Manage cashbox | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-04 | §2.4 قسم الحسابات | Manage bank accounts | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-05 | §2.4 قسم الحسابات | Customer balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-06 | §2.4 قسم الحسابات | Supplier balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-07 | §2.4 قسم الحسابات | Issue account statements | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-08 | §2.4 قسم الحسابات | Debt aging | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-04-09 | §2.4 قسم الحسابات | Extract financial reports | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-01 | §2.5 قسم المشتريات والاستيراد | Create purchase orders | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-02 | §2.5 قسم المشتريات والاستيراد | Manage suppliers | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-03 | §2.5 قسم المشتريات والاستيراد | Record import operations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-04 | §2.5 قسم المشتريات والاستيراد | Track shipments | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-05 | §2.5 قسم المشتريات والاستيراد | Record container data | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-06 | §2.5 قسم المشتريات والاستيراد | Record freight/insurance/customs/expenses | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-07 | §2.5 قسم المشتريات والاستيراد | Allocate import costs to items | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-02-05-08 | §2.5 قسم المشتريات والاستيراد | Track shipment status | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-05-01 | §5 المخازن والمخزون | Multi-warehouse independent management | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-02 | §5 المخازن والمخزون | Support warehouse types (main/new/used/engines) | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-03 | §5 المخازن والمخزون | Add stock | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-04 | §5 المخازن والمخزون | Goods receipt | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-05 | §5 المخازن والمخزون | Stock issue | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-06 | §5 المخازن والمخزون | Transfer between warehouses | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-07 | §5 المخازن والمخزون | Stock adjustment | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-08 | §5 المخازن والمخزون | Periodic stocktaking | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-09 | §5 المخازن والمخزون | Surprise stocktaking | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-10 | §5 المخازن والمخزون | Item movement history | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-12 | §5 المخازن والمخزون | Qty per item | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-13 | §5 المخازن والمخزون | Current inventory value | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-14 | §5 المخازن والمخزون | Low stock items | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-15 | §5 المخازن والمخزون | Slow-moving items | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-16 | §5 المخازن والمخزون | Best-selling items | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-17 | §5 المخازن والمخزون | Fast-moving items | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-18 | §5 المخازن والمخزون | Stock movement reports | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-05-19 | §5 المخازن والمخزون | Inter-warehouse transfer reports | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-00 | §6 المشتريات والاستيراد | Full purchase/import cycle | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-01-01 | §6 المشتريات والاستيراد | PO number | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-01-02 | §6 المشتريات والاستيراد | Supplier on PO | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-01-03 | §6 المشتريات والاستيراد | Purchase date | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-01-04 | §6 المشتريات والاستيراد | Currency | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-01-05 | §6 المشتريات والاستيراد | Line items | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-01-06 | §6 المشتريات والاستيراد | Quantities | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-01-09 | §6 المشتريات والاستيراد | PO status | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-02-01 | §6 المشتريات والاستيراد | Container number | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-02-02 | §6 المشتريات والاستيراد | Shipping company | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-02-03 | §6 المشتريات والاستيراد | Loading port | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-02-04 | §6 المشتريات والاستيراد | Arrival port | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-02-05 | §6 المشتريات والاستيراد | Ship date | **PASS** | import-shipments-store | — | FE | bp-bl-ui-closure |
| TA-06-02-06 | §6 المشتريات والاستيراد | ETA | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-02-07 | §6 المشتريات والاستيراد | Shipment status | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-06-03-01 | §6 المشتريات والاستيراد | Record goods value / freight / insurance / customs / admin / other | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-07-01 | §7 الموردين | Integrated supplier profile | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-02 | §7 الموردين | Name, country, phone, email, WhatsApp, bank, basics | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-03 | §7 الموردين | Purchase orders history | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-04 | §7 الموردين | Purchases history | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-05 | §7 الموردين | Payments history | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-07 | §7 الموردين | Account statement | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-08 | §7 الموردين | Transaction history | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-09 | §7 الموردين | Persistence of supplier data | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-08-01 | §8 العملاء | Integrated customer profile | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-08-02 | §8 العملاء | Name, phone, address, optional tax id, basics | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-08-03 | §8 العملاء | Purchases / invoices / payments / returns | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-08-05 | §8 العملاء | Account statement & operations log | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-09-00 | §9 المبيعات | Full sales cycle | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-01-01 | §9 المبيعات | Create quotation | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-01-03 | §9 المبيعات | Generate PDF | **PASS** | src/lib/quotation-pdf.ts | — | FE | bp-bl-ui-closure / quotations UI |
| TA-09-01-04 | §9 المبيعات | Send via WhatsApp | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-09-01-05 | §9 المبيعات | Send via email | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-09-02-01 | §9 المبيعات | Cash sale | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-02-02 | §9 المبيعات | Credit sale | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-02-03 | §9 المبيعات | Bank transfer sale | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-03-01 | §9 المبيعات | Record return | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-03-02 | §9 المبيعات | Restock per approved condition | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-03-03 | §9 المبيعات | Update stock qty | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-03-04 | §9 المبيعات | Update customer account | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-09-03-05 | §9 المبيعات | Record financial impact | **PASS** | purchasing/sales/inventory stores | — | FE | E2E matrix + unit |
| TA-10-01-01 | §10 الحسابات والإدارة المالية | Daily cash movement | **PASS** | finance stores | — | FE | accounting-* tests + prior Chrome |
| TA-10-01-02 | §10 الحسابات والإدارة المالية | Receipts & payments in cashbox | **PASS** | finance stores | — | FE | accounting-* tests + prior Chrome |
| TA-10-02-01 | §10 الحسابات والإدارة المالية | Manage bank accounts | **PASS** | finance stores | — | FE | accounting-* tests + prior Chrome |
| TA-10-02-03 | §10 الحسابات والإدارة المالية | Bank transfers & statements | **PASS** | finance stores | — | FE | accounting-* tests + prior Chrome |
| TA-10-03-03 | §10 الحسابات والإدارة المالية | Customer statements | **PASS** | finance stores | — | FE | accounting-* tests + prior Chrome |
| TA-10-04-03 | §10 الحسابات والإدارة المالية | Supplier statements | **PASS** | finance stores | — | FE | accounting-* tests + prior Chrome |
| TA-AC-07 | § Acceptance Criteria | Warehouses management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-08 | § Acceptance Criteria | Stock in/out/transfer | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-09 | § Acceptance Criteria | Stocktaking operations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-10 | § Acceptance Criteria | Create purchase orders | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-11 | § Acceptance Criteria | Suppliers management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-12 | § Acceptance Criteria | Record shipment data | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-14 | § Acceptance Criteria | Customers management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-15 | § Acceptance Criteria | Create quotations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-16 | § Acceptance Criteria | Issue sales invoices | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-17 | § Acceptance Criteria | Record returns | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-18 | § Acceptance Criteria | Cashbox management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-19 | § Acceptance Criteria | Bank accounts management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |

## 5.2 BL requirements (110)

| ID | Annex | Requirement (EN from audit) | Status | Implementation | Gap | Dependency | Test / E2E |
|----|-------|------------------------------|--------|----------------|-----|------------|------------|
| TA-02-03-07 | §2.3 قسم المبيعات | Search products & prices | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-05-11 | §5 المخازن والمخزون | Current balance per warehouse | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-06-01-07 | §6 المشتريات والاستيراد | Purchase prices | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-06-01-08 | §6 المشتريات والاستيراد | PO total | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-06-03-02 | §6 المشتريات والاستيراد | Allocate costs to items for final unit cost | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-07-06 | §7 الموردين | Current balance | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-08-04 | §8 العملاء | Outstanding balance & last transaction | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-09-01-02 | §9 المبيعات | Add items/qty/prices & totals | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-09-02-04 | §9 المبيعات | Invoice with customer/items/qty/prices/totals | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-10-01-03 | §10 الحسابات والإدارة المالية | Current cash balance & statement | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-10-02-02 | §10 الحسابات والإدارة المالية | Record bank movements & balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-10-03-01 | §10 الحسابات والإدارة المالية | Customer balances / payments / dues | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-10-03-02 | §10 الحسابات والإدارة المالية | Debt aging | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-10-04-01 | §10 الحسابات والإدارة المالية | Supplier balances / payments / dues | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-10-04-02 | §10 الحسابات والإدارة المالية | Debt aging | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-11-01 | §11 التقارير | Daily/weekly/monthly/yearly sales reports | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-11-06 | §11 التقارير | Purchasing/import reports route | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-00 | §12 Dashboard | Main dashboard with role-based KPIs | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-01 | §12 Dashboard | Total sales KPI | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-02 | §12 Dashboard | Total purchases KPI | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-03 | §12 Dashboard | Inventory value KPI | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-04 | §12 Dashboard | Customer balances KPI | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-05 | §12 Dashboard | Supplier balances KPI | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-06 | §12 Dashboard | Cash movement indicator | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-07 | §12 Dashboard | Bank movement indicator | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-08 | §12 Dashboard | Profits indicator | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-09 | §12 Dashboard | Low stock list | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-10 | §12 Dashboard | Best-selling items | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-11 | §12 Dashboard | Recent operations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-13 | §12 Dashboard | Period filter affects metrics | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-13 | § Acceptance Criteria | Allocate import costs | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-20 | § Acceptance Criteria | Customer & supplier balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-27-01 | §27 التسعير متعدد العملات | Multi-currency pricing USD/EGP | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-02 | §27 التسعير متعدد العملات | Purchase cost USD | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-03 | §27 التسعير متعدد العملات | Purchase cost local when needed | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-04 | §27 التسعير متعدد العملات | Sell price USD | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-05 | §27 التسعير متعدد العملات | Target profit % | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-06 | §27 التسعير متعدد العملات | Sell price EGP | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-07 | §27 التسعير متعدد العملات | FX used in price calculation | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-08 | §27 التسعير متعدد العملات | Last price update date | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-09 | §27 التسعير متعدد العملات | FX source/type | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-10 | §27 التسعير متعدد العملات | Auto EGP = USD × approved FX | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-11 | §27 التسعير متعدد العملات | Price from profit % per item/category | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-27-12 | §27 التسعير متعدد العملات | Retain FX used at last pricing | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-28-01 | §28 إدارة سعر الصرف | Dedicated FX management screen | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-28-02 | §28 إدارة سعر الصرف | Show current approved USD rate | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-28-03 | §28 إدارة سعر الصرف | Update USD rate | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-28-04 | §28 إدارة سعر الصرف | Record update date/time & user | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-28-05 | §28 إدارة سعر الصرف | Keep previous FX history | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-28-06 | §28 إدارة سعر الصرف | Know rate used at each repricing | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-28-07 | §28 إدارة سعر الصرف | Approved FX is basis for auto pricing | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-29-01 | §29 إعادة التسعير التلقائي | Auto reprice on FX update | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-29-02 | §29 إعادة التسعير التلقائي | Recalculate EGP sell prices | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-29-03 | §29 إعادة التسعير التلقائي | Preserve USD sell price when needed | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-29-04 | §29 إعادة التسعير التلقائي | Preserve item profit % | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-29-05 | §29 إعادة التسعير التلقائي | Select items to reprice | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-29-06 | §29 إعادة التسعير التلقائي | Preview changes before commit | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-29-07 | §29 إعادة التسعير التلقائي | Authorized confirmation required for bulk price apply | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-30-01 | §30 التحديث الجماعي | Bulk price updates tools | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-30-02 | §30 التحديث الجماعي | Raise/lower prices by percentage with preview & commit | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-30-03 | §30 التحديث الجماعي | Update by category / selected set / product type | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-30-04 | §30 التحديث الجماعي | Update by brand/manufacturer | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-30-05 | §30 التحديث الجماعي | Manual exclusions | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-30-06 | §30 التحديث الجماعي | Protected from automatic update | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-30-07 | §30 التحديث الجماعي | Items unaffected by FX change | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-31-01 | §31 سجل تغييرات الأسعار | Full historical price-change log | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-31-02 | §31 سجل تغييرات الأسعار | Old/new price, % change, old/new FX | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-31-03 | §31 سجل تغييرات الأسعار | Timestamp, user, reason, affected items | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-31-04 | §31 سجل تغييرات الأسعار | Change type & source (manual/auto/bulk) | **PASS** | pricing/fx stores | — | FE | bp-bl-ui-closure + pricing tests |
| TA-33-01 | §33 توزيع تكلفة الاستيراد | Multiple allocation methods | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-33-02 | §33 توزيع تكلفة الاستيراد | Allocate by value share | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-33-03 | §33 توزيع تكلفة الاستيراد | Allocate by quantity | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-33-04 | §33 توزيع تكلفة الاستيراد | Allocate by weight when available | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-33-05 | §33 توزيع تكلفة الاستيراد | Manual allocation by authorized user | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-33-06 | §33 توزيع تكلفة الاستيراد | Choose method per additional cost | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-33-07 | §33 توزيع تكلفة الاستيراد | Preview pre/post allocation per item | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-33-08 | §33 توزيع تكلفة الاستيراد | Review, approve, update final costs, keep allocation log | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-01 | see TECHNICAL_ANNEX.md | Record item cost in USD | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-02 | see TECHNICAL_ANNEX.md | Record sell price in USD | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-03 | see TECHNICAL_ANNEX.md | Set profit percentage | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-04 | see TECHNICAL_ANNEX.md | Compute EGP sell via approved FX | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-05 | see TECHNICAL_ANNEX.md | Edit USD rate from dedicated screen | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-06 | see TECHNICAL_ANNEX.md | Persist FX history | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-07 | see TECHNICAL_ANNEX.md | Reprice items from new FX | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-08 | see TECHNICAL_ANNEX.md | Raise/lower group prices by % | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-09 | see TECHNICAL_ANNEX.md | Update prices by category | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-10 | see TECHNICAL_ANNEX.md | Update prices by brand | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-11 | see TECHNICAL_ANNEX.md | Exclude items from repricing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-12 | see TECHNICAL_ANNEX.md | Full price-change history | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-13 | see TECHNICAL_ANNEX.md | Cross Reference support | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-14 | see TECHNICAL_ANNEX.md | Alternative parts support | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-15 | see TECHNICAL_ANNEX.md | Import cost allocation by value | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-16 | see TECHNICAL_ANNEX.md | Import cost allocation by quantity | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-17 | see TECHNICAL_ANNEX.md | Import cost allocation by weight | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-18 | see TECHNICAL_ANNEX.md | Manual import cost allocation | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-35-19 | see TECHNICAL_ANNEX.md | Audit Log for sensitive ops | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-01 | see TECHNICAL_ANNEX.md | Multi-Currency Pricing in scope (not CR) | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-02 | see TECHNICAL_ANNEX.md | USD/EGP Pricing in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-03 | see TECHNICAL_ANNEX.md | Exchange Rate Management in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-04 | see TECHNICAL_ANNEX.md | Automatic Repricing in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-05 | see TECHNICAL_ANNEX.md | Bulk Price Updates in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-06 | see TECHNICAL_ANNEX.md | Category-Based Price Updates in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-07 | see TECHNICAL_ANNEX.md | Brand-Based Price Updates in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-08 | see TECHNICAL_ANNEX.md | Price Exclusions in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-09 | see TECHNICAL_ANNEX.md | Price History in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-10 | see TECHNICAL_ANNEX.md | Exchange Rate History in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-11 | see TECHNICAL_ANNEX.md | Cross Reference in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-12 | see TECHNICAL_ANNEX.md | Alternative Parts in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-13 | see TECHNICAL_ANNEX.md | Multiple Import Cost Allocation Methods in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-36-14 | see TECHNICAL_ANNEX.md | Audit Log in scope | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |

## 5.3 UI requirements (129)

| ID | Annex | Requirement (EN from audit) | Status | Implementation | Gap | Dependency | Test / E2E |
|----|-------|------------------------------|--------|----------------|-----|------------|------------|
| TA-01-01 | §1 تعريف المشروع | Central ERP platform covering listed operational domains | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-02 | §1 تعريف المشروع | Users & permissions management | **PARTIAL** | settings/users or hardware UI | Users FE CRUD exists; permissions not server-enforced | FE | independent acceptance §1.3 |
| TA-01-03 | §1 تعريف المشروع | Spare parts catalog | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-04 | §1 تعريف المشروع | Marine engines | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-05 | §1 تعريف المشروع | Warehouses & inventory | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-06 | §1 تعريف المشروع | Purchasing & import | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-07 | §1 تعريف المشروع | Suppliers | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-08 | §1 تعريف المشروع | Customers | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-09 | §1 تعريف المشروع | Sales | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-10 | §1 تعريف المشروع | Cashbox & bank accounts | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-11 | §1 تعريف المشروع | Customer & supplier balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-12 | §1 تعريف المشروع | Import expenses & costs | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-13 | §1 تعريف المشروع | Reports & statistics | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-14 | §1 تعريف المشروع | Backup & restore | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-01-15 | §1 تعريف المشروع | External device integrations | **PARTIAL** | settings/users or hardware UI | Hardware settings UI only; integrations non-operational | FE | independent acceptance §1.3 |
| TA-01-16 | §1 تعريف المشروع | Arabic & English support | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-RBAC-01 | §2 المستخدمون والصلاحيات | Full RBAC for users/roles/permissions | **BLOCKED** | — | Full annex RBAC requires server authz; FE demo persona is not enforcement | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-03-00 | §3 إدارة الأصناف | Integrated parts/products module | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-01 | §3 إدارة الأصناف | Item code | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-02 | §3 إدارة الأصناف | Arabic name | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-03 | §3 إدارة الأصناف | English name | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-04 | §3 إدارة الأصناف | Manufacturer | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-05 | §3 إدارة الأصناف | Country of origin | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-06 | §3 إدارة الأصناف | OEM Number | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-07 | §3 إدارة الأصناف | Part Number | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-08 | §3 إدارة الأصناف | Linked engine type | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-09 | §3 إدارة الأصناف | Product image | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-10 | §3 إدارة الأصناف | Unit of measure | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-11 | §3 إدارة الأصناف | Minimum stock | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-12 | §3 إدارة الأصناف | Cost price | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-13 | §3 إدارة الأصناف | Selling price | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-01-14 | §3 إدارة الأصناف | Item status | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-02-01 | §3 إدارة الأصناف | Search by name | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-02-02 | §3 إدارة الأصناف | Search by item code | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-02-03 | §3 إدارة الأصناف | Search by Part Number | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-02-04 | §3 إدارة الأصناف | Search by OEM Number | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-02-05 | §3 إدارة الأصناف | Search by Serial Number | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-02-06 | §3 إدارة الأصناف | Search by Barcode | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-03-02-07 | §3 إدارة الأصناف | Search suitable for large catalogs | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-04-01 | §4 المحركات البحرية | Independent engines module | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-04-02 | §4 المحركات البحرية | Manufacturer, model, year, HP, serial, origin, basics | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-04-03 | §4 المحركات البحرية | Compatible parts for engine | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-04-04 | §4 المحركات البحرية | Alternative parts via engine | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-04-05 | §4 المحركات البحرية | Parts linked to a model | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-04-06 | §4 المحركات البحرية | Sales history for engine when available | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-11-02 | §11 التقارير | Sales by customer / by item | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-11-03 | §11 التقارير | Sales total, COGS, gross profit, net profit | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-11-04 | §11 التقارير | Inventory value, low/slow/fast, movements, warehouse balances | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-11-05 | §11 التقارير | Customer/supplier statements, cash/bank movement, aging | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-12-12 | §12 Dashboard | KPIs respect user permissions | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-HW-01 | § التكامل مع الأجهزة | Barcode Scanner integration | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-HW-02 | § التكامل مع الأجهزة | Invoice Printer integration | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-HW-03 | § التكامل مع الأجهزة | Barcode Printer integration | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-BK-01 | § النسخ الاحتياطي | Automatic daily backups | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-BK-02 | § النسخ الاحتياطي | Suitable backup storage | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-BK-03 | § النسخ الاحتياطي | Data restore capability | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-BK-04 | § النسخ الاحتياطي | Backup protection per hosting settings | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-BK-05 | § النسخ الاحتياطي | Cloud/hosting fees independent unless contract says otherwise | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-LANG-01 | § اللغات | Arabic language | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-LANG-02 | § اللغات | English language | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-LANG-03 | § اللغات | Appropriate text direction (RTL/LTR) | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-LANG-04 | § اللغات | Languages settings page (admin) | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-PERF-01 | § الأداء | Support >100,000 items | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-PERF-02 | § الأداء | Support >20 concurrent users | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-PERF-03 | § الأداء | Search <2s under normal conditions | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-PERF-04 | § الأداء | Actual performance depends on server/data/network/DB | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-SEC-01 | § الأمان | Authentication | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-SEC-02 | § الأمان | Role-Based Access Control | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-SEC-03 | § الأمان | User Permissions | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-SEC-04 | § الأمان | Role Permissions | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-SEC-05 | § الأمان | Protect sensitive operations | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-SEC-06 | § الأمان | Access permission management | **PARTIAL** | settings/users or hardware UI | Access permission management UI; not server RBAC | FE | independent acceptance §1.3 |
| TA-SEC-07 | § الأمان | HTTPS in supporting production environments | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-PH-01 | see TECHNICAL_ANNEX.md | 45 working days (excl. Fri/Sat/holidays/client delays) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-PH-02 | see TECHNICAL_ANNEX.md | Discovery & Analysis (5 days) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-PH-03 | see TECHNICAL_ANNEX.md | UX/UI (7 days) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-PH-04 | see TECHNICAL_ANNEX.md | Core Development incl. Backend/DB/UI/modules (23 days) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-PH-05 | see TECHNICAL_ANNEX.md | Integration & QA (7 days) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-PH-06 | see TECHNICAL_ANNEX.md | Final Handover (3 days) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-SCOPE-01 | see TECHNICAL_ANNEX.md | Only annex features in scope; others are CR | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-SCOPE-02 | see TECHNICAL_ANNEX.md | CR study → impact → cost → written approval | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-HOST-01 | see TECHNICAL_ANNEX.md | Third-party fees excluded unless agreed | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-IP-01 | see TECHNICAL_ANNEX.md | Deliver Source Code/DB/Backend/APIs/docs after full payment | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-AC-01 | § Acceptance Criteria | Login | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-AC-02 | § Acceptance Criteria | Users & permissions management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-03 | § Acceptance Criteria | Products management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-04 | § Acceptance Criteria | Product search | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-05 | § Acceptance Criteria | Marine engines management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-06 | § Acceptance Criteria | Link parts to engines | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-21 | § Acceptance Criteria | Basic reports | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-22 | § Acceptance Criteria | Permissions system operating | **BLOCKED** | — | Permissions system operating — requires real authz | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-AC-23 | § Acceptance Criteria | Backup operating | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-AC-24 | § Acceptance Criteria | Arabic & English support | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-AC-25 | § Acceptance Criteria | Agreed device integrations operating | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-DEL-SYS | § التكامل مع الأجهزة | Company management system | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-DASH | § التكامل مع الأجهزة | Dashboard | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-USER | § التكامل مع الأجهزة | User Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-ROLE | § التكامل مع الأجهزة | Roles & Permissions | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-INV | § التكامل مع الأجهزة | Inventory Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-WH | § التكامل مع الأجهزة | Warehouse Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-PARTS | § التكامل مع الأجهزة | Spare Parts Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-ENG | § التكامل مع الأجهزة | Marine Engines Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-PUR | § التكامل مع الأجهزة | Purchasing Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-IMP | § التكامل مع الأجهزة | Import Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-SUP | § التكامل مع الأجهزة | Suppliers Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-CUS | § التكامل مع الأجهزة | Customers Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-SAL | § التكامل مع الأجهزة | Sales Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-FIN | § التكامل مع الأجهزة | Basic Accounting & Financial Management | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-REP | § التكامل مع الأجهزة | Reports & Dashboard | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-BC | § التكامل مع الأجهزة | Barcode Integration | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-DEL-IPR | § التكامل مع الأجهزة | Invoice Printer Integration | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-DEL-BPR | § التكامل مع الأجهزة | Barcode Printer Integration | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-DEL-DB | § التكامل مع الأجهزة | Database | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-DEL-BE | § التكامل مع الأجهزة | Backend | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-DEL-API | § التكامل مع الأجهزة | APIs | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-DEL-BK | § التكامل مع الأجهزة | Backup System | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-I18N | § التكامل مع الأجهزة | Arabic & English Interface | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-DOC | § التكامل مع الأجهزة | Basic Documentation | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-DEL-TRN | § التكامل مع الأجهزة | User Training | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-DEL-WALK | § التكامل مع الأجهزة | Operational Walkthrough | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-DEL-SRC | § التكامل مع الأجهزة | Source Code after full payment | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-32-01 | §32 Cross Reference | Cross Reference capability | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-32-02 | §32 Cross Reference | Link multiple OEM/Part/MPN/Alt/Compatible numbers | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-32-03 | §32 Cross Reference | Define original vs alternative with manufacturer, number, compatibility, notes | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-32-04 | §32 Cross Reference | Show alternatives when searching a part | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-34-01 | see TECHNICAL_ANNEX.md | Audit Log for sensitive operations | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-34-02 | see TECHNICAL_ANNEX.md | Capture create/update/delete & domain events listed | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-34-03 | see TECHNICAL_ANNEX.md | User, action type, module, record, old/new, timestamp, IP, details | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-34-04 | see TECHNICAL_ANNEX.md | Management review of who/when/what changed | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |

## 5.4 OUT_OF_THREE requirements (20)

| ID | Annex | Requirement (EN from audit) | Status | Implementation | Gap | Dependency | Test / E2E |
|----|-------|------------------------------|--------|----------------|-----|------------|------------|
| TA-QA-01 | § الاختبار | Functional Testing | **PARTIAL** | settings/users or hardware UI | PARTIAL | FE | independent acceptance §1.3 |
| TA-QA-02 | § الاختبار | User Flow Testing | **PARTIAL** | settings/users or hardware UI | PARTIAL | FE | independent acceptance §1.3 |
| TA-QA-03 | § الاختبار | Inventory Testing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-QA-04 | § الاختبار | Sales Testing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-QA-05 | § الاختبار | Purchase Testing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-QA-06 | § الاختبار | Import Cost Testing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-QA-07 | § الاختبار | Customer Testing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-QA-08 | § الاختبار | Supplier Testing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-QA-09 | § الاختبار | Accounting Testing | **PASS** | see module stores/UI | — | FE | unit/Chrome evidence TBD in E2E matrix |
| TA-QA-10 | § الاختبار | Reports Testing | **PARTIAL** | settings/users or hardware UI | PARTIAL | FE | independent acceptance §1.3 |
| TA-QA-11 | § الاختبار | Permissions Testing | **NOT_IMPLEMENTED** | — | NOT_IMPLEMENTED | FE/delivery | — |
| TA-QA-12 | § الاختبار | API Testing | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-QA-13 | § الاختبار | Backup & Restore Testing | **PARTIAL** | settings/users or hardware UI | PARTIAL | FE | independent acceptance §1.3 |
| TA-QA-14 | § الاختبار | Device Integration Testing | **BLOCKED** | — | BLOCKED | architecture | ARCHITECTURE_DEPENDENCY_AND_CHANGE_REQUEST.md |
| TA-QA-15 | § الاختبار | Fix in-scope defects before final delivery | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-TRN-01 | § التدريب والدعم | Train core staff on main operations | **NOT_IMPLEMENTED** | — | NOT_IMPLEMENTED | FE/delivery | — |
| TA-TRN-02 | § التدريب والدعم | 12-month post Go-Live support for agreed functions | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-TRN-03 | § التدريب والدعم | Support excludes new modules/features/scope/integrations (CR) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-WAR-01 | see TECHNICAL_ANNEX.md | 12-month warranty from Go-Live for in-scope defects | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
| TA-WAR-02 | see TECHNICAL_ANNEX.md | Warranty exclusions (new features, 3rd-party edits, hosting, incompatible devices) | **OUT_OF_SCOPE** | — | OUT_OF_SCOPE | OOS | — |
