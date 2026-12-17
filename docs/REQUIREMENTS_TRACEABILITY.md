# Requirements Traceability Matrix — AZZAM MARINE ERP

> **Source of truth (contract):** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) (Annex 01 · `TA-*`)  
> **Next-phase scope definition:** [`TECHNICAL_ANNEX_02.md`](./TECHNICAL_ANNEX_02.md) (Annex 02 · `TA2-*`) — FE implementation authorized by project owner 2026-12-07; **commercial** binding of `CR-ANNEX-02` still PENDING. Decision register: [`ANNEX_02_DECISION_REGISTER.md`](./ANNEX_02_DECISION_REGISTER.md). Execution: [`ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md`](./ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md)  
> **Legacy-parity scope:** [`TECHNICAL_ANNEX_03.md`](./TECHNICAL_ANNEX_03.md) (Annex 03 · `TA3-*`) — FE start authorized by project owner 2026-12-12 for Modules 01–02 only; commercial binding of [`CR-ANNEX-03`](./change-requests/CR-ANNEX-03.md) PENDING.  
> **Compliance process:** [`PROJECT_COMPLIANCE_RULES.md`](./PROJECT_COMPLIANCE_RULES.md)  
> **Full-system audit matrix (PASS/PARTIAL/MISSING…):** [`TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md`](./TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md)  
> **Frontend roadmap:** [`FRONTEND_IMPLEMENTATION_ROADMAP.md`](./FRONTEND_IMPLEMENTATION_ROADMAP.md)  
> **Baseline inspection date:** 2026-03-25 (initial); **full-system audit refresh:** 2026-10-21; **full-system Chrome QA:** 2026-12-05 (`FULL_SYSTEM_FINAL_QA_REPORT.md` — **CONDITIONAL GO**); **residual closure:** 2026-12-05 (`FINAL_QA_RESIDUAL_CLOSURE_REPORT.md` — **GO**)  
> **Master business QA refresh:** 2026-12-08 — [`MASTER_BUSINESS_QA_FINAL_REPORT.md`](./MASTER_BUSINESS_QA_FINAL_REPORT.md) · matrix [`MASTER_BUSINESS_QA_REQUIREMENTS_MATRIX.md`](./MASTER_BUSINESS_QA_REQUIREMENTS_MATRIX.md) · Chrome `walk-1796734892214` (`:3478`, 0 console errors) · tests **538/538** — FE **CONDITIONAL GO**; contractual / production **NO-GO**  
> **Autonomous E2E QA refresh:** 2026-12-08 — [`AUTONOMOUS_E2E_QA_FINAL_REPORT.md`](./AUTONOMOUS_E2E_QA_FINAL_REPORT.md) · Chrome `walk-1796736181452` (`:3479`, app `0.7.3`, 0 console errors) · tests **538/538** — FE CONDITIONAL GO unchanged; contractual/production NO-GO
> **ERP integration + UX refresh:** 2026-12-08 — [`ERP_END_TO_END_INTEGRATION_UX_AUDIT.md`](./ERP_END_TO_END_INTEGRATION_UX_AUDIT.md) · guided PO→GR receive (auto-open, remaining prefill, next actions) · PI/Pay deep-links · Chrome `walk-1796737320692` (`:3475`, ok) · partial-receive UX artifact — FE CONDITIONAL GO; contractual/production NO-GO
> **Important:** Status reflects what exists in the repo today — not the contracted end state.

---

## 1. How to read this matrix

| Column | Meaning |
|--------|---------|
| **ID** | Stable requirement identifier (`TA-…`) |
| **Annex Section** | Section heading / number in the Technical Annex |
| **Requirement** | Short English restatement for engineering use (Arabic original remains authoritative) |
| **Module** | Product module / area |
| **Current Status** | See status vocabulary below |
| **Verification** | Evidence method / result |
| **Related Files** | Primary routes/components/config when identifiable |
| **Notes** | Gaps, dependencies, conflicts |

### Status vocabulary

| Status | Meaning |
|--------|---------|
| `NOT_INSPECTED` | Not reviewed |
| `NOT_IMPLEMENTED` | No meaningful implementation (placeholder-only counts as not implemented for business behavior) |
| `PARTIALLY_IMPLEMENTED` | Some UI/data exists; workflow incomplete vs annex |
| `IMPLEMENTED_UNVERIFIED` | Appears present; not adequately tested against acceptance criteria |
| `VERIFIED` | Implemented and verified with recorded evidence |
| `BLOCKED` | Blocked by missing dependency |
| `CONFLICT_DETECTED` | Conflict with annex, design, or other modules |

### Baseline posture (applies to almost all rows)

| Topic | Finding |
|-------|---------|
| Backend / Database / APIs | **Absent** — no `src/app/api`, no Prisma/ORM, no server persistence for domain data |
| Authentication | **Absent** — no login route/middleware; demo user in `src/config/mock-shell.ts` |
| Real RBAC | **Stub only** — `permissionKey` on nav; `MOCK_USER_PERMISSIONS = null` shows all (`src/config/permissions.ts`) |
| Tests | **Supplier-domain only** — `npm test` → 46 pass (2026-10-21); no app-wide E2E in `package.json` |
| Most nav routes | **`ModulePlaceholder`** (“coming soon”) — **38/42** primary nav pages; Suppliers is the deep exception |

**Verification rule used in this baseline:** A `ModulePlaceholder` page is recorded as `NOT_IMPLEMENTED` for the business requirement (route existence alone is insufficient). Rich mock UI without persistence/backend is at best `PARTIALLY_IMPLEMENTED`.

---

## 2. Ambiguities (recorded without rewriting the annex)

| Ambiguity ID | Topic | Note |
|--------------|-------|------|
| AMB-01 | Early section numbering | Sections before §27 use mixed numbering (2.x, 3.x, 6.x, 9.x, 10.x) and unnumbered headings. Trace IDs use stable `TA-*` keys; annex headings are cited as written. |
| AMB-02 | WhatsApp / Email send | Annex requires sending quotations via WhatsApp and email. Third-party service fees are excluded unless agreed. Integration mechanism (API vs deep-link vs manual) is not fully specified. |
| AMB-03 | Hardware protocols | Scanner/printers depend on device compatibility; exact protocols/drivers not named. |
| AMB-04 | Frontend-first delivery | Repo is frontend-only while annex Deliverables include Backend, Database, APIs. This is an implementation-phase gap, not an annex rewrite. |
| AMB-05 | Document numbering / company settings | Settings routes exist in nav; annex mentions system settings under Admin role but does not detail every settings screen. Treat as supporting Admin/Settings unless CR expands. |

---

## 3. Known conflicts and structural gaps

| Conflict ID | Type | Description | Affected IDs |
|-------------|------|-------------|--------------|
| CF-01 | Acceptance | No login / authentication exists while Acceptance Criteria require تسجيل الدخول | TA-AC-01, TA-SEC-01, TA-DEL-USER |
| CF-02 | Permissions | Frontend nav keys are not authorization; claiming RBAC complete would be false | TA-RBAC-*, TA-AC-22 |
| CF-03 | Deliverables | Backend, Database, APIs not present | TA-DEL-DB, TA-DEL-BE, TA-DEL-API, phase Core Development |
| CF-04 | Backup | Backup settings page is placeholder; no automatic daily backup/restore | TA-BK-*, TA-AC-23 |
| CF-05 | Hardware | Hardware settings placeholder; no device integration code | TA-HW-*, TA-AC-25 |
| CF-06 | Pricing engine | FE price lists + FX store + auto/bulk reprice exist 2026-12-02; server FX/RBAC still absent | TA-27-*, TA-28-*, TA-29-*, TA-30-*, TA-31-*, TA-35-* |
| CF-07 | Import cost methods | Per-charge allocationMethod + shipment default 2026-12-03; WAC/GL still absent | TA-33-*, TA-06-03, TA-AC-13 |
| CF-08 | Audit Log | FE `/audit-log` filters + before/after + FX logging 2026-12-02; not tamper-proof server audit | TA-34-*, TA-AC-ADD-AUDIT |
| CF-09 | Supplier depth | 2026-12-11: dashboard hub + 11-tab record built from live posted PI/payment/PO stores (mock analytics no longer used on these pages); master CRUD + localStorage persist — must not be reported as full AP ledger. See `docs/SUPPLIER_MODULE_IMPLEMENTATION.md` | TA-07-* |
| CF-10 | Date range filter | Dashboard period wiring still uneven historically; `/purchase-orders` now applies committed `DateRangeFilter` to list KPIs + filtered rows (Apply/Reset). Remaining gap: any dashboard charts that still ignore period | TA-12-13, purchasing list |
| CF-11 | Product search | Topbar catalog search (SKU/OEM/barcode/name) via `global-product-search` 2026-12-03; 100k/<2s not claimed | TA-03-02-* |
| CF-12 | Scope vs UI | ~38 of 42 nav items are coming-soon shells — nav coverage ≠ requirement completion | All module rows |

---

## 4. Traceability matrix

### 4.1 Project definition

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-01-01 | تعريف المشروع | Central ERP platform covering listed operational domains | Platform | PARTIALLY_IMPLEMENTED | Repo inspection | `src/config/navigation.ts`, `src/app/(erp)/**` | Navigation maps most domains; majority modules are placeholders |
| TA-01-02 | تعريف المشروع | Users & permissions management | Users/RBAC | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/users`, `/settings/users/[id]`, `users-settings-store`, `settings-hub.ts` | Browser-local users + 7 annex roles, role-access preview, user record page; no server auth/RBAC (CR-AUTH-01) |
| TA-01-03 | تعريف المشروع | Spare parts catalog | Products | IMPLEMENTED | SPARE_PARTS_MARINE_ENGINES_COMPLETION_REPORT.md 2026-12-02 | `/items`, `/spare-parts` | Overlay on CatalogItem; FE persist; no server |
| TA-01-04 | تعريف المشروع | Marine engines | Engines | IMPLEMENTED | SPARE_PARTS_MARINE_ENGINES_COMPLETION_REPORT.md 2026-12-02 | `/marine-engines`, `marine-engines-store` | Frontend CRUD + SoT links; browser localStorage only |
| TA-01-05 | تعريف المشروع | Warehouses & inventory | Inventory | PARTIALLY_IMPLEMENTED | WAREHOUSE_TECHNICAL_ANNEX_AUDIT.md 2026-12-02 | warehouses + ledger routes | FE ledger workspace; reports/RBAC/server open |
| TA-01-06 | تعريف المشروع | Purchasing & import | Purchasing/Import | IMPLEMENTED | `PURCHASING_REMAINING_PARTIAL_COMPLETION_REPORT.md` 2026-12-02 | PO/GR/import/costs/PI routes | FE purchasing cycle + landed cost + PI/AP; GL/server still out of scope |
| TA-01-07 | تعريف المشروع | Suppliers | Suppliers | PARTIALLY_IMPLEMENTED | live ledger wiring 2026-12-03 | `/suppliers`, stores + `supplier-live-ledger` | Overview/history from posted PI/payments; demo routes remain |
| TA-01-08 | تعريف المشروع | Customers | Customers | IMPLEMENTED_UNVERIFIED | customer-ar + details 2026-12-03 | `/customers`, `/customers/[id]`, `customers-store`, `customer-ar` | FE directory + profile + derived AR; no server |
| TA-01-09 | تعريف المشروع | Sales | Sales | PARTIALLY_IMPLEMENTED | SALES_CYCLE_GAP_CLOSURE_REPORT.md 2026-12-03 | quotations/invoices/returns stores + dirs | FE cycle + stock + settlement; no server/email |
| TA-01-10 | تعريف المشروع | Cashbox & bank accounts | Finance | VERIFIED (FE) | final closure 2026-12-04 | `/finance`, `/cashboxes`, `/bank-accounts` | FE masters + transfers + overview; no GL |
| TA-01-11 | تعريف المشروع | Customer & supplier balances | Finance | VERIFIED (FE) | derived SoT + browser KPIs 2026-12-04 | `/supplier-balances`, `/customer-balances` | Posted docs drive balances; legacy scalars not SoT |
| TA-01-12 | تعريف المشروع | Import expenses & costs | Import Costs | IMPLEMENTED | remaining-partial report 2026-12-02 | `/import-costs` | Allocate + approve → catalog landed fields |
| TA-01-13 | تعريف المشروع | Reports & statistics | Reports | PARTIALLY_IMPLEMENTED | inventory/sales/financial packs 2026-12-03 | `/reports/*` | FE selectors; profit honesty limits |
| TA-01-14 | تعريف المشروع | Backup & restore | Backup | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/backup`, `backup-hub.tsx`, `browser-backup.ts` | Browser CSV backup/restore + stored-data view + history; daily automatic/server backup BLOCKED (hosting) |
| TA-01-15 | تعريف المشروع | External device integrations | Hardware | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/hardware`, `hardware-hub.tsx` | Scanner / invoice printer / barcode printer config + browser scan & print tests; drivers BLOCKED |
| TA-01-16 | تعريف المشروع | Arabic & English support | i18n | PARTIALLY_IMPLEMENTED | UI/code inspection | `src/i18n/*`, locale providers | Shell/dashboard/suppliers dictionaries; not full module coverage |

---

### 4.2 Users, roles & permissions (RBAC)

> **System Settings (2026-12-12, FE only):** all 7 settings pages rebuilt in the dashboard composition (banner, settings tabs, KPI strip, cards, change history linked to `/audit-log/[id]`) with a new user record page `/settings/users/[id]`. Popups: add/edit user, edit numbering sequence, configure device, scanner/print tests, cost-visibility save confirmation, backup restore/demo confirmations. Unit: `settings-hub.test.ts`. Decisions (need client confirmation):
> - **DEC-SET-USER-DISABLE:** annex §2.1 says "تعطيل أو حذف"; users are only disabled (never hard-deleted) so the audit trail keeps the actor. The signed-in admin cannot demote/disable themself and the last active administrator cannot be disabled or demoted.
> - **DEC-SET-ROLES-FIXED:** the 7 annex roles are fixed; their screen access comes from `ROLE_PERMISSIONS` and is shown read-only. A role/permission editor (TA-02-01-04/05) is a gap, not delivered.
> - **Hardware:** an invoice-printer field was added (annex lists Invoice Printer); scale and cash drawer are kept as optional extras outside annex scope.
> - **Numbering:** prefixes must be unique, 1–6 capitals/digits; lowering the next number needs explicit confirmation. Only purchase orders and goods receipts draw from it today — others are marked "not wired yet".
> - Limits: browser-local storage, menu filtering is not authorization (CR-AUTH-01), automatic daily backup needs hosting (TA-BK-01).

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-RBAC-01 | المستخدمون والصلاحيات | Full RBAC for users/roles/permissions | Users/RBAC | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `permissions.ts`, `demo-persona-store`, `/settings/users` | Role → screen map shown per role + menu preview; NOT enforced (no server AuthZ, CR-AUTH-01) |
| TA-02-01-01 | 2.1 مدير النظام | Add users | Users | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `user-form-dialog.tsx`, `users-settings-store` | Add-user popup with validation (email, Arabic name, duplicates) + activity log; browser-local, no password/sign-in |
| TA-02-01-02 | 2.1 مدير النظام | Edit users | Users | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `user-form-dialog.tsx`, `/settings/users/[id]` | Edit popup from list + record page; field before/after logged; browser-local |
| TA-02-01-03 | 2.1 مدير النظام | Disable/delete users per permissions | Users | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `users-settings-store` `setSettingsUserStatus` | Disable/enable (history kept); session admin and last active admin protected; delete not offered (DEC-SET-USER-DISABLE) |
| TA-02-01-04 | 2.1 مدير النظام | Create/manage roles | Roles | NOT_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/users` | 7 fixed annex roles shown with duties + access; no create/edit-role editor (gap) |
| TA-02-01-05 | 2.1 مدير النظام | Assign permissions | Roles | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `user-form-dialog.tsx`, `/settings/cost-visibility` | Role assignment per user + cost-class visibility per role; per-permission editor not implemented |
| TA-02-01-06 | 2.1 مدير النظام | System settings management | Settings | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/*` (7 hubs) | All 7 settings pages dashboard-style, validated, logged; browser-local only |
| TA-02-01-07 | 2.1 مدير النظام | Access reports & statistics | Reports | NOT_IMPLEMENTED | Repo inspection | `/reports/*` | Placeholder reports |
| TA-02-01-08 | 2.1 مدير النظام | Monitor main system operations | Audit/Ops | PARTIALLY_IMPLEMENTED | Audit hub 2026-12-12 | `/audit-log` | FE-local activity monitoring with review queue; no server monitoring |
| TA-02-02-01 | 2.2 مدير المخازن | Add products | Products | NOT_IMPLEMENTED | Repo inspection | `/products` | No create flow |
| TA-02-02-02 | 2.2 مدير المخازن | Edit products per permissions | Products | NOT_IMPLEMENTED | Repo inspection | product detail | Read-only mock detail |
| TA-02-02-03 | 2.2 مدير المخازن | Receive goods | Goods Receipts | VERIFIED (FE) | Chrome walk-1796737320692 + partial-receive UX 2026-12-08; dashboard hub + receive/edit/reverse popups + `/goods-receipts/[id]` browser walk 2026-12-12 (partial + damaged + edit + reversal, EN/AR) | `goods-receipts-store`, `components/goods-receipts/*`, `lib/purchasing/goods-receipts-hub` (PO deep-link `?po=` auto-open; `?gr=` → record page) | FE posts ledger; header-only edit after posting; quantity corrections via reversal (stock must still be on hand); role not enforced |
| TA-02-02-04 | 2.2 مدير المخازن | Add stock | Stock | IMPLEMENTED | Unit + ops UI 2026-12-02 | `receiveStock`, `/stock-adjustments` | FE only; role not enforced |
| TA-02-02-05 | 2.2 مدير المخازن | Issue/stock out | Stock | IMPLEMENTED | Unit + sales + ops UI 2026-12-02 | `issueStock`, sales post | FE only; role not enforced |
| TA-02-02-06 | 2.2 مدير المخازن | Transfer between warehouses | Transfers | IMPLEMENTED | Unit batch + multi-line UI 2026-12-02 | `transferStockBatch`, `/stock-transfers` | FE snapshot/restore; role not enforced |
| TA-02-02-07 | 2.2 مدير المخازن | Perform stocktaking | Stocktaking | IMPLEMENTED | Unit + cross-module 2026-12-03 | `stocktaking-store`, `stocktaking-integration`, `/stocktaking` | FE lifecycle + cross-module; see `STOCKTAKING_CROSS_MODULE_INTEGRATION_REPORT.md` |
| TA-02-02-08 | 2.2 مدير المخازن | Monitor stock balances | Inventory | PARTIALLY_IMPLEMENTED | Unit + UI + SoT | WH details, overview, low-stock | Live ledger; formal reports missing |
| TA-02-02-09 | 2.2 مدير المخازن | Monitor low & slow-moving items | Inventory | PARTIALLY_IMPLEMENTED | Unit + live UI | `/low-stock`, `inventory-low-stock` | Low-stock live; slow-moving not implemented |
| TA-02-02-10 | 2.2 مدير المخازن | Monitor stock movements | Movements | IMPLEMENTED | Unit + KPIs/filters/export 2026-12-02 | `/stock-movements`, `inventory-operations` | FE ledger; not server audit |
| TA-02-03-01 | 2.3 قسم المبيعات | Manage customers | Customers | IMPLEMENTED_UNVERIFIED | customer details 2026-12-03 | `/customers`, `/customers/[id]` | FE CRUD + profile; browser-local |
| TA-02-03-02 | 2.3 قسم المبيعات | Create quotations | Sales | IMPLEMENTED_UNVERIFIED | quotations-store + directory 2026-12-03 | `/quotations`, highlight `?qt=` | FE draft/lifecycle; email/WA BLOCKED |
| TA-02-03-03 | 2.3 قسم المبيعات | Issue sales invoices | Sales | IMPLEMENTED_UNVERIFIED | sales-invoices-store + settlement 2026-12-03; hub + record page 2026-12-11 (`sales-invoices-hub.test.ts`) | `/sales-invoices`, `/sales-invoices/[id]` (legacy `?si=` redirects) | FE post/cancel/settlement; no server authz |
| TA-02-03-04 | 2.3 قسم المبيعات | Record sales returns | Sales | IMPLEMENTED_UNVERIFIED | sales-returns-store 2026-12-03 | `/sales-returns`, `?sr=` | Restock + AR credit projection |
| TA-02-03-05 | 2.3 قسم المبيعات | Follow sales operations | Sales | PARTIALLY_IMPLEMENTED | directories + customer tabs + activity 2026-12-03 | sales + `/customers/[id]` | FE lists/history; no dedicated ops cockpit |
| TA-02-03-06 | 2.3 قسم المبيعات | Follow customer balances | Finance/AR | PARTIALLY_IMPLEMENTED | customer-ar.ts 2026-12-03 | `/customer-balances`, customer detail | FE projection only — not server AR |
| TA-02-03-07 | 2.3 قسم المبيعات | Search products & prices | Products/Pricing | NOT_IMPLEMENTED | Repo inspection | global-search, products | Nav search ≠ product search |
| TA-02-04-01 | 2.4 قسم الحسابات | Record receipts | Finance | IMPLEMENTED | E2E A/F + party-first post 2026-12-04 | `/receipts-payments`, `receipts-payments-store` | Draft/post/void; SI link; FE compensating rollback |
| TA-02-04-02 | 2.4 قسم الحسابات | Record payments | Finance | IMPLEMENTED | E2E D/E overpayment 2026-12-04 | `/receipts-payments` | PI link; overpayment blocked; bank/cash insufficient mapped |
| TA-02-04-03 | 2.4 قسم الحسابات | Manage cashbox | Cashboxes | IMPLEMENTED | E2E F 2026-12-04 | `/cashboxes`, `cashboxes-store` | Create + movements + balance; FE only |
| TA-02-04-04 | 2.4 قسم الحسابات | Manage bank accounts | Banks | IMPLEMENTED | E2E G transfer 2026-12-04 | `/bank-accounts`, `transferBetweenBankAccounts` | CRUD + same-currency transfers; FE only |
| TA-02-04-05 | 2.4 قسم الحسابات | Customer balances | AR | IMPLEMENTED | E2E A/I 2026-12-04 | `/customer-balances`, `finance-balances` | Posted SI − returns − receipts by currency |
| TA-02-04-06 | 2.4 قسم الحسابات | Supplier balances | AP | IMPLEMENTED | E2E D/E 2026-12-04 | `/supplier-balances` | Posted PI − payments; aging panel |
| TA-02-04-07 | 2.4 قسم الحسابات | Issue account statements | Statements | IMPLEMENTED | E2E A/D + reports 2026-12-04; statement pages browser check 2026-12-11 | `/reports/financial/customer-statements[/id]`, `/reports/financial/supplier-statements[/id]`, customer/supplier detail | Derived statements per currency with opening row + running balance + period; FE projection |
| TA-02-04-08 | 2.4 قسم الحسابات | Debt aging | Aging | IMPLEMENTED | E2E H as-of 2026-12-04 | `customer-ar`, `accounts-payable`, reports | AR/AP as-of date-aware; FIFO unallocated |
| TA-02-04-09 | 2.4 قسم الحسابات | Extract financial reports | Reports | IMPLEMENTED | E2E I + CSV 2026-12-04; hub + 7 report pages 2026-12-11 | `/reports/financial` hub + inner pages, `financial-reports-hub.ts` | PDF/Print/Excel via DocumentExportMenu per report; no GL statements |
| TA-02-05-01 | 2.5 قسم المشتريات | Create purchase orders | Purchasing | IMPLEMENTED | Unit + acceptance | `purchase-orders-store`, `/purchase-orders` | FE create/lines/status; see `PURCHASING_MANAGEMENT_COMPLETION_REPORT.md` |
| TA-02-05-02 | 2.5 قسم المشتريات | Manage suppliers | Suppliers | PARTIALLY_IMPLEMENTED | UI inspection | `/suppliers` | Frontend CRUD-like in-memory |
| TA-02-05-03 | 2.5 قسم المشتريات | Record import operations | Import | NOT_IMPLEMENTED | Repo inspection | import routes | Placeholder |
| TA-02-05-04 | 2.5 قسم المشتريات | Track shipments | Import | NOT_IMPLEMENTED | Repo inspection | `/import-shipments` | Placeholder (dashboard shipment card is mock display) |
| TA-02-05-05 | 2.5 قسم المشتريات | Record container data | Import | NOT_IMPLEMENTED | Repo inspection | `/import-shipments` | Placeholder |
| TA-02-05-06 | 2.5 قسم المشتريات | Record freight/insurance/customs/expenses | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts` + browser 2026-12-11 | `/import-costs/[id]` charges editor | 8 charge kinds incl. admin / clearance / port / local transport; USD or EGP (rate) + reference; FE local |
| TA-02-05-07 | 2.5 قسم المشتريات | Allocate import costs to items | Import Costs | IMPLEMENTED_UNVERIFIED | unit + browser 2026-12-11 | `/import-costs/[id]` allocation table | Review → approve workflow; see §33 |
| TA-02-05-08 | 2.5 قسم المشتريات | Track shipment status | Import | NOT_IMPLEMENTED | Repo inspection | `/import-shipments` | Placeholder |

---

### 4.3 Spare parts & product catalog

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-03-00 | إدارة الأصناف وقطع الغيار | Integrated parts/products module | Products | PARTIALLY_IMPLEMENTED | `npm test` + build | `/items`, `items-store`, `ITEMS_MODULE_IMPLEMENTATION.md` | Frontend CRUD+details localStorage; spare/engines separate & incomplete |
| TA-03-01-01 | 3.1 بيانات الصنف | Item code | Products | PARTIALLY_IMPLEMENTED | unit tests | `CatalogItem.itemCode`, items-store | Browser-local persist; duplicate prevention |
| TA-03-01-02 | 3.1 بيانات الصنف | Arabic name | Products | PARTIALLY_IMPLEMENTED | unit tests | items wizard/detail | Browser-local persist |
| TA-03-01-03 | 3.1 بيانات الصنف | English name | Products | PARTIALLY_IMPLEMENTED | unit tests | items wizard/detail | Browser-local persist |
| TA-03-01-04 | 3.1 بيانات الصنف | Manufacturer | Products | PARTIALLY_IMPLEMENTED | UI + store | items list/filter/wizard | Browser-local persist |
| TA-03-01-05 | 3.1 بيانات الصنف | Country of origin | Products | PARTIALLY_IMPLEMENTED | UI + store | items list/filter/wizard | Browser-local persist |
| TA-03-01-06 | 3.1 بيانات الصنف | OEM Number | Products | PARTIALLY_IMPLEMENTED | unit tests | items search + identity tab | Spare specialized workflows incomplete |
| TA-03-01-07 | 3.1 بيانات الصنف | Part Number | Products | PARTIALLY_IMPLEMENTED | unit tests | items + `/spare-parts/[id]` | Legacy `/products/[partNumber]` redirects |
| TA-03-01-08 | 3.1 بيانات الصنف | Linked engine type | Products | PARTIALLY_IMPLEMENTED | UI inspection | spare↔engine demo links | Presentation links only; not verified ops |
| TA-03-01-09 | 3.1 بيانات الصنف | Product image | Products | PARTIALLY_IMPLEMENTED | UI inspection | Items thumb/placeholder + disabled upload tile | No media storage / upload API |
| TA-03-01-10 | 3.1 بيانات الصنف | Unit of measure | Products | PARTIALLY_IMPLEMENTED | UI + store | items wizard/detail | Browser-local persist |
| TA-03-01-11 | 3.1 بيانات الصنف | Minimum stock | Products | PARTIALLY_IMPLEMENTED | `items-overview.test.ts` + browser 2026-12-11 | items hub stock-health card, table on-hand/min meter, detail warehouse card | Ledger on-hand vs min (no-ledger items counted separately); FE ledger only |
| TA-03-01-12 | 3.1 بيانات الصنف | Cost price | Products | PARTIALLY_IMPLEMENTED | unit tests + browser 2026-12-11 | items pricing tab/wizard; hub/table cost column masked by `item_cost` visibility | Local persist; zero cost = missing (TA2-PFI-AC-04); FE masking ≠ server authz |
| TA-03-01-13 | 3.1 بيانات الصنف | Selling price | Products | PARTIALLY_IMPLEMENTED | unit tests + browser 2026-12-11 | items pricing tab/wizard; detail §27 card (USD × approved rate vs stored EGP), EGP-drift KPI | Local persist; drift flags only — repricing stays on `/automatic-repricing` |
| TA-03-01-14 | 3.1 بيانات الصنف | Item status | Products | PARTIALLY_IMPLEMENTED | unit tests | `setItemStatus` + confirm dialog | Local persist; history kept |
| TA-03-02-01 | 3.2 البحث | Search by name | Products | IMPLEMENTED_UNVERIFIED | global-product-search.test.ts 2026-12-03 | topbar + `catalog-query` | FE; 100k/<2s not claimed |
| TA-03-02-02 | 3.2 البحث | Search by item code | Products | PARTIALLY_IMPLEMENTED | unit tests | items directory | Client-side demo |
| TA-03-02-03 | 3.2 البحث | Search by Part Number | Products | PARTIALLY_IMPLEMENTED | unit tests | items + spare directories | Client-side demo |
| TA-03-02-04 | 3.2 البحث | Search by OEM Number | Products | PARTIALLY_IMPLEMENTED | unit tests | items + spare directories | Client-side demo |
| TA-03-02-05 | 3.2 البحث | Search by Serial Number | Products | PARTIALLY_IMPLEMENTED | unit tests | linked engine serial in `filterItems` | Demo linkage only |
| TA-03-02-06 | 3.2 البحث | Search by Barcode | Products | PARTIALLY_IMPLEMENTED | unit tests | items directory | Client-side demo |
| TA-03-02-07 | 3.2 البحث | Search suitable for large catalogs | Products | NOT_IMPLEMENTED | Repo inspection | — | No indexed search; 100k scale unmet |

---

### 4.4 Marine engines

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-04-01 | إدارة المحركات البحرية | Independent engines module | Engines | IMPLEMENTED | system A–J + acceptance 2026-12-02 | `/marine-engines`, `engines-directory` (dashboard-style hub 2026-12-11) | Independent module + nav; FE persist only |
| TA-04-02 | بيانات المحرك | Manufacturer, model, year, HP, serial, origin, basics | Engines | IMPLEMENTED | unit + system tests | `MarineEngineRecord`, wizard form, validation | Required fields + unique serial; browser persist |
| TA-04-03 | ربط المحرك بقطع الغيار | Compatible parts for engine | Engines/Products | IMPLEMENTED | evidence store + acceptance 2026-12-02 | `engine-compatibility-store` → `compatibleEngineIds` | Verified evidence only; purchase never auto-links |
| TA-04-04 | ربط المحرك بقطع الغيار | Alternative parts via engine | Engines | IMPLEMENTED | `alternativePartsForEngine` + system test C | spare `alternativeLinks` (distinct from compatibility) | Via spare links; not engine sales graph |
| TA-04-05 | ربط المحرك بقطع الغيار | Parts linked to a model | Engines | IMPLEMENTED | system B/C/I + `engines-overview.test.ts` 2026-12-11 | `modelPartsForEngine` + engine record “Model parts” tab | Same manufacturer+model across serials; sibling-only parts flagged for review, never auto-linked; no server model index |
| TA-04-06 | ربط المحرك بقطع الغيار | Sales history for engine when available | Engines/Sales | IMPLEMENTED | relatedSalesForEngine + UI 2026-12-02; EGP trend/doc list + `engines-overview.test.ts` 2026-12-11 | `engines-overview.ts` (`salesDocumentsOf`, `engineSalesTrend`), engine record sales tab, hub “Related sales” KPI | Posted invoices − posted returns of compatible spares, EGP at approved dated FX (TA2-PFI basis); margin behind `profitability` visibility (TA2-CVP); a part fitting several engines counts per engine, hub KPI counts each part once; no dedicated engine sale doc |

---

### 4.5 Warehouses & inventory

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-05-01 | إدارة المخازن والمخزون | Multi-warehouse independent management | Warehouses | PARTIALLY_IMPLEMENTED | Unit + UI; delete `has-stock` guard 2026-12-02; `warehouses-hub.test.ts` + in-app browser EN/AR/mobile 2026-12-12 | `warehouses-store`, `/warehouses`, `/warehouses/[id]`, `warehouses-hub.ts` | FE persist; no server; see WAREHOUSE_TECHNICAL_ANNEX_AUDIT.md. 2026-12-12: dashboard-style hub (KPIs, stock-by-warehouse donut, company in/out flow excluding transfers, operations tiles, register with health/in-out/last movement, needs-attention, recent movements, inter-warehouse transfers, cross-warehouse balances) and record page (profile, stock health, 6-month flow, top items, attention, operations deep-linked with warehouse pre-selected, stock/ledger/transfers/stocktaking/activity tabs). Ledger scoping now by owning warehouse only (no transfer double count) |
| TA-05-02 | أمثلة للمخازن | Support warehouse types (main/new/used/engines) | Warehouses | PARTIALLY_IMPLEMENTED | UI | `WarehouseKind` + seeds | Illustrative taxonomy |
| TA-05-03 | عمليات المخزون | Add stock | Inventory | IMPLEMENTED | Unit + ops UI 2026-12-02 | `receiveStock`, `/stock-adjustments` receive | FE localStorage; role not enforced 2026-12-12: `/stock-adjustments` dashboard hub + brand operation popup (`stock-op-dialog.tsx`, `?mode=&warehouseId=` deep link); `stock-adjustments-hub.test.ts`. |
| TA-05-04 | عمليات المخزون | Goods receipt | Inventory | VERIFIED (FE) | Integrated Chrome GR-0013/14/15 2026-12-05; reversal posts `goods-receipt-reversal` adjustment movements (unit tests 2026-12-12) | `goods-receipts-store`, `goods-receipts-store.test.ts`, `goods-receipts-hub.test.ts`, `inventory-purchasing-scenarios.test.ts` | FE; full + partial receive verified in `azzam-chrome-qa` |
| TA-05-05 | عمليات المخزون | Stock issue | Inventory | IMPLEMENTED | Unit + sales-inventory + ops UI 2026-12-02 | `issueStock`, sales post, `/stock-adjustments` | FE idempotent; no server authz 2026-12-12: issue mode in `/stock-adjustments` popup (available-qty guard unchanged). |
| TA-05-06 | عمليات المخزون | Transfer between warehouses | Transfers | IMPLEMENTED | Batch skipActivity + rollback test 2026-12-03 | `transferStock`/`transferStockBatch`, `/stock-transfers` | Snapshot/restore FE; not server ACID 2026-12-12: `/stock-transfers` hub + transfer popup (`?from=`/`?to=`) + document page `/stock-transfers/[id]` (lines, paired legs, activity); `stock-transfers-hub.test.ts`. |
| TA-05-07 | عمليات المخزون | Stock adjustment | Adjustments | IMPLEMENTED | Unit + count UI + stocktaking 2026-12-02 | `/stock-adjustments`, `stocktaking-store` | Count→diff; FE only 2026-12-12: adjustment mode in brand popup; register/charts in `/stock-adjustments` hub; balance-after inferred from ledger. |
| TA-05-08 | عمليات المخزون | Periodic stocktaking | Stocktaking | IMPLEMENTED | Unit + cross-module + **Chrome `:3464` STK-0001 Posted** 2026-12-06 | `stocktaking-store`, `stocktaking-reports`, `/stocktaking`, `/dashboard`, `/reports/inventory` | Snapshot→count→approve→post→ledger; FE-local; see FINAL_ANNEX_COMPLIANCE_AND_IMPLEMENTATION_REPORT 2026-12-12: `/stocktaking` hub (pipeline, periodic vs surprise, variance by WH), brand create popup, session page banner; workflow logic unchanged; `stocktaking-hub.test.ts`. |
| TA-05-09 | عمليات المخزون | Surprise stocktaking | Stocktaking | IMPLEMENTED | Unit + cross-module + reports + Chrome engine parity 2026-12-04 | same engine, `kind=surprise` | Same limitations as TA-05-08 2026-12-12: surprise kind tile in create popup; periodic vs surprise card on hub. |
| TA-05-10 | عمليات المخزون | Item movement history | Movements | IMPLEMENTED | Unit + ops UI + deep-link itemId/warehouse 2026-12-04 | `/stock-movements`, `inventory-operations`, item inventory panel | Ledger list + KPIs; FE persist 2026-12-12: `/stock-movements` hub + movement record page `/stock-movements/[id]` (balance before/after, paired transfer leg, other movements of item, activity); `stock-movements-hub.test.ts`. |
| TA-05-11 | عمليات المخزون | Current balance per warehouse | Inventory | PARTIALLY_IMPLEMENTED | Unit + SoT helper + UI | `inventory-stock-store`, `item-on-hand` | Unified display; reserved marked not tracked 2026-12-04 |
| TA-05-12 | تقارير المخزون | Qty per item | Reports/Inventory | IMPLEMENTED | Unit + UI 2026-12-02 | `inventory-reports`, `/reports/inventory` | Ledger-only; FE persist; +adjustments/purchase-receipts tabs 2026-12-03 |
| TA-05-13 | تقارير المخزون | Current inventory value | Reports/Inventory | PARTIALLY_IMPLEMENTED | Unit + UI | catalog cost × ledger | Honest estimate; not accounting valuation |
| TA-05-14 | تقارير المخزون | Low stock items | Inventory | IMPLEMENTED | Unit + `/low-stock` DateRange/Import/Export/WH 2026-12-04 | `buildLowStockReport`, `low-stock-directory` | WH-scoped ledger; browser QA AR 2026-12-12: `/low-stock` dashboard hub (`low-stock-hub.tsx`, severity/WH/top-shortage cards, coverage + days of cover); `low-stock-hub.test.ts`. |
| TA-05-15 | تقارير المخزون | Slow-moving items | Reports | IMPLEMENTED | Unit + UI + link from `/low-stock` 2026-12-04 | slow-moving report | Configurable inactivity |
| TA-05-16 | تقارير المخزون | Best-selling items | Reports | IMPLEMENTED | Report + sales-inventory tests 2026-12-02 | inventory-reports + sales stores | FE net sold; not server history |
| TA-05-17 | تقارير المخزون | Fast-moving items | Reports | IMPLEMENTED | Unit + UI | fast-moving report | Issue vs outbound modes |
| TA-05-18 | تقارير المخزون | Stock movement reports | Reports | IMPLEMENTED | Unit + UI | movement report | Adjustment balance-after null |
| TA-05-19 | تقارير المخزون | Inter-warehouse transfer reports | Reports | IMPLEMENTED | Unit + UI | transfer report | Paired complete/incomplete 2026-12-12: transfers hub routes/trend + transfer document pages. |

---

### 4.6 Purchasing & import

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-06-00 | إدارة المشتريات والاستيراد | Full purchase/import cycle | Purchasing | VERIFIED (FE) | Integrated Chrome PO→GR→PI→PAY 2026-12-05 | purchasing routes + stores | FE cycle verified; import shipment depth separate; no server |
| TA-06-01-UX | 6.1 + CR-PI-02 | PO active employee workflow retired | Purchasing | IMPLEMENTED (FE UX) | Chrome + `purchase-invoice-unified-workflow.test.ts` | Nav `retired`, `/purchase-invoices` primary, legacy `/purchase-orders` archive | Commitment PO retained under direct PI; see `PURCHASE_INVOICE_UNIFIED_WORKFLOW_REPORT.md`. 2026-12-11: `/purchase-invoices` rebuilt as dashboard hub (banner, 6 KPIs in EGP base, purchases trend, payment-status donut, AP aging, filtered table, quick actions, due/overdue list) and `/purchase-invoices/[id]` record page (KPIs, process stepper draft→approval→posted→received→paid, lines with received qty, payments, receipts, activity, void with confirm); `purchase-invoices-hub.ts` + test **2026-12-11 (add/edit popup):** create popup redesigned (brand modal, 4-step wizard, live summary + TA2-APW approval hint); draft **edit** for direct (`updateDirectPurchaseInvoiceDraft` + receipt-safe commitment-PO sync `syncDirectInvoiceCommitmentOrder`) and matched (`updatePurchaseInvoiceDraft`, qty ≤ received−invoiced) invoices; Edit actions in list row + record banner; activity logged with actor + ISO time; `purchase-invoice-draft-edit.test.ts`. FE-local only. **2026-12-12 — CR-PI-03 (owner request: "purchase orders become purchase invoices across the whole system"):** `/purchase-orders` now redirects to `/purchase-invoices`; `/purchase-orders/[id]` resolves to the purchase invoice that carries the order (`purchase-document-ref.ts` → `purchaseInvoiceForOrder` / `purchaseDocumentRef`), or offers "Create purchase invoice" when a legacy order has none. Goods receipts, shipments, containers, import costs, supplier hub/record (Orders tab removed, PO column removed from invoices tab, duplicate order rows dropped from recent docs / activity), item purchase history, supplier price history (orders with a posted invoice no longer duplicate the invoice prices), purchasing and inventory reports, and the dashboard shortcut show and link the invoice number; labels renamed EN/AR. The PO record remains the internal commitment that anchors receiving, shipments and stock, so §6.1 data (number, supplier, date, currency + FX snapshot, lines, qty, prices, total, status) is still stored. **Conflict:** Annex 01 §6.1 lists the purchase order as a user-facing document; this CR hides it — owner sign-off on CR-PI-03 required. FE-local only; not VERIFIED (no UAT). |
| TA-06-01-01 | 6.1 أمر الشراء | PO number | Purchasing | IMPLEMENTED | Unit + acceptance | `allocateDocumentNumber`, `purchase-orders-store` | Settings-backed FE numbering; employee create via PI commitment |
| TA-06-01-02 | 6.1 أمر الشراء | Supplier on PO | Purchasing | IMPLEMENTED | Unit + acceptance | PO create + supplier link | Active supplier required |
| TA-06-01-03 | 6.1 أمر الشراء | Purchase date | Purchasing | IMPLEMENTED | Unit tests | `orderDate` | — |
| TA-06-01-04 | 6.1 أمر الشراء | Currency | Purchasing | IMPLEMENTED | Acceptance E | USD/EGP + FX snapshot | Snapshot not rewritten on FX change |
| TA-06-01-05 | 6.1 أمر الشراء | Line items | Purchasing | IMPLEMENTED | Details page + matching/landed 2026-12-02 | Store lines + `/purchase-orders/[id]` tabs (3-way match, landed columns) | Legacy dashboard/seed PO ids remain read-only fallback |
| TA-06-01-06 | 6.1 أمر الشراء | Quantities | Purchasing | IMPLEMENTED | Unit + acceptance | Ordered/received/outstanding | — |
| TA-06-01-07 | 6.1 أمر الشراء | Purchase prices | Purchasing | IMPLEMENTED | Unit + acceptance | Unit price + line total + GR unitCost snapshot | — |
| TA-06-01-08 | 6.1 أمر الشراء | PO total | Purchasing | IMPLEMENTED | Unit tests | `purchaseOrderTotal` | — |
| TA-06-01-09 | 6.1 أمر الشراء | PO status | Purchasing | IMPLEMENTED | Unit + acceptance | Lifecycle + GR status updates | — |
| TA-06-02-01 | 6.2 متابعة الشحنة | Container number | Import | IMPLEMENTED_UNVERIFIED | import shipment details 2026-12-03 | container meta + form | FE persist |
| TA-06-02-02 | 6.2 متابعة الشحنة | Shipping company | Import | IMPLEMENTED_UNVERIFIED | import shipment fields 2026-12-03 | `shippingCompany` | FE |
| TA-06-02-03 | 6.2 متابعة الشحنة | Loading port | Import | IMPLEMENTED_UNVERIFIED | import shipment fields 2026-12-03 | `loadingPort` | FE |
| TA-06-02-04 | 6.2 متابعة الشحنة | Arrival port | Import | IMPLEMENTED_UNVERIFIED | import shipment fields 2026-12-03 | `arrivalPort` | FE |
| TA-06-02-05 | 6.2 متابعة الشحنة | Ship date | Import | IMPLEMENTED | shipDate on store/form/detail + status UI | `import-shipments-store`, closure test | FE-local |
| TA-06-02-06 | 6.2 متابعة الشحنة | ETA | Import | IMPLEMENTED_UNVERIFIED | expectedArrivalDate | form + details | FE |
| TA-06-02-07 | 6.2 متابعة الشحنة | Shipment status | Import | IMPLEMENTED_UNVERIFIED | status enum + UI 2026-12-03 | `/import-shipments/[id]` | Dashboard mock still separate |
| TA-06-03-01 | 6.3 توزيع تكاليف الاستيراد | Record goods value / freight / insurance / customs / admin / other | Import Costs | IMPLEMENTED | import-costs-store + tests 2026-12-02; workflow tests 2026-12-11 | `/import-costs`, `/import-costs/[id]` | Goods value from shipment lines; charge kinds freight / insurance / customs / clearance / port / local transport / admin / other (2026-12-11); FE local |
| TA-06-03-02 | 6.3 توزيع تكاليف الاستيراد | Allocate costs to items for final unit cost | Import Costs | IMPLEMENTED | `import-landed-cost.test.ts` 2026-12-02 | `approveImportCostAllocation` → `lastLandedCost*` | Value/qty/weight/manual; does not rewrite PO unit price |

---

### 4.7 Suppliers

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-07-01 | إدارة الموردين | Integrated supplier profile | Suppliers | PARTIALLY_IMPLEMENTED | Dashboard hub 2026-12-11 | `suppliers-hub.ts` (+5 tests), `suppliers-overview.tsx`, `supplier-details-view.tsx` (11 tabs) | `/suppliers` dashboard (KPIs, purchases vs payments, AP aging, top payables, sourcing, recent docs, paged table) + record tabs; all from posted PIs/payments/POs in browser stores — no server AP |
| TA-07-02 | بيانات المورد | Name, country, phone, email, WhatsApp, bank, basics | Suppliers | PARTIALLY_IMPLEMENTED | UI + tests 2026-10-21 | `types/supplier.ts`, 6-step wizard, form dialog, code/contact/commercial | Fields + validation; localStorage master CRUD + browser docs/audit adapters — see IMPLEMENTATION.md |
| TA-07-03 | سجل المورد | Purchase orders history | Suppliers | PARTIALLY_IMPLEMENTED | Orders tab 2026-12-11 | `buildSupplierProfile().orders` | Live PO store; open value = remaining qty × price; received % ; browser-local only |
| TA-07-04 | سجل المورد | Purchases history | Suppliers | PARTIALLY_IMPLEMENTED | Invoices tab 2026-12-11 | `supplier-details-view` invoices tab | All PI statuses listed; only posted count toward AP; settlement paid/partial/open |
| TA-07-05 | سجل المورد | Payments history | Suppliers | PARTIALLY_IMPLEMENTED | Payments tab 2026-12-11 | `buildSupplierProfile().payments` → `/receipts-payments/[id]` | Posted supplier payments; payments linked to void PIs excluded; not bank recon |
| TA-07-06 | سجل المورد | Current balance | Suppliers | PARTIALLY_IMPLEMENTED | Hub KPIs 2026-12-11 | `listApAgingRows` via `suppliers-hub.ts` | Outstanding/advance per currency (USD/EGP), USD equivalent only for charts; FX-missing flagged |
| TA-07-07 | سجل المورد | Account statement | Suppliers | PARTIALLY_IMPLEMENTED | Statement tab 2026-12-11 | `buildSupplierStatement` | Per-currency opening/purchases/payments/closing + running payable; from/to filter; export |
| TA-07-08 | سجل المورد | Transaction history | Suppliers | PARTIALLY_IMPLEMENTED | Activity tab 2026-12-11 | `SupplierActivityPanel` + recent docs card | Browser-local activity log; not a server audit trail |
| TA-07-09 | إدارة الموردين | Persistence of supplier data | Suppliers | PARTIALLY_IMPLEMENTED | Tests 2026-10-21 | `supplier-persist.ts`, `suppliers-store.ts`, `supplier-documents.ts`, `supplier-audit.ts` | Browser localStorage + IndexedDB adapters; not multi-user DB / DMS / RBAC — see `docs/SUPPLIER_MODULE_IMPLEMENTATION.md` |

---

### 4.8 Customers

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-08-01 | إدارة العملاء | Integrated customer profile | Customers | VERIFIED (FE) | unit `customers-hub.test.ts` + browser EN/AR/mobile 2026-12-11 | `/customers` (dashboard hub), `/customers/[id]`, `customers-overview.tsx`, `customer-details-view.tsx` | Hub: banner, 6 KPIs, sales-vs-collections, aging, operations, accounts table, top customers, payment mix. Profile: 9 tabs (overview, statement, invoices, quotations, returns, receipts, purchases, profitability, activity); FE-only |
| TA-08-02 | بيانات العميل | Name, phone, address, optional tax id, basics | Customers | VERIFIED (FE) | create/edit/delete browser 2026-12-11; `customers-csv-import.test.ts` | `customer-dialogs.tsx`, `customers-store` (`deleteCustomer`), `customers-csv-import.ts` | Full form (code, EN/AR name, country, status, phone, WhatsApp, email, EN/AR address, optional tax id, notes); CSV import with preview/validation; delete blocked when documents exist (deactivate instead) |
| TA-08-03 | سجل العميل | Purchases / invoices / payments / returns | Customers | VERIFIED (FE) | unit `customers-hub.test.ts` + browser EN/AR/mobile 2026-12-11 | `customers-hub.ts` `buildCustomerProfile`, detail tabs | Invoices (settlement + aging + collect link), quotations, returns (credit), receipts (allocation), purchased items; posted docs only |
| TA-08-04 | سجل العميل | Outstanding balance & last transaction | Customers | VERIFIED (FE) | unit `customers-hub.test.ts` + browser EN/AR/mobile 2026-12-11 | `customer-ar.ts`, `customers-hub.ts` | Outstanding per currency (never summed), credit surplus, overdue +30d, last transaction = latest posted invoice/return/receipt |
| TA-08-05 | سجل العميل | Account statement & operations log | Customers | VERIFIED (FE) | unit `customers-hub.test.ts` + browser EN/AR/mobile 2026-12-11 | `buildCustomerStatement`, statement + activity tabs | Per-currency statement with opening balance, running balance, period totals, PDF/Print/Excel; activity from `logClientActivity` — not immutable server audit |

---

### 4.9 Sales

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-09-00 | إدارة المبيعات | Full sales cycle | Sales | VERIFIED (FE) | Integrated Chrome SI→issue→RCT→SR 2026-12-05 | quote→invoice→stock→return→AR | FE cycle Chrome-verified; email/WA BLOCKED |
| TA-09-01-01 | 9.1 عروض الأسعار | Create quotation | Quotations | IMPLEMENTED_UNVERIFIED | quotations-store.test.ts 2026-12-03 | `/quotations`, `quotations-store` | Draft create + lifecycle · 2026-12-12: dashboard hub + record page + add/edit dialog (quotations-hub.test.ts; demo QT-2026-0001 draft→sent→accepted→SI-2026-0001) |
| TA-09-01-02 | 9.1 عروض الأسعار | Add items/qty/prices & totals | Quotations | IMPLEMENTED_UNVERIFIED | quotations UI + store 2026-12-03 | directory modal + `quotationTotal` | Draft edit wired · 2026-12-12: dashboard hub + record page + add/edit dialog (quotations-hub.test.ts; demo QT-2026-0001 draft→sent→accepted→SI-2026-0001) |
| TA-09-01-03 | 9.1 عروض الأسعار | Generate PDF | Quotations | IMPLEMENTED | client PDF download 2026-12-06 | `quotation-pdf.ts` + quotations directory | Browser-generated PDF blob; not email/WA |
| TA-09-01-04 | 9.1 عروض الأسعار | Send via WhatsApp | Quotations | PARTIAL | send dialog 2026-12-12 | `quotation-record-view` SendDialog | wa.me link opens the user's own WhatsApp with prefilled text; no gateway, no delivery confirmation (AMB-02 still open) |
| TA-09-01-05 | 9.1 عروض الأسعار | Send via email | Quotations | PARTIAL | send dialog 2026-12-12 | `quotation-record-view` SendDialog | mailto opens the user's own mail app; PDF attached manually; no gateway (AMB-02 still open) |
| TA-09-02-01 | 9.2 فواتير البيع | Cash sale | Invoices | IMPLEMENTED_UNVERIFIED | sales-inventory.test.ts 2026-12-03 | post + settlement receipt | Cash → cashbox receipt. 2026-12-11: post confirm states stock + cashbox effect; record page Payments tab shows the settlement voucher |
| TA-09-02-02 | 9.2 فواتير البيع | Credit sale | Invoices | VERIFIED (FE) | SI-2026-0002 Chrome 2026-12-05 | paymentMethod credit | Credit + AR; receipt separate |
| TA-09-02-03 | 9.2 فواتير البيع | Bank transfer sale | Invoices | IMPLEMENTED_UNVERIFIED | sales-invoices-store settle 2026-12-03 | bank_transfer → bank receipt | Uses active bank account. 2026-12-11: same confirm + Payments tab as cash |
| TA-09-02-04 | 9.2 فواتير البيع | Invoice with customer/items/qty/prices/totals | Invoices | VERIFIED (FE) | SI create/post Chrome 2026-12-05; hub + record page EN/AR in-app browser 2026-12-11 | create/edit/post | Draft edit + stock on post. 2026-12-11: dashboard-style hub (KPIs, sales/collections trend, payment mix, open-invoice aging, top customers, filtered table/export) and record page `/sales-invoices/[id]` (progress, amounts, customer, payments, returns eligibility, stock movements, estimate profitability, activity). Form shows live totals, warehouse availability and the discount approval rule. No tax field — Annex wording “وفق إعدادات النظام” has no tax setting in scope |
| TA-09-03-01 | 9.3 مرتجعات المبيعات | Record return | Returns | VERIFIED (FE) | SR-2026-0002 Chrome 2026-12-05 | `/sales-returns`, store | Against posted invoice · 2026-12-12: rebuilt hub `/sales-returns` + record `/sales-returns/[id]` + add/edit dialog; sales-returns-hub.test.ts; demo SR-2026-0001 posted (sellable +3 only, outstanding 1,325→1,271) |
| TA-09-03-02 | 9.3 مرتجعات المبيعات | Restock per approved condition | Returns/Inventory | VERIFIED (FE) | SR sellable +2 Chrome 2026-12-05 | sellable vs damaged | Damaged skips stock · 2026-12-12: rebuilt hub `/sales-returns` + record `/sales-returns/[id]` + add/edit dialog; sales-returns-hub.test.ts; demo SR-2026-0001 posted (sellable +3 only, outstanding 1,325→1,271) |
| TA-09-03-03 | 9.3 مرتجعات المبيعات | Update stock qty | Returns/Inventory | VERIFIED (FE) | item-003 15→17 Chrome 2026-12-05 | postSalesReturn | Ledger receive sellable · 2026-12-12: rebuilt hub `/sales-returns` + record `/sales-returns/[id]` + add/edit dialog; sales-returns-hub.test.ts; demo SR-2026-0001 posted (sellable +3 only, outstanding 1,325→1,271) |
| TA-09-03-04 | 9.3 مرتجعات المبيعات | Update customer account | Returns/AR | VERIFIED (FE) | surplus USD 100 Chrome 2026-12-05 | return credits in outstanding | FE projection only · 2026-12-12: rebuilt hub `/sales-returns` + record `/sales-returns/[id]` + add/edit dialog; sales-returns-hub.test.ts; demo SR-2026-0001 posted (sellable +3 only, outstanding 1,325→1,271) |
| TA-09-03-05 | 9.3 مرتجعات المبيعات | Record financial impact | Returns/Finance | IMPLEMENTED | financialCreditAmount on post + AR | `sales-returns-store`, returns directory credit col | FE AR credit snapshot; not GL CN · 2026-12-12: rebuilt hub `/sales-returns` + record `/sales-returns/[id]` + add/edit dialog; sales-returns-hub.test.ts; demo SR-2026-0001 posted (sellable +3 only, outstanding 1,325→1,271) |

---

### 4.10 Accounting & finance

> **Finance hub UI (2026-12-11, FE only):** `/finance`, `/cashboxes`, `/bank-accounts`, `/receipts-payments`, `/customer-balances`, `/supplier-balances` rebuilt in the dashboard composition (navy banner, 6-KPI strip, section navigator, chart + table cards). New record pages: `/cashboxes/[id]`, `/bank-accounts/[id]` (statements), `/receipts-payments/[id]` (voucher with post / confirmed void). Selectors in `src/lib/finance-hub.ts` apply TA2-CFM rules: per-currency closing = opening + in − out; transfers excluded; partner capital classed as financing; opening balances explicitly classed; voided vouchers net against their original side. Browser-local projections — no server ledger, GL, or bank feed is claimed.

> **Containers module UI (2026-12-12, FE only):** `/containers` rebuilt as a dashboard-style hub (banner; 6 KPIs: active, on the water, port & customs, delayed, goods value + import charges, received + on-time %; 9-stage pipeline (TA2-CSM-02 order) that filters the register; expected vs arrived chart; arrival watch (delayed + upcoming); container register with stage-group tabs, search, document export; supplier shipments; cost by container; received vs expected). Header Import is an honest "not available" dialog; Export is CSV of the period. Add/edit popup `src/components/containers/container-form-dialog.tsx`: supplier + PO (with "Load PO lines" from open PO quantities; EGP POs converted with the PO's own FX snapshot), carrier, B/L, ISO 6346 container-number soft check + duplicate warning, seal, vessel, origin/destination, departure/ETA/actual dates with ordering checks, starting stage limited to pre-arrival stages (`INITIAL_STAGES`), contents editor, live summary (units, gross weight, planned transit, goods value) and a save checklist; unsaved-changes + cross-tab stale guards; contents/PO locked once stock is posted. New record page `/containers/[id]`: all 14 TA2-CSM-01 profile fields (customs status derived from stage), route & schedule with voyage progress, 9-step stage tracker, status history with dates/notes/actor (TA2-CSM-02-02), contents with expected / received / short / landed unit cost (TA2-CSM-03), cost breakdown by type with total, per-unit and per-item cost and worksheet link (TA2-CSM-04), receive into warehouse (direct import receipt or GR draft for PO-linked), related document references, and profitability with cost shown and revenue/COGS/margin/remaining stock marked pending `DEC-TA2-CSM-TRACE`. Stage moves use `advanceImportShipmentStage` (forward only, no lifecycle skip, received/closed need posted stock); posting a direct receipt records "Received in warehouse". **Implementation proposal (UI-level, needs client confirmation under `DEC-TA2-CSM-WF`):** closing is blocked while an existing import-cost worksheet is not approved. Gaps: damaged quantities (TA2-CSM-03-07) are not captured; container file attachments need CR-DOC-01; nothing is server-enforced.

> **Import costs add/edit popup (2026-12-12, FE only):** worksheets are created and edited in one brand popup (`src/components/import-costs/import-cost-form-dialog.tsx`), opened from the hub ("New worksheet", awaiting-shipment "Start", `?shipment=` deep link), from the draft row's Edit action in the worksheet table, and from the record page (banner Edit + charges card). It covers TA-02-05-06 / TA-06-03-01 / TA2-CSM-04 (8 charge kinds with quick-add, reference, USD/EGP with an exchange rate prefilled from the latest rate) and §33 (default method tiles, per-charge method, manual split with a balance check and split-by-value, plus a live landed-cost preview: goods, charges, uplift, average per unit, mix by charge type, largest line shares, and the allocation error shown as it happens). A pre-submit checklist gates "Save & submit"; "Save draft" keeps a draft. It has an unsaved-changes guard, a cross-tab stale guard (`useStaleFormGuard`) and Ctrl+Enter. Editing is draft-only. The record page is now read-only, with one editing path. Default charge-type labels stay bilingual on save. Tests: `src/components/import-costs/import-cost-draft.test.ts` (4/4). Not server-enforced. Approval is still not wired to TA2-APW.

> **Import shipments UI (2026-12-12, FE only):** `/import-shipments` rebuilt as a dashboard-style hub (banner + date range, Import = honest "not available" dialog, Export = CSV of the filtered set; 6 KPIs: shipments, in transit, at port/customs, delayed, goods value, received; shipments-by-stage donut (TA2-CSM-06-01); arrivals schedule expected vs arrived (TA2-CSM-06-02); tracking pipeline; register with status tabs/search/document export; arrivals watch delayed/upcoming (TA2-CSM-06-03); shipments by supplier (TA2-CSM-06-08); tracking log). New add/edit popup (supplier/PO with "load outstanding PO lines", container/seal/B/L/vessel/carrier/ports per §6.2, ship date/ETA/actual with ETA ≥ ship-date validation, initial stage, contents, notes, live summary + checklist). Record page `/import-shipments/[id]`: 9-stage Annex 02 tracker, profile incl. derived customs status (TA2-CSM-01-11), route & voyage progress, tracking history with actor + note, contents with expected/received/variance (TA2-CSM-03-06), receiving (GR for PO-linked, direct post otherwise), costing summary linking to `/import-costs`, honest profitability block (`DEC-TA2-CSM-TRACE`). **`DEC-TA2-CSM-MAP` (FE proposal):** Annex 02 stages stored as `stage` and mapped onto lifecycle status in `src/lib/import-shipment-stages.ts` (factory/preparing→draft, in transit→in_transit, port/customs→arrived, cleared/arrived/received→cleared, closed→closed); forward-only, no status skipping, received/closed require posted stock; cancel needs a reason and is blocked after receipt; contents/PO locked after stock posting. Tests `src/lib/import-shipment-stages.test.ts` (6/6). Known gaps: damaged/missing qty (TA2-CSM-03-07) not captured; related documents are free-text notes only (no file attachments); shipment currency fixed to USD like import costs; workflow not configurable (TA2-CSM-02-04 documented fixed process).

> **Containers UI (2026-12-12, FE only):** `/containers` rebuilt as a dashboard-style page over the same shipment records (`src/components/import-shipments/containers-overview.tsx`): 6 KPIs (containers, on the water, in customs, import charges, avg. transit, on-time rate), container board cards grouped Active / On the water / At port-customs / Received / All with search (TA2-CSM-06-01), cost by container goods vs charges with uplift (TA2-CSM-06-04/05), honest profitability block (TA2-CSM-06-06, `DEC-TA2-CSM-TRACE`), item quantities by container (TA2-CSM-06-07), received vs expected (TA2-CSM-06-09), delayed containers (TA2-CSM-06-03), CSV export of the period. Cost figures hidden for personas without `item_cost` visibility. Replaces `containers-summary-workspace.tsx`.

> **Import costs UI (2026-12-11, FE only):** `/import-costs` rebuilt as a dashboard-style hub (banner, 6 KPIs: worksheets, awaiting review, approved, charges, goods value, landed uplift; charges-by-type donut; goods vs charges trend with uplift %; costing workflow pipeline; worksheet table with status tabs, search, document export; shipments awaiting costing; cost by shipment (TA2-CSM-06-04/05); allocation log). Header Import is an honest "not available" dialog; Export is CSV of the filtered set. New record page `/import-costs/[id]`: shipment profile (§6.2), cost structure, allocation record, charges editor (8 kinds, USD/EGP with rate, reference, per-charge method), manual shares with balance check, live/frozen allocation per item, receive & stock actions, and the review workflow (submit → return with reason / approve → catalog landed cost). `?shipment=` deep links open the shipment's worksheet or start one. Cost visibility (TA2-CVP `item_cost`) hides the module for restricted demo personas — UI masking only. Selectors: `src/lib/import-costs-overview.ts`; tests `src/lib/import-costs-workflow.test.ts` (5/5). Known limits: approval is not wired to the TA2-APW rule engine (no `import_cost` operation type yet); allocation does not update WAC/stock valuation or post GL; one worksheet per shipment.

> **Fiscal years UI (2026-12-11, FE only):** `/fiscal-years` rebuilt in the same composition (current FY KPIs, monthly sales vs purchases for the current FY, fiscal calendar with progress, all-years table + CSV export, create dialog with suggested contiguous period and live length / range validation). New record page `/fiscal-years/[id]`: per-FY results (posted sales / purchases / receipts / payments per currency; USD gross-profit estimate — no net profit, DEC-TA2-GL-01), per-currency cash position, pre-closing checklist (TA2-FYC-03: drafts dated in FY, year not ended, earlier FY still open, cash reconciliation, missing cost/FX, next FY for carry-forward), live vs frozen closing snapshot, opening balances with closing-vs-opening variance (TA2-FYC-02-03), audit trail with actor + datetime, and a confirmed close dialog (explicit acknowledgement; warnings carried, not blocking, while `DEC-TA2-FY-CLOSE` is pending). Selectors: `src/lib/fiscal-year-hub.ts` (+ tests). Known limits: the snapshot captures balances at the moment of closing, not back-dated to FY end; partner capital total is stored without a currency split; import charges are not reported per FY (no currency on import-cost records); the shared `fiscalYear` date preset is still a fixed Jul–Jun range, not read from the FY master (TA2-FY-AC-04 gap).

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-10-01-01 | 10.1 الصندوق | Daily cash movement | Cashboxes | VERIFIED (FE) | Annex Chrome retest 2026-12-05 | `/cashboxes`, `finance-reports` | Movements from posted vouchers/transfers; FE local |
| TA-10-01-02 | 10.1 الصندوق | Receipts & payments in cashbox | Cashboxes | VERIFIED (FE) | Chrome RCT/PAY draft→post 2026-12-05 | `__applyCashboxMovement` | Linked via vouchers; no GL |
| TA-10-01-03 | 10.1 الصندوق | Current cash balance & statement | Cashboxes | VERIFIED (FE) | CB-MCP-AUD 100→290 + statement 2026-12-05 | `/cashboxes/[id]` statement (opening → running balance → closing, PDF/print/Excel) + `/reports/financial` | Finance hub 2026-12-11: statement categories (collection / payment / partner capital / opening / transfer), `finance-hub.test.ts`; FE only |
| TA-10-02-01 | 10.2 البنوك | Manage bank accounts | Banks | VERIFIED (FE) | BANK-QA-B create 2026-12-05 | `/bank-accounts` | CRUD + opening; FE only |
| TA-10-02-02 | 10.2 البنوك | Record bank movements & balances | Banks | VERIFIED (FE) | RCT-0003/PAY-0004 Chrome 2026-12-05 | bank-accounts-store | Via receipts/payments/transfers; no GL |
| TA-10-02-03 | 10.2 البنوك | Bank transfers & statements | Banks | VERIFIED (FE) | transfer 50; total 660 conserved 2026-12-05 | bank store + transfer dialog + `/bank-accounts/[id]` statement + unit tests | Same-currency only; dual movements; transfers classified, not income/expense; no bank sync |
| TA-10-03-01 | 10.3 حسابات العملاء | Customer balances / payments / dues | AR | VERIFIED (FE) | QA AR settle + surplus 100 2026-12-05 | `/customer-balances`, detail KPIs, `finance-balances` | Outstanding max(0,…); surplus shown; cash refund OUT_OF_SCOPE §10.3 |
| TA-10-03-02 | 10.3 حسابات العملاء | Debt aging | AR | VERIFIED (FE) | reports AR aging after settle 2026-12-05 | `listArAgingRows`, `/customer-balances` (`party-accounts-workspace`), reports | Linked receipts + dated returns + unallocated FIFO; 2026-12-11: aging is a snapshot as of the period end (no longer filtered by invoice date, which hid older overdue invoices) |
| TA-10-03-03 | 10.3 حسابات العملاء | Customer statements | AR | VERIFIED (FE) | SI/RCT/SR statement lines 2026-12-05 | `/customers/[id]`, `/reports/financial` | Derived statement; FE only |
| TA-10-04-01 | 10.4 حسابات الموردين | Supplier balances / payments / dues | AP | VERIFIED (FE) | Yanmar FIFO AP 100 Chrome 2026-12-05 | `/supplier-balances`, overview KPIs, `finance-balances` | Posted PI − linked payments − FIFO; PO ≠ AP |
| TA-10-04-02 | 10.4 حسابات الموردين | Debt aging | AP | VERIFIED (FE) | AP aging USD 100 Current 2026-12-05 | `listApAgingRows`, `/supplier-balances` (`party-accounts-workspace`), reports | PI total − dated linked − FIFO unallocated; due buckets; 2026-12-11: as-of period end snapshot |
| TA-10-04-03 | 10.4 حسابات الموردين | Supplier statements | AP | VERIFIED (FE) | PI+PAY statement 2026-12-05 | accounts-payable.ts + `/reports/financial` | Derived PI+payment lines; currency toggle + hrefs |

---

### 4.11 Reports & statistics

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-11-01 | تقارير المبيعات | Daily/weekly/monthly/yearly sales reports | Reports | PARTIALLY_IMPLEMENTED | 2026-12-11 dashboard-style hub + period drill-down; `sales-reports-hub.test.ts` (ISO-week keys, gross→net, returns) | `/reports/sales`, `/reports/sales/periods/[key]` (`YYYY-MM-DD` · `YYYY-Www` · `YYYY-MM` · `YYYY`), `src/lib/sales-reports-hub.ts`, `src/components/reports/sales/*` | Daily/weekly/monthly/yearly toggle; period page with prev/next + vs-previous deltas; FY filter (TA2-FY-AC-04); USD/EGP at document-date rate, no-rate docs excluded + counted. Browser-local FE projection — no backend/server reporting |
| TA-11-02 | تقارير المبيعات | Sales by customer / by item | Reports | PARTIALLY_IMPLEMENTED | 2026-12-11 customer + item drill-down pages; unit tests reconcile by-customer/by-item to totals | `/reports/sales/customers/[id]`, `/reports/sales/items/[id]`, `sales-report-tables.tsx` | Gross, discounts, returns, net, share, units; estimated gross profit (TA2-PFI-01/02, masked by TA2-CVP; incomplete cost → not shown); customer outstanding shown apart from profit (TA2-PFI-02-04); credit ≠ cash (TA2-CFM-01). FE only |
| TA-11-03 | تقارير الأرباح | Sales total, COGS, gross profit, net profit | Reports | PARTIALLY_IMPLEMENTED | 2026-12-12 dashboard-style hub + item/customer/period/category/brand drill-downs; `profit-reports-hub.test.ts` 8/8 incl. reconciliation with sales hub; browser EN/AR demo (net 46,777 / GP 18,452 / 39.4% = sales hub) | `/reports/profit` (+`items/[id]`,`customers/[id]`,`periods/[key]`,`categories/[id]`,`brands/[id]`), `/reports/profitability-dashboard`, `profit-reports-hub.ts`, `components/reports/profit/*` | Same line source as sales hub (TA2-PFI-01/02); margin ≠ markup; COGS/GP null when cost incomplete + coverage %; net profit = gross profit − posted operating expenses (Annex 03 TA3-EXP-08), company level only; unavailable when cost incomplete, scoped view, or expense FX missing; supplier/container profit estimate/unavailable; profit masking TA2-CVP; Fix-cost via item edit popup; FE only, not FIFO/WAC |
| TA-11-04 | تقارير المخزون | Inventory value, low/slow/fast, movements, warehouse balances | Reports | PARTIALLY_IMPLEMENTED | 2026-12-12 dashboard-style hub + item/warehouse/period drill-downs; `inventory-reports-hub.test.ts` 10/10; browser EN/AR demo | `/reports/inventory` (+`items/[id]`,`warehouses/[id]`,`periods/[key]`), `inventory-reports-hub.ts`, `components/reports/inventory/*` | Opening+flows=closing ledger replay; low/slow/fast/best-seller/movements/transfers/stocktaking; value = catalog cost × qty **estimate** (no WAC/FIFO); cost masking TA2-CVP; add/edit popups reuse item, warehouse, transfer, stock-op, stocktaking dialogs; FE only |
| TA-11-05 | التقارير المالية | Customer/supplier statements, cash/bank movement, aging | Reports | VERIFIED (FE) | Chrome KPIs+export 2026-12-05; cash-flow statement + unit test 2026-12-07; dashboard-style hub + inner pages, `financial-reports-hub.test.ts` (5 tests) + browser EN/AR check 2026-12-11; add/edit dialogs (receipt/payment voucher, bank transfer, cash box/bank account) + `receipts-payments-store.test.ts` edit-rule tests + browser draft→edit→post check 2026-12-11 | `/reports/financial` (hub), `/cash-flow`, `/cash-movement`, `/bank-movement`, `/ar-aging`, `/ap-aging`, `/customer-statements[/id]`, `/supplier-statements[/id]`; `financial-reports-hub.ts`, `cash-flow-statement.ts` | Per-currency only (never blended); cash/bank masked by `cash_detail` (TA2-CVP-01-05, FE only); FY quick filter; only draft vouchers are editable (posted = void + re-issue); account code/currency locked after create; not CoA/GL |
| TA-11-06 | التقارير | Purchasing/import reports route | Reports | PARTIALLY_IMPLEMENTED | 2026-12-12 dashboard-style hub + supplier/item/period/shipment drill-downs; `purchasing-reports-hub.test.ts` 7/7; browser EN/AR demo (demo pack has no purchase invoices; shipments only) | `/reports/purchasing-import` (+`suppliers/[id]`,`items/[id]`,`periods/[key]`,`shipments/[id]`), `purchasing-reports-hub.ts`, `components/reports/purchasing/*` | Posted PIs only; credit ≠ cash (TA2-CFM-02); AP outstanding apart; PO fulfilment; landed cost only after approved cost sheet; container profit not computed; posted purchase returns netted by return date (TA3-PRT-06); shipment amounts assumed USD; FE only |

---

### 4.12 Dashboard

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-12-00 | Dashboard | Main dashboard with role-based KPIs | Dashboard | PARTIALLY_IMPLEMENTED | dashboard-metrics 2026-12-03 | `dashboard-home`, `dashboard-metrics` | Live selectors; role filter not security; 2026-12-11 visual refresh to client reference image (styling only — no new data/scope; FX stays USD/EGP per annex, EUR/GBP rows in the image raised as `docs/change-requests/CR-FX-MULTI-01.md`, pending client decision) |
| TA-12-01 | Dashboard | Total sales KPI | Dashboard | IMPLEMENTED_UNVERIFIED | dashboard-metrics 2026-12-03 | posted sales invoices | Period-filtered; FE |
| TA-12-02 | Dashboard | Total purchases KPI | Dashboard | IMPLEMENTED_UNVERIFIED | dashboard-metrics 2026-12-03 | posted PIs / POs | Period-filtered; FE |
| TA-12-03 | Dashboard | Inventory value KPI | Dashboard | IMPLEMENTED_UNVERIFIED | dashboard-metrics | ledger estimate | Not WAC engine |
| TA-12-04 | Dashboard | Customer balances KPI | Dashboard | IMPLEMENTED_UNVERIFIED | customer-ar | AR outstanding | Derived |
| TA-12-05 | Dashboard | Supplier balances KPI | Dashboard | IMPLEMENTED_UNVERIFIED | finance-balances | AP outstanding | Derived |
| TA-12-06 | Dashboard | Cash movement indicator | Dashboard | IMPLEMENTED_UNVERIFIED | cashboxes balances | dashboard KPIs | FE balances |
| TA-12-07 | Dashboard | Bank movement indicator | Dashboard | IMPLEMENTED_UNVERIFIED | bank balances | dashboard KPIs | FE balances |
| TA-12-08 | Dashboard | Profits indicator | Dashboard | PARTIALLY_IMPLEMENTED | UI inspection | — | Mock |
| TA-12-09 | Dashboard | Low stock list | Dashboard | PARTIALLY_IMPLEMENTED | UI inspection | `low-stock-table.tsx` | Mock |
| TA-12-10 | Dashboard | Best-selling items | Dashboard | NOT_IMPLEMENTED | UI inspection | — | Not clearly present as annex KPI |
| TA-12-11 | Dashboard | Recent operations | Dashboard | PARTIALLY_IMPLEMENTED | UI inspection | `recent-activities-card.tsx` | Decorative mock ≠ audit |
| TA-12-12 | Dashboard | KPIs respect user permissions | Dashboard | NOT_IMPLEMENTED | Code inspection | permissions stub | All widgets shown |
| TA-12-13 | Dashboard | Period filter affects metrics | Dashboard | PARTIALLY_IMPLEMENTED | UI inspection | `date-range-filter.tsx` | Filter UI present; does not recompute data (CF-10) |

---

### 4.13 Hardware integration

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-HW-01 | التكامل مع الأجهزة | Barcode Scanner integration | Hardware | PARTIALLY_IMPLEMENTED | Browser check 2026-12-11: photo decode → items search, topbar search (opens item), stock-adjustment item picker | `src/lib/barcode-scan.ts`, `src/components/ui/barcode-scanner.tsx`, `SearchableEntitySelect` `scannable`, `EntitySelect` (item) | Browser camera/photo scan (native BarcodeDetector + zxing fallback) + USB keyboard-wedge into focused fields; camera needs HTTPS/localhost; no device drivers/SDKs; AMB-03 · 2026-12-13 CR-HW-01 (client-requested): hardware scanner input app-wide — keyboard-wedge burst detection outside text fields + serial scanners (Web Serial) → `scan-bus.ts` → sales invoice / stock permit forms, else opens the item (`providers/barcode-scanner-bridge.tsx`). Unit `hardware.test.ts`; not tested with a physical scanner |
| TA-HW-02 | التكامل مع الأجهزة | Invoice Printer integration | Hardware | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `hardware-hub.tsx`, `hardware-settings-store` `invoicePrinterName` | Printer name setting + browser print test page; no driver/silent printing · 2026-12-13 CR-HW-01 (client-requested): direct ESC/POS receipt printing over WebUSB / Web Serial (`src/lib/hardware/*`), canvas raster for Arabic, 58/80 mm, auto-cut, CODE128, cash drawer kick, setup + live status + test receipt in Settings → Hardware; F9 / F6 / reprint-last print without the dialog; falls back to the browser dialog on device error. Chrome/Edge desktop + HTTPS only; no network printer; not tested with a physical printer |
| TA-HW-03 | التكامل مع الأجهزة | Barcode Printer integration | Hardware | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `hardware-hub.tsx` | Printer host setting + browser label test page; no label templates/driver · 2026-12-13: label printer stays on browser print (not in the client request) |

---

### 4.14 Backup & restore

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-BK-01 | النسخ الاحتياطي | Automatic daily backups | Backup | IMPLEMENTED_UNVERIFIED (offline install only) | Unit test `local-db-backup.test.ts` 2026-12-15 | `src/lib/server/local-db.ts` (`backupIfDue`), `/api/backups`, `offline-backup-card.tsx` | CR-LOCAL-DB-01: daily `VACUUM INTO` copy, last 30 kept, status on `/settings/backup`. Hosted/browser mode still has no server backup. Not yet observed on the client PC across days |
| TA-BK-02 | النسخ الاحتياطي | Suitable backup storage | Backup | PARTIALLY_IMPLEMENTED (offline install) | Unit test `local-db-backup.test.ts` 2026-12-15 | `backupMirrorDirs` in `local-db.ts`, `data/backup-mirror.txt` | Each daily copy is also written to a second folder (default `C:\AzzamMarine-backups` when data is on another drive; a USB or cloud-synced folder via `backup-mirror.txt`). Default is the same physical PC: an off-site destination needs a client decision (USB disk / cloud folder) |
| TA-BK-03 | النسخ الاحتياطي | Data restore capability | Backup | PARTIALLY_IMPLEMENTED | Script test on a client-backup copy 2026-12-15 | `backup-hub.tsx`, `browser-backup.ts`, `scripts/offline/windows/restore-backup.{bat,js}` | Browser restore from CSV. Offline install: `restore-backup.bat` stops the system, checks the chosen copy's integrity, keeps the current DB as `before-restore-*.db`, restores and restarts. Not run on the client PC |
| TA-BK-04 | النسخ الاحتياطي | Backup protection per hosting settings | Backup | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-BK-05 | النسخ الاحتياطي | Cloud/hosting fees independent unless contract says otherwise | Commercial | NOT_INSPECTED | Contractual note | annex text | Commercial clause; not a UI feature |

---

### 4.15 Languages

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-LANG-01 | اللغات | Arabic language | i18n | PARTIALLY_IMPLEMENTED | UI/code inspection | `src/i18n/ar.ts`, locale provider | Shell + selected modules |
| TA-LANG-02 | اللغات | English language | i18n | PARTIALLY_IMPLEMENTED | UI/code inspection | `src/i18n/en.ts` | Shell + selected modules |
| TA-LANG-03 | اللغات | Appropriate text direction (RTL/LTR) | i18n | IMPLEMENTED_UNVERIFIED | Code inspection | preferences, layout dir | Persisted prefs + RTL/LTR; needs full visual QA across all future pages |
| TA-LANG-04 | اللغات | Languages settings page (admin) | Settings | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/languages`, `languages-hub.tsx` | Language cards (switch, direction, samples) + Arabic coverage of shell dictionary |

---

### 4.16 Performance & scalability

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-PERF-01 | الأداء وقابلية التوسع | Support >100,000 items | Platform | NOT_IMPLEMENTED | Repo inspection | mock catalog size | Tiny mock catalog; no backend indexing |
| TA-PERF-02 | الأداء وقابلية التوسع | Support >20 concurrent users | Platform | NOT_IMPLEMENTED | Repo inspection | — | No multi-user backend |
| TA-PERF-03 | الأداء وقابلية التوسع | Search <2s under normal conditions | Products | NOT_IMPLEMENTED | Repo inspection | — | Product search not implemented |
| TA-PERF-04 | الأداء وقابلية التوسع | Actual performance depends on server/data/network/DB | Platform | NOT_INSPECTED | N/A | annex clause | Constraint note, not a feature |

---

### 4.17 Security & access

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-SEC-01 | الأمان وإدارة الوصول | Authentication | Auth | IMPLEMENTED_UNVERIFIED (offline install only) | Unit test `local-auth.test.ts` 2026-12-15 | `src/proxy.ts`, `src/app/login/page.tsx`, `src/app/api/auth/*`, `src/lib/server/local-auth.ts`, `local-session.ts`, `user-password-dialog.tsx`, `reset-passwords.bat` | Offline install: every page and API needs sign-in (scrypt passwords in SQLite, HMAC session cookie, 12 h idle). First sign-in sets the administrator password; admins set other users' passwords; activity log stamps the signed-in user. Hosted demo unchanged (demo session). Role enforcement (TA-SEC-02/03) still not done |
| TA-SEC-02 | الأمان وإدارة الوصول | Role-Based Access Control | Authz | NOT_IMPLEMENTED | Repo inspection | `permissions.ts` | Stub; not enforcement |
| TA-SEC-03 | الأمان وإدارة الوصول | User Permissions | Authz | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-SEC-04 | الأمان وإدارة الوصول | Role Permissions | Authz | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-SEC-05 | الأمان وإدارة الوصول | Protect sensitive operations | Authz | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-SEC-06 | الأمان وإدارة الوصول | Access permission management | Settings | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/users`, `/settings/cost-visibility` | FE access management (roles, cost visibility); not enforced server-side |
| TA-SEC-07 | الأمان وإدارة الوصول | HTTPS in supporting production environments | Ops | NOT_INSPECTED | Deployment not reviewed | — | Environment-dependent |

---

### 4.18 Testing & QA (phase requirements)

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-QA-01 | الاختبار وضمان الجودة | Functional Testing | QA | NOT_IMPLEMENTED | Repo inspection | no test suite | Missing |
| TA-QA-02 | الاختبار وضمان الجودة | User Flow Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-03 | الاختبار وضمان الجودة | Inventory Testing | QA | PARTIALLY_IMPLEMENTED | npm test 275/275 2026-12-02 + inventory unit suites | warehouses/stock/stocktaking/GR tests | Unit coverage strong; full annex E2E open |
| TA-QA-04 | الاختبار وضمان الجودة | Sales Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-05 | الاختبار وضمان الجودة | Purchase Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-06 | الاختبار وضمان الجودة | Import Cost Testing | QA | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts`, `import-landed-cost.test.ts` 2026-12-11 | `/import-costs`, `/import-costs/[id]` | FE local; no client UAT / backend |
| TA-QA-07 | الاختبار وضمان الجودة | Customer Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-08 | الاختبار وضمان الجودة | Supplier Testing | QA | PARTIALLY_IMPLEMENTED | `npm test` 2026-10-21 | `src/**/*.test.ts` (46 cases / 8 suites) | Validation, persist, CRUD, query, ledger, documents, audit, statement |
| TA-QA-09 | الاختبار وضمان الجودة | Accounting Testing | QA | VERIFIED (FE) | Final closure Chrome + **445** tests 2026-12-04 | `FINAL_OPERATIONAL_QUALITY_CLOSURE_REPORT.md`, REAL_USER + GAP_REGISTER | DEF-07…09 + stocktaking posted + surplus UX; FE only |
| TA-QA-10 | الاختبار وضمان الجودة | Reports Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-11 | الاختبار وضمان الجودة | Permissions Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-12 | الاختبار وضمان الجودة | API Testing | QA | BLOCKED | Repo inspection | no APIs | CF-03 |
| TA-QA-13 | الاختبار وضمان الجودة | Backup & Restore Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-14 | الاختبار وضمان الجودة | Device Integration Testing | QA | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-QA-15 | الاختبار وضمان الجودة | Fix in-scope defects before final delivery | QA | NOT_INSPECTED | Process | — | Delivery-phase obligation |

---

### 4.19 Training, support, phases, commercial clauses

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-TRN-01 | التدريب والدعم الفني | Train core staff on main operations | Delivery | NOT_IMPLEMENTED | Process | — | Delivery-phase |
| TA-TRN-02 | التدريب والدعم الفني | 12-month post Go-Live support for agreed functions | Delivery | NOT_INSPECTED | Contractual | — | Warranty/support clause |
| TA-TRN-03 | التدريب والدعم الفني | Support excludes new modules/features/scope/integrations (CR) | Governance | VERIFIED | Documented | this compliance set | Encoded in PROJECT_COMPLIANCE_RULES |
| TA-PH-01 | مراحل التنفيذ | 45 working days (excl. Fri/Sat/holidays/client delays) | Delivery | NOT_INSPECTED | Schedule | — | Project management |
| TA-PH-02 | المرحلة الأولى | Discovery & Analysis (5 days) | Delivery | NOT_INSPECTED | Process | — | Phase obligation |
| TA-PH-03 | المرحلة الثانية | UX/UI (7 days) | Delivery | PARTIALLY_IMPLEMENTED | Repo inspection | `docs/design-system/*` | Design system advanced; not formal phase sign-off |
| TA-PH-04 | المرحلة الثالثة | Core Development incl. Backend/DB/UI/modules (23 days) | Delivery | PARTIALLY_IMPLEMENTED | Repo inspection | frontend shell | Backend/DB missing |
| TA-PH-05 | المرحلة الرابعة | Integration & QA (7 days) | Delivery | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-PH-06 | المرحلة الخامسة | Final Handover (3 days) | Delivery | NOT_IMPLEMENTED | Process | — | Not reached |
| TA-SCOPE-01 | حدود نطاق العمل | Only annex features in scope; others are CR | Governance | VERIFIED | Documented | TECHNICAL_ANNEX + compliance rules | Process established |
| TA-SCOPE-02 | حدود نطاق العمل | CR study → impact → cost → written approval | Governance | VERIFIED | Documented | PROJECT_COMPLIANCE_RULES §9 | Process |
| TA-HOST-01 | الاستضافة والخدمات الخارجية | Third-party fees excluded unless agreed | Commercial | NOT_INSPECTED | Contractual | annex | Commercial clause |
| TA-WAR-01 | الضمان والدعم | 12-month warranty from Go-Live for in-scope defects | Delivery | NOT_INSPECTED | Contractual | annex | Not started |
| TA-WAR-02 | الضمان والدعم | Warranty exclusions (new features, 3rd-party edits, hosting, incompatible devices) | Governance | VERIFIED | Documented | annex preserved | Text preserved in TECHNICAL_ANNEX |
| TA-IP-01 | الملكية الفكرية | Deliver Source Code/DB/Backend/APIs/docs after full payment | Delivery | NOT_IMPLEMENTED | Process | — | Backend/DB/APIs absent today |

---

### 4.20 Acceptance Criteria (basic)

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-AC-01 | Acceptance Criteria | Login | Auth | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-AC-02 | Acceptance Criteria | Users & permissions management | Users | PARTIALLY_IMPLEMENTED | Settings hub 2026-12-12 | `/settings/users` | Browser-local users & roles; acceptance needs server auth (CR-AUTH-01) |
| TA-AC-03 | Acceptance Criteria | Products management | Products | PARTIALLY_IMPLEMENTED | Repo inspection | products routes | Incomplete |
| TA-AC-04 | Acceptance Criteria | Product search | Products | IMPLEMENTED_UNVERIFIED | global-product-search 2026-12-03 | topbar palette | Catalog + on-hand + price; scale targets BLOCKED |
| TA-AC-05 | Acceptance Criteria | Marine engines management | Engines | IMPLEMENTED | system A–J + acceptance 2026-12-02 | `/marine-engines`, store + directory UI | Frontend CRUD + SoT map; no server/authz |
| TA-AC-06 | Acceptance Criteria | Link parts to engines | Engines | IMPLEMENTED | integration + acceptance B 2026-12-02 | `syncEngineCompatibleSpares`, `deleteMarineEngineAndUnlink` | Bidirectional via spare SoT; FE only |
| TA-AC-07 | Acceptance Criteria | Warehouses management | Warehouses | PARTIALLY_IMPLEMENTED | UI + unit + details + delete stock-guard 2026-12-02; hub + record page redesign 2026-12-12 | `/warehouses`, `/warehouses/[id]`, warehouses-store + warehouses-hub tests | FE only; values are catalog-cost estimates; WAREHOUSE_TECHNICAL_ANNEX_AUDIT.md 2026-12-12: brand add/edit warehouse popup (live preview, kind tiles, deactivate-with-stock warning). |
| TA-AC-08 | Acceptance Criteria | Stock in/out/transfer | Inventory | IMPLEMENTED | Sales post/return tests 2026-12-02 | sales + stock stores | FE idempotent; not server ACID 2026-12-12: stock ops UI rebuilt (movements/transfers/adjustments hubs + record pages); FE only. |
| TA-AC-09 | Acceptance Criteria | Stocktaking operations | Stocktaking | IMPLEMENTED (FE) | Chrome `:3464` STK-0001 Posted + unit/cross-module 2026-12-06 | `stocktaking-store`, reports, `/stocktaking` | FE lifecycle verified; server authz/ACID BLOCKED 2026-12-12: stocktaking hub + brand create popup; FE only. |
| TA-AC-10 | Acceptance Criteria | Create purchase orders | Purchasing | IMPLEMENTED | `purchasing-management-acceptance.test.ts` | PO→GR→ledger | FE-only; AP posting still PARTIAL |
| TA-AC-11 | Acceptance Criteria | Suppliers management | Suppliers | PARTIALLY_IMPLEMENTED | UI inspection | suppliers module | Frontend mock |
| TA-AC-12 | Acceptance Criteria | Record shipment data | Import | IMPLEMENTED_UNVERIFIED | import shipment details 2026-12-03 | `/import-shipments/[id]` | Annex fields + links; FE-only |
| TA-AC-13 | Acceptance Criteria | Allocate import costs | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts`, `import-landed-cost.test.ts` 2026-12-11 | `/import-costs`, `/import-costs/[id]` | FE local; no client UAT / backend |
| TA-AC-14 | Acceptance Criteria | Customers management | Customers | VERIFIED (FE) | customers-hub + csv-import tests; browser 2026-12-11 | `/customers`, `/customers/[id]` | FE CRUD/import/profile/statement/profitability; server AR BLOCKED |
| TA-AC-15 | Acceptance Criteria | Create quotations | Sales | IMPLEMENTED_UNVERIFIED | quotations-store.test.ts 2026-12-03 | `/quotations` | FE lifecycle; WA/email BLOCKED |
| TA-AC-16 | Acceptance Criteria | Issue sales invoices | Sales | IMPLEMENTED_UNVERIFIED | sales-inventory.test.ts 2026-12-03 | post + settlement | FE stock + cash/bank settle |
| TA-AC-17 | Acceptance Criteria | Record returns | Sales | IMPLEMENTED_UNVERIFIED | sales-inventory + customer-ar 2026-12-03 | `/sales-returns` | Restock + AR credit projection · 2026-12-12: rebuilt hub `/sales-returns` + record `/sales-returns/[id]` + add/edit dialog; sales-returns-hub.test.ts; demo SR-2026-0001 posted (sellable +3 only, outstanding 1,325→1,271) |
| TA-AC-18 | Acceptance Criteria | Cashbox management | Finance | VERIFIED (FE) | final closure 2026-12-04 | `/cashboxes` + RP | FE local only |
| TA-AC-19 | Acceptance Criteria | Bank accounts management | Finance | VERIFIED (FE) | final closure 2026-12-04 | `/bank-accounts` | Same-currency transfer; FE only |
| TA-AC-20 | Acceptance Criteria | Customer & supplier balances | Finance | VERIFIED (FE) | derived SoT + browser KPIs 2026-12-04 | `/customer-balances`, `/supplier-balances` | Legacy scalars not SoT |
| TA-AC-21 | Acceptance Criteria | Basic reports | Reports | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-AC-22 | Acceptance Criteria | Permissions system operating | Authz | NOT_IMPLEMENTED | Repo inspection | permissions stub | CF-02 |
| TA-AC-23 | Acceptance Criteria | Backup operating | Backup | NOT_IMPLEMENTED | Repo inspection | — | CF-04 |
| TA-AC-24 | Acceptance Criteria | Arabic & English support | i18n | PARTIALLY_IMPLEMENTED | UI inspection | i18n system | Incomplete module coverage |
| TA-AC-25 | Acceptance Criteria | Agreed device integrations operating | Hardware | NOT_IMPLEMENTED | Repo inspection | — | CF-05 |

---

### 4.21 Deliverables

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-DEL-SYS | Deliverables | Company management system | Platform | PARTIALLY_IMPLEMENTED | Repo inspection | app shell | Frontend shell |
| TA-DEL-DASH | Deliverables | Dashboard | Dashboard | PARTIALLY_IMPLEMENTED | UI inspection | `/dashboard` | Mock KPIs |
| TA-DEL-USER | Deliverables | User Management | Users | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-ROLE | Deliverables | Roles & Permissions | Authz | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-INV | Deliverables | Inventory Management | Inventory | PARTIALLY_IMPLEMENTED | Audit 2026-12-02 + unit suites | ledger stores + stock routes | FE deliverable; reports/server open |
| TA-DEL-WH | Deliverables | Warehouse Management | Warehouses | PARTIALLY_IMPLEMENTED | Audit 2026-12-02 + unit; hub/record redesign 2026-12-12 | `/warehouses`, `/warehouses/[id]`, warehouses-store, warehouses-hub | FE deliverable; multi-user open |
| TA-DEL-PARTS | Deliverables | Spare Parts Management | Products | IMPLEMENTED | Acceptance A–E + delete guards + match UX 2026-12-02; dashboard-style hub + record Sales/Supplier-price tabs 2026-12-11 | `/spare-parts`, `/spare-parts/[id]`, spare-parts-store, inventory ledger, `spare-parts-overview.ts`, `spare-parts-csv-import.ts` | FE complete; server/authz/100k search BLOCKED; cost masking is FE only (CR-AUTH-01) |
| TA-DEL-ENG | Deliverables | Marine Engines Management | Engines | IMPLEMENTED | System A–J + acceptance B/E 2026-12-02 | `MARINE_ENGINES_MODULE_IMPLEMENTATION.md` | FE complete; sales history empty; backend open |
| TA-DEL-PUR | Deliverables | Purchasing Management | Purchasing | PARTIALLY_IMPLEMENTED | Repo inspection | — | Thin PO mock |
| TA-DEL-IMP | Deliverables | Import Management | Import | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-SUP | Deliverables | Suppliers Management | Suppliers | PARTIALLY_IMPLEMENTED | UI inspection | suppliers | Frontend mock |
| TA-DEL-CUS | Deliverables | Customers Management | Customers | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-SAL | Deliverables | Sales Management | Sales | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-FIN | Deliverables | Basic Accounting & Financial Management | Finance | VERIFIED (FE) | ACCOUNTING_FINANCE_FINAL_CLOSURE_REPORT.md 2026-12-04 | §10 routes + stores | CoA/GL OUT_OF_SCOPE; no server ACID |
| TA-DEL-REP | Deliverables | Reports & Dashboard | Reports | PARTIALLY_IMPLEMENTED | Repo inspection | dashboard vs reports | Dashboard partial; reports missing |
| TA-DEL-BC | Deliverables | Barcode Integration | Hardware | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-IPR | Deliverables | Invoice Printer Integration | Hardware | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-BPR | Deliverables | Barcode Printer Integration | Hardware | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-DB | Deliverables | Database | Backend | NOT_IMPLEMENTED | Repo inspection | — | CF-03 |
| TA-DEL-BE | Deliverables | Backend | Backend | NOT_IMPLEMENTED | Repo inspection | — | CF-03 |
| TA-DEL-API | Deliverables | APIs | Backend | NOT_IMPLEMENTED | Repo inspection | — | CF-03 |
| TA-DEL-BK | Deliverables | Backup System | Backup | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-DEL-I18N | Deliverables | Arabic & English Interface | i18n | PARTIALLY_IMPLEMENTED | UI inspection | i18n | Partial |
| TA-DEL-DOC | Deliverables | Basic Documentation | Docs | PARTIALLY_IMPLEMENTED | Repo inspection | `docs/**` | Design system + this annex set |
| TA-DEL-TRN | Deliverables | User Training | Delivery | NOT_IMPLEMENTED | Process | — | Delivery-phase |
| TA-DEL-WALK | Deliverables | Operational Walkthrough | Delivery | NOT_IMPLEMENTED | Process | — | Delivery-phase |
| TA-DEL-SRC | Deliverables | Source Code after full payment | Delivery | PARTIALLY_IMPLEMENTED | Repo exists | git repo | Frontend source present; full stack incomplete |

---

### 4.22 §27 Multi-currency pricing

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-27-01 | 27 | Multi-currency pricing USD/EGP | Pricing | PARTIALLY_IMPLEMENTED | Gap closure 2026-12-02; `price-lists-workflow.test.ts` + in-app browser EN/AR 2026-12-12 | items + `/price-lists` hub + `/price-lists/[id]` | 2026-12-12: USD/EGP lists with per-line currency, effective-from/to (in force / scheduled / expired), copy-from-list with FX conversion; FE-local only, no server |
| TA-27-02 | 27 بيانات التسعير | Purchase cost USD | Pricing | IMPLEMENTED | items-store | `costUsd` | Browser-local |
| TA-27-03 | 27 بيانات التسعير | Purchase cost local when needed | Pricing | PARTIALLY_IMPLEMENTED | items-store | `costEgp` | Optional field |
| TA-27-04 | 27 بيانات التسعير | Sell price USD | Pricing | IMPLEMENTED | items-store | `sellUsd` | — |
| TA-27-05 | 27 بيانات التسعير | Target profit % | Pricing | IMPLEMENTED | items-store | `targetMarginPct` | — |
| TA-27-06 | 27 بيانات التسعير | Sell price EGP | Pricing | IMPLEMENTED | items-store | `sellEgp` | — |
| TA-27-07 | 27 بيانات التسعير | FX used in price calculation | Pricing | PARTIALLY_IMPLEMENTED | Gap closure 2026-12-02 | item `exchangeRate` + FX store | Not always synced from latest FX |
| TA-27-08 | 27 بيانات التسعير | Last price update date | Pricing | IMPLEMENTED | items-store | `priceUpdatedAt` | — |
| TA-27-09 | 27 بيانات التسعير | FX source/type | Pricing | PARTIALLY_IMPLEMENTED | catalog types | `exchangeRateSource` | — |
| TA-27-10 | 27 احتساب سعر البيع | Auto EGP = USD × approved FX | Pricing | PARTIALLY_IMPLEMENTED | auto-reprice `fx_linked`; price-line popup 2026-12-12 | `/automatic-repricing`; `PriceLineDialog` calculator (`egpFromUsd`) | Preview/apply; list basis `fx_linked` suggests USD × approved FX in the price popup; not forced on every FX add |
| TA-27-11 | 27 احتساب سعر البيع | Price from profit % per item/category | Pricing | PARTIALLY_IMPLEMENTED | `margin_on_cost` rule; price-line popup 2026-12-12 | automatic-repricing-store; list `basis` + `defaultMarginPct`; `priceFromMargin` | Item target margin wins, list default margin as fallback; cost shown only with `item_cost` visibility. Category-wide rule UI limited |
| TA-27-12 | 27 احتساب سعر البيع | Retain FX used at last pricing | Pricing | PARTIALLY_IMPLEMENTED | item + price history; `price-lists-workflow.test.ts` 2026-12-12 | exchangeRate on item; `PriceListItem.fxEgpPerUsd` | Every price-list write stamps the approved FX on the line and the history row (old/new FX); record page flags EGP lines priced on an older rate |

---

### 4.23 §28 Exchange rate management

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-28-01 | 28 | Dedicated FX management screen | Exchange Rates | IMPLEMENTED | Gap closure 2026-12-02 | `/exchange-rates` | FE store |
| TA-28-02 | 28 | Show current approved USD rate | Exchange Rates | IMPLEMENTED | exchange-rates-store | `getLatestExchangeRate` | USD only per §28; EUR/GBP = `CR-FX-MULTI-01` (pending; §27 multi-currency wording ambiguity recorded there) |
| TA-28-03 | 28 | Update USD rate | Exchange Rates | IMPLEMENTED | `addExchangeRate` | directory UI | — |
| TA-28-04 | 28 | Record update date/time & user | Exchange Rates | PARTIALLY_IMPLEMENTED | Gap closure 2026-12-02 | activity log on create | Session actor; not server auth |
| TA-28-05 | 28 | Keep previous FX history | Exchange Rates | IMPLEMENTED | store list | chronological rows | — |
| TA-28-06 | 28 | Know rate used at each repricing | Exchange Rates | PARTIALLY_IMPLEMENTED | price history / item FX | — | Not every path stamps FX pair |
| TA-28-07 | 28 | Approved FX is basis for auto pricing | Pricing | PARTIALLY_IMPLEMENTED | `fx_linked` rule | automatic-repricing-store | — |

---

### 4.24 §29 Automatic repricing

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-29-01 | 29 | Auto reprice on FX update | Auto Repricing | IMPLEMENTED | FX save → confirm reprice wizard 2026-12-06 | exchange-rates + automatic-repricing directories | Never silent; confirmation required |
| TA-29-02 | 29 | Recalculate EGP sell prices | Auto Repricing | PARTIALLY_IMPLEMENTED | `fx_linked` | dryRun/apply | — |
| TA-29-03 | 29 | Preserve USD sell price when needed | Auto Repricing | PARTIALLY_IMPLEMENTED | rule currency | USD lists untouched by EGP rule | — |
| TA-29-04 | 29 | Preserve item profit % | Auto Repricing | PARTIALLY_IMPLEMENTED | `margin_on_cost` | marginPct on rule | — |
| TA-29-05 | 29 | Select items to reprice | Auto Repricing | PARTIALLY_IMPLEMENTED | excludeFromFxReprice skip | catalog flag | Item form toggle still open |
| TA-29-06 | 29 | Preview changes before commit | Auto Repricing | IMPLEMENTED | `dryRunAutoReprice` | directory | — |
| TA-29-07 | 29 | Authorized confirmation required for bulk price apply | Auto Repricing | PARTIALLY_IMPLEMENTED | UI confirm apply | — | No server RBAC |

---

### 4.25 §30 Bulk price updates

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-30-01 | 30 | Bulk price updates tools | Bulk Pricing | IMPLEMENTED | Gap closure 2026-12-02 | `/bulk-price-updates` | FE jobs |
| TA-30-02 | 30 | Raise/lower prices by percentage with preview & commit | Bulk Pricing | IMPLEMENTED | store | preview → apply | Absolute mode too |
| TA-30-03 | 30 | Update by category / selected set / product type | Bulk Pricing | PARTIALLY_IMPLEMENTED | Gap closure 2026-12-02 | category filter → itemIds | Multi-select picker open |
| TA-30-04 | 30 | Update by brand/manufacturer | Bulk Pricing | PARTIALLY_IMPLEMENTED | Gap closure 2026-12-02 | manufacturer filter | — |
| TA-30-05 | 30 | Manual exclusions | Bulk Pricing | PARTIALLY_IMPLEMENTED | excludeFromFxReprice | skipped in preview | Form toggle open |
| TA-30-06 | 30 | Protected from automatic update | Bulk Pricing | PARTIALLY_IMPLEMENTED | same flag | auto + bulk skip | — |
| TA-30-07 | 30 | Items unaffected by FX change | Bulk Pricing | PARTIALLY_IMPLEMENTED | `excludeFromFxReprice` | catalog | — |

---

### 4.26 §31 Price & FX history

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-31-01 | 31 | Full historical price-change log | Price History | PARTIALLY_IMPLEMENTED | Gap closure 2026-12-02 | `/price-history` + item history | Dual stores; landed not always in module store |
| TA-31-02 | 31 | Old/new price, % change, old/new FX | Price History | PARTIALLY_IMPLEMENTED | price-history-store | previous/new + source | FX pair not on every row |
| TA-31-03 | 31 | Timestamp, user, reason, affected items | Price History | PARTIALLY_IMPLEMENTED | appendPriceHistory; `price-lists-workflow.test.ts` 2026-12-12 | session actor; `PriceHistoryEntry.reason` | Reason captured on manual price-list changes, removals and approved changes (required when approval is needed); bulk/auto paths do not pass a reason yet |
| TA-31-04 | 31 | Change type & source (manual/auto/bulk) | Price History | IMPLEMENTED | historySource enum | manual/bulk/auto | — |

> **Price lists module (2026-12-12, FE only):** `/price-lists` is a dashboard-style hub (6 KPIs, lines-by-currency donut, change activity by source, approved FX card with stale EGP lines, lists table + CSV/PDF export, recent changes, price approvals, unpriced active items) and `/price-lists/[id]` is the record page (KPIs incl. coverage, average margin masked by `item_cost`, vs catalog price; details, category mix, activity; tabs Lines / Approvals / History / Activity). Brand popups: add/edit list (identity, currency, §27 basis, default margin, copy-from with FX conversion, status, notes) and add/change item price (calculators, effective dates, reason, impact preview). Manual price changes meeting an active `selling_price_change` rule are held as pending (current price stays) until the approval request is approved, then applied once with the request id as history source ref (TA2-APW). Priced lists cannot be deleted (deactivate). Store/overview: `price-lists-store.ts`, `price-lists-overview.ts`; tests `price-lists-workflow.test.ts` (11/11). Browser-local; approvals and cost masking are not server-enforced (CR-AUTH-01).

---

### 4.27 §32 Cross Reference & alternative parts

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-32-01 | 32 | Cross Reference capability | Cross Reference | IMPLEMENTED | cross-reference*.test.ts + `cross-reference-overview.test.ts` + browser EN/AR/mobile 2026-12-12 | `/cross-reference` dashboard hub, `/cross-reference/[id]` part record, spare store | FE CRUD + typed refs + CSV; server BLOCKED |
| TA-32-02 | 32 Cross Reference | Link multiple OEM/Part/MPN/Alt/Compatible numbers | Cross Reference | IMPLEMENTED | typed-ref migrate/search/CSV tests; record Numbers tab add/remove + activity verified in browser 2026-12-12 | `typedReferences` + spine OEM/PN/MPN; `CrossRefReferenceDialog` (type, value, manufacturer, notes; shared-number hint) | Server durability BLOCKED |
| TA-32-03 | 32 القطع البديلة | Define original vs alternative with manufacturer, number, compatibility, notes | Cross Reference | IMPLEMENTED | CRUD + relationshipType + acceptance C 2026-12-02; record Compare tab 2026-12-12 | `alternativeLinks`; directional original→alternative kept; one-way links flagged with reverse-link prefill | Browser-local only |
| TA-32-04 | 32 | Show alternatives when searching a part | Cross Reference | IMPLEMENTED | Search + matched-field UX 2026-12-02; substitution ranking unit tests 2026-12-12 | `explainCrossRefQueryMatch` + hub registry; “Sell instead” + record substitution guide rank in-stock alternatives by degree | 100k/<2s BLOCKED (no backend) |

---

### 4.28 §33 Import cost allocation methods

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-33-01 | 33 | Multiple allocation methods | Import Costs | IMPLEMENTED | `import-landed-cost.test.ts` 2026-12-02 | `import-costs-store` | value/quantity/weight/manual |
| TA-33-02 | 33 التوزيع حسب القيمة | Allocate by value share | Import Costs | IMPLEMENTED | unit test 2026-12-02 | `previewImportCostAllocation` | — |
| TA-33-03 | 33 التوزيع حسب الكمية | Allocate by quantity | Import Costs | IMPLEMENTED | unit test 2026-12-02 | `previewImportCostAllocation` | — |
| TA-33-04 | 33 التوزيع حسب الوزن | Allocate by weight when available | Import Costs | IMPLEMENTED | unit test 2026-12-02 | missing-weight guard | Never invents weights |
| TA-33-05 | 33 التوزيع اليدوي | Manual allocation by authorized user | Import Costs | IMPLEMENTED | unit test 2026-12-02 | manualShares reconcile | unbalanced-manual rejected |
| TA-33-06 | 33 اختيار طريقة التوزيع | Choose method per additional cost | Import Costs | IMPLEMENTED_UNVERIFIED | per-charge method 2026-12-03; worksheet editor 2026-12-11 | charge `allocationMethod` + per-row select on `/import-costs/[id]` | Defaults to worksheet method when blank; manual stays worksheet-level; WAC/GL still out |
| TA-33-07 | 33 | Preview pre/post allocation per item | Import Costs | IMPLEMENTED | preview API 2026-12-02; live per-charge breakdown 2026-12-11 | `computeImportCostAllocation`, `/import-costs/[id]` | Live preview while editing (per charge kind, purchase vs landed unit, uplift, current catalog landed); does not mutate catalog |
| TA-33-08 | 33 | Review, approve, update final costs, keep allocation log | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts` + browser 2026-12-11 | `submitImportCostForReview`, `returnImportCostForRevision`, `approveImportCostAllocation`; record `history` + `allocationSnapshot` | Draft → under review → approved (+ return with reason); frozen allocation kept on approval; events stamped with actor + ISO time. FE-local workflow, not server-enforced (TA2-APW-04) |

---

### 4.29 §34 Audit Log

> **Audit log (2026-12-12, FE only):** `/audit-log` rebuilt in the dashboard composition and a new record page `/audit-log/[id]` added. **DEC-AUDIT-REVIEW (interpretation, needs client confirmation):** the request asked for an add / edit popup; audit entries are system-written evidence and must not be created, edited or deleted by hand (§34 purpose: "who changed what and when"). The popup therefore adds / edits a *management review* of an entry (verdict + note, revision history) — the entry itself is read-only. Import is shown as unavailable for the same reason. Limits: browser-local storage (no entry cap since AM-21, 2026-12-12; a refused save shows a warning on every page), no IP, no server immutability, sensitivity levels are a frontend classification (`audit-taxonomy.ts`) pending client sign-off.

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-34-01 | 34 | Audit Log for sensitive operations | Audit | PARTIALLY_IMPLEMENTED | Unit `audit-log-hub.test.ts` (11) + in-app browser EN/AR desktop/mobile 2026-12-12 | `/audit-log`, `/audit-log/[id]`, `src/lib/audit/*`, `src/components/audit/*` | 2026-12-12: dashboard-style hub (KPIs, sensitivity trend, module mix, §34 coverage, filterable log, review queue, users, most-changed records) + entry record page. FE-local; not a tamper-proof server audit |
| TA-34-02 | 34 | Capture create/update/delete & domain events listed | Audit | PARTIALLY_IMPLEMENTED | Unit `audit-log-hub.test.ts` (11) + in-app browser EN/AR desktop/mobile 2026-12-12 | `audit-taxonomy.ts` (`annexOperationsOf`), `logClientActivity` callers, supplier audit merged via `useAllSupplierAudit` | Every row is classified against the 20 §34 operations; the coverage card shows which have events in the period. Instrumentation still incomplete for some (e.g. permission edits beyond users, item price edits outside repricing) — a zero count is reported honestly, not hidden |
| TA-34-03 | 34 بيانات Audit Log | User, action type, module, record, old/new, timestamp, IP, details | Audit | PARTIALLY_IMPLEMENTED | Unit `audit-log-hub.test.ts` (11) + in-app browser EN/AR desktop/mobile 2026-12-12 | `audit-record-view.tsx`, `diffAuditSnapshots` | Record page shows user (name/role/email/id), action kind + raw action, module, linked record, field-level old→new diff (raw fallback), 12h datetime, §34 operations, source. IP BLOCKED (no server) — shown as unavailable |
| TA-34-04 | 34 | Management review of who/when/what changed | Audit | PARTIALLY_IMPLEMENTED | Unit `audit-log-hub.test.ts` (11) + in-app browser EN/AR desktop/mobile 2026-12-12 | `audit-review-store.ts`, `audit-review-dialog.tsx` | Add/edit review popup (reviewed / follow-up / flagged + note; note required unless reviewed); entries themselves stay read-only; every review edit is appended to `revisions` and logged with actor + ISO time. See DEC-AUDIT-REVIEW. Browser-local |

---

### 4.30 §35 Additional acceptance criteria

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-35-01 | 35 | Record item cost in USD | Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-02 | 35 | Record sell price in USD | Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-03 | 35 | Set profit percentage | Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-04 | 35 | Compute EGP sell via approved FX | Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-05 | 35 | Edit USD rate from dedicated screen | Exchange Rates | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-06 | 35 | Persist FX history | Exchange Rates | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-07 | 35 | Reprice items from new FX | Auto Repricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-08 | 35 | Raise/lower group prices by % | Bulk Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-09 | 35 | Update prices by category | Bulk Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-10 | 35 | Update prices by brand | Bulk Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-11 | 35 | Exclude items from repricing | Bulk Pricing | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-12 | 35 | Full price-change history | Price History | NOT_IMPLEMENTED | Repo inspection | — | Missing |
| TA-35-13 | 35 | Cross Reference support | Cross Reference | IMPLEMENTED | `/cross-reference` + tests 2026-12-02 | spare typed refs | FE only |
| TA-35-14 | 35 | Alternative parts support | Cross Reference | IMPLEMENTED | alternativeLinks + UI 2026-12-02 | spare store | FE only |
| TA-35-15 | 35 | Import cost allocation by value | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts`, `import-landed-cost.test.ts` 2026-12-11 | `/import-costs`, `/import-costs/[id]` | FE local; no client UAT / backend |
| TA-35-16 | 35 | Import cost allocation by quantity | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts`, `import-landed-cost.test.ts` 2026-12-11 | `/import-costs`, `/import-costs/[id]` | FE local; no client UAT / backend |
| TA-35-17 | 35 | Import cost allocation by weight | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts`, `import-landed-cost.test.ts` 2026-12-11 | `/import-costs`, `/import-costs/[id]` | FE local; no client UAT / backend |
| TA-35-18 | 35 | Manual import cost allocation | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts`, `import-landed-cost.test.ts` 2026-12-11 | `/import-costs`, `/import-costs/[id]` | FE local; no client UAT / backend |
| TA-35-19 | 35 | Audit Log for sensitive ops | Audit | PARTIALLY_IMPLEMENTED | Audit hub 2026-12-12 | `/audit-log` | See TA-34-* — FE-local, not server audit |

---

### 4.31 §36 In-scope confirmation (pricing / audit / import cost)

| ID | Annex Section | Requirement | Module | Current Status | Verification | Related Files | Notes |
|----|---------------|-------------|--------|----------------|--------------|---------------|-------|
| TA-36-01 | 36 | Multi-Currency Pricing in scope (not CR) | Governance/Pricing | NOT_IMPLEMENTED | Scope documented; feature absent | annex §36 | In scope contractually |
| TA-36-02 | 36 | USD/EGP Pricing in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-03 | 36 | Exchange Rate Management in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-04 | 36 | Automatic Repricing in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-05 | 36 | Bulk Price Updates in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-06 | 36 | Category-Based Price Updates in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-07 | 36 | Brand-Based Price Updates in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-08 | 36 | Price Exclusions in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-09 | 36 | Price History in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-10 | 36 | Exchange Rate History in scope | Pricing | NOT_IMPLEMENTED | — | — | In scope |
| TA-36-11 | 36 | Cross Reference in scope | Cross Reference | IMPLEMENTED | SPARE_PARTS_MARINE_ENGINES_COMPLETION_REPORT.md | `/cross-reference` | FE deliverable |
| TA-36-12 | 36 | Alternative Parts in scope | Cross Reference | IMPLEMENTED | SPARE_PARTS_MARINE_ENGINES_COMPLETION_REPORT.md | alternativeLinks | FE deliverable |
| TA-36-13 | 36 | Multiple Import Cost Allocation Methods in scope | Import Costs | IMPLEMENTED_UNVERIFIED | `import-costs-workflow.test.ts`, `import-landed-cost.test.ts` 2026-12-11 | `/import-costs`, `/import-costs/[id]` | FE local; no client UAT / backend |
| TA-36-14 | 36 | Audit Log in scope | Audit | PARTIALLY_IMPLEMENTED | Audit hub 2026-12-12 | `/audit-log` | See TA-34-* |

---

## 5. Module inspection rollup

| Module | Route(s) | Inspection result | Dominant status |
|--------|----------|-------------------|-----------------|
| Dashboard | `/dashboard` | Real KPI row + StocktakingOpsCard (2026-12-03); other tiles still mixed mock/live | PARTIALLY_IMPLEMENTED |
| Items / Spare Parts / Engines | `/items`, `/spare-parts`, `/marine-engines` (+ detail routes) | Design directories + linked details; legacy `/products*` redirects | PARTIALLY_IMPLEMENTED |
| Marine engines | `/marine-engines`, `/marine-engines/[id]` | FE wizard CRUD + delete cascade + spare/alt/stock/pricing SoT (localStorage); A–J verified 2026-10-27; dashboard-style hub (6 KPIs, manufacturer mix, coverage, gaps, registry) + record page (KPIs, profile/availability/specs, parts, alternatives, model parts, EGP sales history, item documents, activity) 2026-12-11 | PARTIALLY_IMPLEMENTED |
| Cross reference | `/cross-reference` | Directory + alt CRUD on spare `alternativeLinks`; browser-local | PARTIALLY_IMPLEMENTED |
| Warehouses | `/warehouses` | FE master CRUD + stock aggregate (Phase 1) | PARTIALLY_IMPLEMENTED |
| Stock movements/transfers/adjustments | respective routes | Ledger + UI Phase 1 | PARTIALLY_IMPLEMENTED |
| Stocktaking | `/stocktaking`, `/reports/inventory?tab=stocktaking` | FE lifecycle Chrome-posted + cross-module + dash/reports (2026-12-04) | IMPLEMENTED (FE) |
| Low stock | `/low-stock` | Live derived list via shared on-hand | PARTIALLY_IMPLEMENTED |
| Suppliers | `/suppliers`, `/suppliers/[id]` | Deepest frontend module; in-memory | PARTIALLY_IMPLEMENTED |
| Purchase orders | `/purchase-orders`, `/[id]` | Wizard create, 8 KPIs, filters, workspace, lifecycle, GR link | IMPLEMENTED (FE) |
| Goods receipts | `/goods-receipts`, `/goods-receipts/[id]` | Dashboard hub (KPIs, awaiting-receipt queue, trend, mix, register) + guided receive popup (accepted/damaged per line, delivery note) + header edit + reversal + record page (flow, lines, stock postings, related receipts, activity) + CSV export | IMPLEMENTED (FE) |
| Import shipments/costs | import routes | FE shipment/cost allocation + GR gate (2026-12-03) | PARTIALLY_IMPLEMENTED |
| Customers / quotations / invoices / returns | sales-customer routes | FE CRUD + post/return/AR projection + deep-link highlights (2026-12-03) | PARTIALLY_IMPLEMENTED |
| Pricing / FX / bulk / auto / history | pricing routes | FX store + catalog prices; bulk/auto vary | PARTIALLY_IMPLEMENTED |
| Finance (all) | finance routes | Receipts/payments + cash/bank + AP/AR projections | PARTIALLY_IMPLEMENTED |
| Reports (all) | `/reports/*` | Inventory reports live (incl. stocktaking tab 2026-12-03); other report packs vary | PARTIALLY_IMPLEMENTED |
| Audit log | `/audit-log`, `/audit-log/[id]` | Dashboard-style hub + entry record page + management review (browser-local) 2026-12-12 | PARTIALLY_IMPLEMENTED |
| Settings (all) | `/settings/*`, `/settings/users/[id]` | 7 dashboard-style hubs + user record page, popups, change history (browser-local) 2026-12-12 | PARTIALLY_IMPLEMENTED |
| i18n runtime | shell language controls | EN/AR + RTL/LTR prefs | PARTIALLY_IMPLEMENTED / IMPLEMENTED_UNVERIFIED (direction) |
| Auth / Backend / APIs / DB / Tests | — | Absent | NOT_IMPLEMENTED |

---

## 6. Status counts (baseline)

Approximate counts from this matrix (including governance/process rows):

| Status | Approx. count | Notes |
|--------|---------------|-------|
| `VERIFIED` | 4 | Governance process clauses only (CR rules / warranty exclusion text preserved / support exclusion encoded) — **no business workflow verified** |
| `IMPLEMENTED_UNVERIFIED` | 1 | RTL/LTR direction plumbing |
| `PARTIALLY_IMPLEMENTED` | ~55 | Dashboard, suppliers, thin products/POs/low-stock/i18n/docs, role shells |
| `NOT_IMPLEMENTED` | majority | Placeholder modules + missing backend workflows |
| `BLOCKED` | 1+ | API testing blocked by missing APIs |
| `NOT_INSPECTED` | several | Commercial/deployment/phase schedule items |
| `CONFLICT_DETECTED` | tracked in §3 | CF-01 … CF-12 |

**No business acceptance criterion is `VERIFIED` in this baseline.**

---

## 7. Maintenance instructions

When implementing or verifying a requirement:

1. Locate the `TA-*` ID(s).  
2. Update **Current Status**, **Verification**, **Related Files**, and **Notes**.  
3. Resolve or add **Conflict** rows if needed.  
4. Never edit the contractual text in `TECHNICAL_ANNEX.md` to match the code.  
5. If a written CR changes scope, add a separate CR note and keep original annex IDs for historical requirements.

### Rollup — BP / BL / UI (2026-12-06 remediation + final annex compliance)

Authoritative registry: [`BP_BL_UI_CATEGORY_ID_REGISTRY.md`](./BP_BL_UI_CATEGORY_ID_REGISTRY.md).  
Independent acceptance of prior FE-achievable 100%: **NOT ACCEPTED**. Remediation: [`BP_BL_UI_REMEDIATION_RESUBMISSION.md`](./BP_BL_UI_REMEDIATION_RESUBMISSION.md).  
Final gap closure: [`FINAL_GAP_CLOSURE_AND_ACCEPTANCE_REPORT.md`](./FINAL_GAP_CLOSURE_AND_ACCEPTANCE_REPORT.md) · E2E: [`BP_FULL_CYCLE_E2E_ACCEPTANCE_MATRIX.md`](./BP_FULL_CYCLE_E2E_ACCEPTANCE_MATRIX.md) · suite **461/461**.  
**Final annex compliance + implementation:** [`FINAL_ANNEX_COMPLIANCE_AND_IMPLEMENTATION_REPORT.md`](./FINAL_ANNEX_COMPLIANCE_AND_IMPLEMENTATION_REPORT.md) — Chrome A–F + `:3465` deep-links · hydrate batch · QT/PI price gates · PO mock removed · gates **466**/lint/typecheck/build · Annex 100% still **NOT ACCEPTED**. Priority-1 UI/BP/BL: [`PRIORITY_1_ANNEX_UI_UX_BP_BL_CLOSURE_REPORT.md`](./PRIORITY_1_ANNEX_UI_UX_BP_BL_CLOSURE_REPORT.md) · suite **470**.  
Next-phase CR readiness (no PASS elevation): [`NEXT_PHASE_ARCHITECTURE_READINESS_REPORT.md`](./NEXT_PHASE_ARCHITECTURE_READINESS_REPORT.md) · plans in [`change-requests/`](./change-requests/).

| Category | Annex-strict (PASS ÷ denom, blockers in denom) |
|----------|-----------------------------------------------:|
| Business Processes | **96.6%** (114/118) |
| Business Logic | **100%** (110/110 category) |
| Frontend UI/UX | **75.5%** (83/110) |
| Combined BP+BL+UI | **90.8%** (307/338) |

`TA-RBAC-01` = **BLOCKED** (CR-AUTH-01). Do not declare Annex 100% while BLOCKED/PARTIAL remain. Scores unchanged after compliance pass (evidence + FE UI hardening only).

---

## 8. Technical Annex 02 — next-phase registry (`TA2-*`)

> **Spec:** [`TECHNICAL_ANNEX_02.md`](./TECHNICAL_ANNEX_02.md)  
> **Seeded:** 2026-12-07 · **Completeness correction:** 2026-12-07 · **FE implementation pass:** 2026-12-07  
> **Implementation:** **FE modules implemented under project-owner authorization** — see [`ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md`](./ANNEX_02_IMPLEMENTATION_EXECUTION_REPORT.md)  
> **Commercial adoption:** Pending written client sign-off on `CR-ANNEX-02` (implementation ≠ commercial approval)  
> **Decisions:** [`ANNEX_02_DECISION_REGISTER.md`](./ANNEX_02_DECISION_REGISTER.md) — exact acceptance still gated where marked OPEN  
> **Rule:** Annex 02 does not alter Annex 01 `TA-*` statuses. Overlaps remain Annex 01 obligations; Annex 02 adds depth and new modules.  
> **ID uniqueness:** Prefixes are `PFI|CFM|FY|FYC|PIC|CSM|APW|IDA|SAN|XIE|SPH|CVP|PFD` — no collisions with Annex 01 `TA-*`.

### 8.1 Capability rollup (all 13)

| # | Capability | Prefix | Annex § | Current Status | Classification summary | Backend / CR | Notes |
|---|------------|--------|---------|----------------|------------------------|--------------|-------|
| 1 | Profitability & Financial Intelligence | `TA2-PFI-*` | §2 | **IMPLEMENTED_FE** (estimate) | Shared math + item/customer/supplier tabs | `DEC-TA2-COST-01`, `DEC-TA2-PFI-SUP` | Exact supplier still WAITING_FOR_DECISION |
| 2 | Cash Flow Management | `TA2-CFM-*` | §3 | **IMPLEMENTED_FE** | `cash-flow-statement` + `financial-reports-hub` classes + `/reports/financial/cash-flow` | CR-SCALE-01 | Transfers excluded; AR≠cash; partner capital shown as its own class |
| 3 | Fiscal Year Management | `TA2-FY-*` | §4 | **IMPLEMENTED_FE** | `/fiscal-years` store + UI | CR-AUTH-01 + CR-SCALE-01 | Soft controls; hard close → DEC |
| 4 | FY Closing & Opening Balances | `TA2-FYC-*` | §5 | **IMPLEMENTED_FE** (ops snapshot) | Closing snapshot + opening link; no GL | `DEC-TA2-FY-CLOSE`, `DEC-TA2-GL-01`, CR-GL-01 | Reopen blocked by default |
| 5 | Partners & Investors Capital | `TA2-PIC-*` | §6 | **IMPLEMENTED_FE** | `/partners` + `/partners/[id]` KPIs/statement/treasury | `DEC-TA2-PIC-OWN/WD`, `DEC-TA2-PFI-DIST` | Default ownership = capital pro-rata |
| 6 | Containers & Shipments | `TA2-CSM-*` | §7 | **IMPLEMENTED_FE** (ops) | `/containers` + shipment history | `DEC-TA2-CSM-TRACE` | Exact profit unavailable |
| 7 | Approval Workflow | `TA2-APW-*` | §8 | **IMPLEMENTED_FE** (local) | `/approvals` dashboard + `/approvals/[id]` request record + `/approvals/rules/[id]` rule record (2026-12-11) | **CR-AUTH-01**, `DEC-TA2-APW-OPS` | Explicitly not server RBAC; only SI discount + PI amount gate posting |
| 8 | Item Documents & Attachments | `TA2-IDA-*` | §9 | **IMPLEMENTED_FE** (browser) | Photos + PDF/cert/invoice IDB | CR-DOC-01, `DEC-TA2-IDA-PERSIST` | Honesty banner |
| 9 | Smart Alerts & Notifications | `TA2-SAN-*` | §10 | **IMPLEMENTED_FE** (in-app) | `/alerts` center + rules (`/alerts/rules/[id]`) + alert record pages (`/alerts/[key]`) | CR-MSG-01 for push; `DEC-TA2-SAN-THR` | No external push claimed |
| 10 | Excel Import & Export | `TA2-XIE-*` | §11 | **IMPLEMENTED_FE** (CSV) | Catalog import preview + filtered CSV export | CR-SCALE-01; `DEC-TA2-XIE-DUP` | Explicit dup policy at commit |
| 11 | Supplier Price History | `TA2-SPH-*` | §12 | **IMPLEMENTED_FE** | `/supplier-purchase-prices` hub + `/supplier-purchase-prices/[id]` record (derived from posted docs) | CR-SCALE-01; CVP | Distinct from sell-price history |
| 12 | Cost Visibility & Financial Permissions | `TA2-CVP-*` | §13 | **IMPLEMENTED_FE** (mask) | `/settings/cost-visibility` | **CR-AUTH-01**; `DEC-TA2-CVP-AUTH` | Presentation ≠ server AuthZ |
| 13 | Profitability Dashboard | `TA2-PFD-*` | §14 | **IMPLEMENTED_FE** | `/reports/profitability-dashboard` | CR-SCALE-01, CR-AUTH-01 | Shared selectors; net profit blocked |

### 8.2 Full requirement ID registry

> **Verification refresh 2026-12-07 (final delivery):** FE implementation under owner authorization. **Capability-level status is §8.1**. Per-ID Final Status is authoritative in [`FINAL_ANNEX_01_02_COMPLETION_MATRIX.md`](./FINAL_ANNEX_01_02_COMPLETION_MATRIX.md) (supersedes stale NOT_IMPLEMENTED seed rows below for FE-deliverable IDs). Exact financial acceptance remains gated by open `DEC-TA2-*` and architecture CRs. Handover: [`FINAL_ANNEX_01_02_CLIENT_HANDOVER_REPORT.md`](./FINAL_ANNEX_01_02_CLIENT_HANDOVER_REPORT.md).  
> **FE-deliverable score (Annex 02):** **293 / 293** PASS within authorized FE set; **9** backend/CR BLOCKED; **52** DEC-interim PARTIAL (labeled estimates / soft policies). Reclassified FE PASS: `TA2-APW-AC-04`, `TA2-IDA-02-06`.

#### 8.2.1 Module 01 — `TA2-PFI-*` (Annex §2)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-PFI-01-01 | Gross profit amount per item | PARTIALLY_IMPLEMENTED | Partial FE | Spare Parts only: `/spare-parts` KPI + record Sales & profit tab — spare hub 2026-12-11 (`spare-parts-overview.ts` + tests) |
| TA2-PFI-01-02 | Gross margin % + markup % labeled | PARTIALLY_IMPLEMENTED | Partial FE | 40% example = markup; spare hub/record label margin and markup separately (2026-12-11) |
| TA2-PFI-01-03 | Approved cost basis | BLOCKED (design) | Awaiting decision | `DEC-TA2-COST-01` |
| TA2-PFI-01-04 | Filters item/category/date | NOT_IMPLEMENTED | Frontend-compatible | — |
| TA2-PFI-01-05 | Qty/revenue/COGS/profit columns | PARTIALLY_IMPLEMENTED | Partial FE | Spare record Sales & profit tab (posted SI/SR, EGP via approved rate, cost-missing/FX-missing flagged); cost basis pending `DEC-TA2-COST-01` |
| TA2-PFI-01-06 | Drill-down to SI/SR | PARTIALLY_IMPLEMENTED | Frontend-compatible | Spare record contributing-documents table links to SI/SR (2026-12-11); sales invoice record page Profitability tab: per-line estimate revenue / cost / gross profit / margin % with markup % labelled separately, missing cost or FX ⇒ not shown (2026-12-11) |
| TA2-PFI-02-01 | Customer profitability report | PARTIALLY_IMPLEMENTED | Partial FE | Per-customer profitability tab + hub gross-profit KPI (`customers-hub.ts`); estimate COGS (`DEC-TA2-COST-01`) |
| TA2-PFI-02-02 | Revenue ≠ profit | IMPLEMENTED_FE | Frontend-compatible | Net sales and gross profit shown as separate lines; net profit labelled unavailable |
| TA2-PFI-02-03 | Filters customer/item/dims | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-PFI-DIM` |
| TA2-PFI-02-04 | AR outstanding separate | IMPLEMENTED_FE | Frontend-compatible | Profitability tab shows balance due in its own panel, excluded from profit |
| TA2-PFI-02-05 | Returns/discounts/expenses treatment | PARTIALLY_IMPLEMENTED | Awaiting decision | Default rule applied: discounts and returns reduce net sales; sellable returns reverse COGS; customer expenses not captured → net N/A. Pending `DEC-TA2-PFI-RET/DISC` |
| TA2-PFI-03-01 | Supplier-associated profitability | NOT_IMPLEMENTED | Awaiting decision | Method A/B/C |
| TA2-PFI-03-02 | Mixed-stock behavior | NOT_IMPLEMENTED | Awaiting decision | — |
| TA2-PFI-03-03 | No fabricated exact supplier profit | BLOCKED (design) | Awaiting decision | `DEC-TA2-PFI-SUP` |
| TA2-PFI-AC-01…05 | Acceptance set | NOT_IMPLEMENTED | — | See Annex §2.8 |

#### 8.2.2 Module 02 — `TA2-CFM-*` (Annex §3)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-CFM-01-01…04 | Cash inflows classes | IMPLEMENTED_FE | Partial FE | `classifyMovement`: customer collections / other receipts / partner capital in / opening-adjustment; credit sales never appear until a receipt posts |
| TA2-CFM-02-01…05 | Cash outflows classes | IMPLEMENTED_FE | Partial FE | Supplier payments / other payments / partner withdrawals; operating-expense and import payments fall under “other payments” until a dedicated voucher type exists |
| TA2-CFM-03-01 | Opening cash | IMPLEMENTED_FE | Partial FE | Live balance − movements on/after period start |
| TA2-CFM-03-02 | Total in/out | IMPLEMENTED_FE | Partial FE | KPI strip + composition card |
| TA2-CFM-03-03 | Closing = open + in − out | IMPLEMENTED_FE | Frontend-compatible | Formula strip with balanced/mismatch badge; unit test |
| TA2-CFM-03-04 | Daily/monthly/annual views | IMPLEMENTED_FE | Frontend-compatible | Granularity switch (chart + period table) |
| TA2-CFM-03-05 | Account breakdown | IMPLEMENTED_FE | Partial FE | By-account table → `/cash-movement` / `/bank-movement?account=` |
| TA2-CFM-03-06 | Date filtering | IMPLEMENTED_FE | Frontend-compatible | DateRangeFilter + fiscal-year quick filter |
| TA2-CFM-03-07 | Drill-down | IMPLEMENTED_FE | Frontend-compatible | Transactions table → voucher (`/receipts-payments?rp=`) |
| TA2-CFM-04-01…03 | Internal transfer treatment | IMPLEMENTED_FE | Frontend-compatible | Excluded from in/out; net zero consolidated; shown as transfer class per account |
| TA2-CFM-AC-01…05 | Acceptance set | IMPLEMENTED_FE | — | AC-05: page states cash flow ≠ net profit (resolves QA D-A2-CFM-03) |

#### 8.2.3 Module 03 — `TA2-FY-*` (Annex §4)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-FY-01 | Create FY dates | NOT_IMPLEMENTED | Frontend-compatible | — |
| TA2-FY-02 | Display current FY | NOT_IMPLEMENTED | Frontend-compatible | — |
| TA2-FY-03 | View previous FYs | NOT_IMPLEMENTED | Frontend-compatible | — |
| TA2-FY-04 | Associate transactions to period | NOT_IMPLEMENTED | Partial FE | — |
| TA2-FY-05 | Reject end &lt; start | NOT_IMPLEMENTED | Frontend-compatible | — |
| TA2-FY-06 | Prevent overlaps | NOT_IMPLEMENTED | Frontend-compatible | — |
| TA2-FY-07 | Reports by FY | NOT_IMPLEMENTED | Partial FE | — |
| TA2-FY-08 | Open vs closed | NOT_IMPLEMENTED | Frontend-compatible | — |
| TA2-FY-09 | Post-close controls | NOT_IMPLEMENTED | Awaiting decision + CR-AUTH-01 | `DEC-TA2-FY-CLOSE` |
| TA2-FY-10 | Outside-FY handling | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-FY-PERIOD` |
| TA2-FY-AC-01…04 | Acceptance set | NOT_IMPLEMENTED | — | — |

#### 8.2.4 Module 04 — `TA2-FYC-*` (Annex §5)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-FYC-01-01…11 | Closing snapshot elements | NOT_IMPLEMENTED | Partial FE / Awaiting | Valuation → COST-01 |
| TA2-FYC-02-01…06 | Opening balances + link/verify/dedupe/audit | NOT_IMPLEMENTED | Partial FE | — |
| TA2-FYC-03 | Pre-close / reconcile / reopen process | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-FY-CLOSE/REOPEN` |
| TA2-FYC-AC-01…05 | Acceptance set | NOT_IMPLEMENTED | — | GL not invented |

#### 8.2.5 Module 05 — `TA2-PIC-*` (Annex §6)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-PIC-01-01…09 | Partner profile fields | PARTIALLY_IMPLEMENTED | Frontend-compatible | Auto code; full profile dialog on `/partners` (name EN/AR, phone required, email/address optional, entry date, status, notes); docs/attachments still IDA |
| TA2-PIC-02-01…11 | Capital contributions ledger | PARTIALLY_IMPLEMENTED | Partial FE | Append-only; date, method, currency-matched cash/bank account, reference, notes; USD converted to EGP base at dated FX (no silent mixed-currency sums; missing rate flagged) |
| TA2-PIC-03-01…05 | Ownership % + history + effective dates | PARTIALLY_IMPLEMENTED | FE decision default | Default `capital_pro_rata` (`DEC-TA2-PIC-OWN` a) on net capital (capital reductions included, dated history); manual schedule dialog with 100% gate + history; ownership-total KPI |
| TA2-PIC-04-01…08 | Profit allocation / distributable profit | PARTIALLY_IMPLEMENTED | Partial FE | FY-scoped approval dialog: company profit estimate shown separately, explicit distributable + confirmation, allocation preview by ownership; one allocation per FY (04-07); 100% ownership base required. Not linked to Module 07 approval requests |
| TA2-PIC-05-01…05 | Withdrawals + classification | PARTIALLY_IMPLEMENTED | Partial FE | Withdrawal dialog with 4 classifications; profit payment capped at unpaid entitlement, capital reduction capped at capital; not OpEx. Approval status (05-02) not wired to Module 07 |
| TA2-PIC-06 | Partner statement | PARTIALLY_IMPLEMENTED | Frontend-compatible | Statement now separates capital balance / entitlement / paid distributions / advances / draws; outstanding = entitlement − paid − offsets (default offsets pending `DEC-TA2-PIC-WD`) |
| TA2-PIC-07-01…08 | Partner reports | PARTIALLY_IMPLEMENTED | Frontend-compatible | Dashboard-style `/partners`: period filter, 6 KPIs, ownership donut, capital history (07-07), partner ledger table + export, distribution history. Annual performance statement (07-08) not a dedicated report |
| TA2-PIC-AC-01…06 | Acceptance set | PARTIALLY_IMPLEMENTED | FE demo | Durable multi-user equity → CR-SCALE-01 |

#### 8.2.6 Module 06 — `TA2-CSM-*` (Annex §7)

| ID | Requirement (short) | Status | Classification | Related Files | Notes |
|----|---------------------|--------|----------------|---------------|-------|
| TA2-CSM-01-01…14 | Container profile | PARTIALLY_IMPLEMENTED | Partial FE | `import-shipments-store`, `/import-shipments/[id]` | Profile + derived customs status (2026-12-12); related documents are notes only |
| TA2-CSM-02-01…04 | Status workflow + history + invalid transitions | NOT_IMPLEMENTED | Partial FE | status enum shorter today | `DEC-TA2-CSM-MAP/WF` |
| TA2-CSM-03-01…07 | Contents expected/received/damage | PARTIALLY_IMPLEMENTED | Partial FE | shipment lines | — |
| TA2-CSM-04-01…04 | Costs + allocation methods | PARTIALLY_IMPLEMENTED | FE 2026-12-11: TA2 cost types + §33 methods, cost per item / per unit / landed total on `/import-costs/[id]` | `import-costs-store` | Annex 01 §33 methods only (no volume, DEC-TA2-CSM-VOL); no GL posting (DEC-TA2-GL-01) |
| TA2-CSM-05-01…02 | Container profitability + no fabrication | BLOCKED (design) | Awaiting decision | — | `DEC-TA2-CSM-TRACE` |
| TA2-CSM-06-01…09 | Container reports | PARTIALLY_IMPLEMENTED | FE 2026-12-12: `/containers` hub — by stage (06-01), expected arrivals (06-02), delayed (06-03), total import charges KPI (06-04), cost by container (06-05), supplier shipments (06-08), received vs expected (06-09); item quantities per container on `/containers/[id]` (06-07) | `src/components/containers/*`, `import-shipments-overview` | 06-06 container profitability blocked by `DEC-TA2-CSM-TRACE` (shown as pending, never estimated) |
| TA2-CSM-AC-01…06 | Acceptance set | NOT_IMPLEMENTED | — | — | — |

#### 8.2.7 Module 07 — `TA2-APW-*` (Annex §8)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-APW-01-01…07 | Configurable approval rules / thresholds | PARTIALLY_IMPLEMENTED | Partial FE | `DEC-TA2-APW-OPS`. 2026-12-11: full rule CRUD on `/approvals` + `/approvals/rules/[id]` (code, operation, threshold in the operation's unit, catalog role, step sequence, effective date, active/inactive); multi-step chains — one step per sequence level, strictest matching rule wins (`approvalChainFor`); rules referenced by requests cannot be deleted (deactivate only); Annex §8.1 examples seeded only on explicit click. 2026-12-11: active `purchase_invoice_above_threshold` rules (EGP; USD via invoice-date FX, missing FX ⇒ approval) gate PI posting in the UI — submit for approval, pending, approved, rejected states on list + record page (`purchaseInvoiceApproval` / `purchaseInvoiceCanPost`). FE-only gate: store `postPurchaseInvoice` is not server-enforced (CR-AUTH-01). 2026-12-11: active `discount_above_threshold` rules gate sales invoice posting (`salesInvoiceApprovalGate`): discount % vs strictest matching rule → request with reason, pending / approved / rejected on the record page; an approval covers only the discount % it was requested for (edit ⇒ new request). Same FE-only honesty (CR-AUTH-01) |
| TA2-APW-02 | Status model | IMPLEMENTED (FE) | Frontend-compatible | 2026-12-11: one status model for every operation — Draft → Pending Approval → Approved / Rejected / Returned for Modification → Resubmitted, Cancelled; terminal states locked; transitions guarded in `approvals-store.ts` (`approvalActionsFor`, `ApprovalError('invalid-transition')`); reject/return require a comment; one open request per transaction (duplicate pending blocked, older draft/returned superseded). `approvals-store.test.ts` |
| TA2-APW-03 | Approval records / history | IMPLEMENTED (FE) | Frontend-compatible | 2026-12-11: every request keeps requester, operation, original/proposed value, reason, request date, approver, decision, decision date, rejection reason, related transaction, plus multi-step chain snapshot (`steps`) and append-only `history` (actor + role + ISO datetime + comment). Shown on `/approvals/[id]` (details, value comparison, chain, history); activity log stamps via `logClientActivity`. Browser-local only |
| TA2-APW-04 | FE vs server enforcement honesty | IMPLEMENTED (FE label) / BLOCKED (server) | Backend for real AuthZ | **CR-AUTH-01**. 2026-12-11: `HonestyNote` on overview + both record pages states FE-local vs server-enforced and the acting demo user; each operation labeled "Gates posting" (SI discount, PI amount) vs "Manual requests"; self-approval by the single demo user flagged on the record. No server enforcement claimed |
| TA2-APW-05 | Approval reports | IMPLEMENTED (FE) | Frontend-compatible | 2026-12-11: `/approvals` — pending queue, approved / rejected / returned tabs, full history table with filtered export, status mix, requests-vs-decisions trend, avg + median decision time, oldest waiting, duration by operation, transactions exceeding thresholds (`buildApprovalsReport`) |
| TA2-APW-AC-01…05 | Acceptance set | PARTIAL (FE) | — | AC-01 rules with threshold + role catalog + step + effective date + active flag (create/edit/activate/delete-if-unused); AC-02/03/05 FE-verified (tests + Browser pane EN/AR, desktop/mobile 2026-12-11); AC-04 labeled. Operation catalog + approval authority remain `DEC-TA2-APW-OPS`; server enforcement CR-AUTH-01 |

#### 8.2.8 Module 08 — `TA2-IDA-*` (Annex §9)

| ID | Requirement (short) | Status | Classification | Related Files | Notes |
|----|---------------------|--------|----------------|---------------|-------|
| TA2-IDA-01-01 | Item photos | PARTIALLY_IMPLEMENTED | Partial FE | item/spare details | Annex 01 photo |
| TA2-IDA-01-02 | PDF catalogues | NOT_IMPLEMENTED | Partial FE | — | Mandated category |
| TA2-IDA-01-03 | Product certificates | NOT_IMPLEMENTED | Partial FE | — | Mandated category |
| TA2-IDA-01-04 | Supplier invoices (attachments) | NOT_IMPLEMENTED | Partial FE | — | Mandated category |
| TA2-IDA-01-05 | Extra categories | NOT_IMPLEMENTED | Awaiting decision | — | `DEC-TA2-IDA-CAT` |
| TA2-IDA-02-01…04 | Upload/list/metadata/limits | PARTIALLY_IMPLEMENTED | Partial FE | attachments panels | Limits pending |
| TA2-IDA-02-05 | No false durable storage claim | PARTIALLY_IMPLEMENTED | Frontend-compatible | — | Honesty |
| TA2-IDA-02-06 | Activity log attach/remove | PARTIALLY_IMPLEMENTED | Partial FE | activity helpers | — |
| TA2-IDA-02-07 | Multiple per category | PARTIALLY_IMPLEMENTED | Partial FE | — | — |
| TA2-IDA-02-08 | Durable multi-user persistence | NOT_IMPLEMENTED | Backend / CR | — | CR-DOC-01 |
| TA2-IDA-AC-01…05 | Acceptance set | NOT_IMPLEMENTED | — | — | — |

#### 8.2.9 Module 09 — `TA2-SAN-*` (Annex §10)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-SAN-01-01 | Low stock alert | IMPLEMENTED_FE | Partial FE | 2026-12-12: `/alerts` generator over `listLowStockRows` under rule `ALR-STK` (below-min = warning, zero = critical; "out only" mode). `src/lib/smart-alerts.ts` |
| TA2-SAN-01-02 | Overdue customer balances | IMPLEMENTED_FE | Partial FE | 2026-12-12: rule `ALR-AR` — due = invoice date + credit terms (no due-date field on SI), grace + critical days, min amount. Interim defaults keep the earlier aging behaviour |
| TA2-SAN-01-03 | Due invoices | IMPLEMENTED_FE | Partial FE | 2026-12-12: rules `ALR-AP-DUE` (posted PI due date) and `ALR-AR-DUE` (SI + terms): due-soon = info, overdue = warning, optional critical days |
| TA2-SAN (ext.) | Cheques due (from TA3-CHQ-04) | IMPLEMENTED_FE | Partial FE | 2026-12-12: rule `ALR-CHQ` (type `cheque_due`): open received / issued cheques due within lead days = info, past due = warning, past critical days = critical; links to `/cheques/[id]`. Added to stored rule sets on load. `smart-alerts.test.ts`, `cheques-store.test.ts` |
| TA2-SAN-01-04 | Container arrival | IMPLEMENTED_FE | Partial FE | 2026-12-12: rule `ALR-CTR` — ETA within lead days / ETA passed / optional arrival notice from import-shipment status + dates |
| TA2-SAN-02-01 | In-app notification center | IMPLEMENTED_FE | FE | `/alerts` dashboard-style center (KPIs, severity mix, by-type, status tabs, search/filters, export) + top-bar bell → `/alerts/[key]` |
| TA2-SAN-02-02 | Entity ref, severity, created-at ISO, deep-link | IMPLEMENTED_FE | FE | Stable first-detected ISO per alert key (persisted), record + party deep-links (`record-routes`), alert record page `/alerts/[key]` |
| TA2-SAN-02-03 | Acknowledge / dismiss without deleting data | IMPLEMENTED_FE | FE | Ack (note) / dismiss (reason required) / reopen; history stamped with session user + ISO time + activity log. Source records untouched (unit-tested) |
| TA2-SAN-02-04 | Recalculate from live data | IMPLEMENTED_FE | Partial FE | `refreshSmartAlerts()` on load + "Recalculate"; cleared conditions → `resolved`, reappearing → `recurred`. Browser-local, not server-scheduled |
| TA2-SAN-02-05 | Configurable thresholds | IMPLEMENTED_FE (interim defaults) | Awaiting client decision | Alert rules CRUD (`alert-rules-store`, `/alerts/rules/[id]`, add/edit dialog with live preview), one active rule per type/scope. Defaults remain interim until `DEC-TA2-SAN-THR` |
| TA2-SAN-02-06 | Role-based alert visibility | PARTIALLY_IMPLEMENTED | Backend enforce | Per-rule audience + "View as" display filter only — not enforced (CR-AUTH-01) |
| TA2-SAN-02-07 | External push delivery | NOT_IMPLEMENTED | Backend / CR | Shown as not enabled on `/alerts` (CR-MSG-01); no push claimed |
| TA2-SAN-02-08 | Shared multi-user alert state | NOT_IMPLEMENTED | Backend / CR | Ack/dismiss state is per browser (CR-SCALE-01) |
| TA2-SAN-AC-01…05 | Acceptance set | PARTIALLY_IMPLEMENTED | — | AC-01…04 met in FE (`src/lib/smart-alerts.test.ts`, browser check EN/AR + mobile 2026-12-12). AC-05 waits on `DEC-TA2-SAN-THR`. Not VERIFIED — needs UAT |

#### 8.2.10 Module 10 — `TA2-XIE-*` (Annex §11)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-XIE-01-01…04 | Filtered export + honesty + i18n + CVP columns | PARTIALLY_IMPLEMENTED | Partial FE | Dense-list CSV patterns exist |
| TA2-XIE-02-01…05 | Template/validate/preview/confirm + ~5k use case | NOT_IMPLEMENTED | Partial FE | 5k durable → CR-SCALE-01 |
| TA2-XIE-02-06 | Duplicate handling policy | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-XIE-DUP` |
| TA2-XIE-02-07 | No fake import success | PARTIALLY_IMPLEMENTED | Frontend-compatible | Design-system rule |
| TA2-XIE-02-08 | Import batch activity log | NOT_IMPLEMENTED | Partial FE | — |
| TA2-XIE-02-09 | Server-validated import API | NOT_IMPLEMENTED | Backend / CR | CR-SCALE-01 + CR-AUTH-01 |
| TA2-XIE-03-01…03 | Supported entities | PARTIALLY_IMPLEMENTED | Awaiting for extras | Catalog primary; Spare Parts CSV import (template→validate→preview→confirm, skip/update/reject per run) + filtered export 2026-12-11 — browser-local only (`spare-parts-csv-import.ts` + tests). **2026-12-17 — purchase invoice lines (TA2-XIE-03-03, client request over WhatsApp: a 419-line supplier order):** direct purchase invoice popup → Lines → "Import lines" reads a CSV (`partNumber`, `quantity`, `unitPrice`; also accepts the supplier sheet headers Part No. / Qty / EXW price) and fills the draft lines; rows match an existing item by item code, part number, OEM or barcode; a repeated item becomes one line with summed qty at the weighted price (invoice keeps one line per item, total unchanged); unknown / ambiguous codes and qty or price ≤ 0 are listed as not imported. Nothing is saved until the invoice is saved, so the usual form checks and activity log apply. CSV template on the popup and on the list Import dialog (which now explains the path instead of "not available"). Items are not created by this import — add them first with the Spare Parts import. `purchase-invoice-lines-csv.ts` + `purchase-invoice-lines-csv.test.ts` 4/4. Field map not yet signed off under `DEC-TA2-XIE-ENT`; browser-local only |
| TA2-XIE-AC-01…05 | Acceptance set | NOT_IMPLEMENTED | — | — |

#### 8.2.11 Module 11 — `TA2-SPH-*` (Annex §12)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-SPH-01-01…08 | Supplier price history fields | IMPLEMENTED_FE | Frontend-compatible | ≠ `TA-31` sell history. `src/lib/supplier-price-history.ts` rows carry item, supplier, unit price, currency, qty, source doc (PO/PI/shipment) + status, effective date, recorded-at from the source document (ISO) and recorded-by when the document stores an actor (PO); manual source absent (`DEC-TA2-SPH-MAN`) 2026-12-12 |
| TA2-SPH-02-01…02 | Append-only + auto-capture from purchasing | IMPLEMENTED_FE | Partial FE | Derived from posted documents only: PO submitted→received, PI posted, shipment in-transit→closed (draft/cancelled/void excluded); every observation kept, same PO price repeated on shipment/PI collapses to one price point, invoice variance stays a new point (`src/lib/supplier-prices-overview.ts`, tests `supplier-prices-overview.test.ts`) 2026-12-12. Recomputed in-browser, not a durable audit store (CR-SCALE-01) |
| TA2-SPH-02-03 | Manual observations | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-SPH-MAN` — hub Import shows an honest unavailable dialog citing the decision |
| TA2-SPH-02-04…06 | Query/trend + distinguish landed/sell | IMPLEMENTED_FE | Frontend-compatible | Hub `/supplier-purchase-prices` (dashboard style 2026-12-12): date range + item/supplier/currency filters (`?item=`/`?supplier=` deep links), KPIs, capture-source donut, price index trend, movement (up/down/stable/single), price-lines table (last/change/min–max/avg/obs), supplier scorecard, multi-supplier comparison, latest observations, CSV + PDF/Excel export of the filtered set. Record page `/supplier-purchase-prices/[itemId~supplierId]` (`?cur=`): last/change/min/max/avg/qty KPIs, step price trend, price context card separating supplier price vs agreed link price vs catalog cost vs last landed cost vs selling price, peer suppliers, tabs History / Supplier comparison / Source documents linking to PO/PI/shipment records. Also spare record Supplier prices tab and supplier record Prices tab (2026-12-11) |
| TA2-SPH-02-07 | CVP visibility | PARTIALLY_IMPLEMENTED | Partial FE / CR-AUTH-01 | Hub, record page and exports gated on `supplier_commercial`; landed/catalog cost on record page gated on `item_cost`; FE masking only (CR-AUTH-01) |
| TA2-SPH-02-08 | Durable shared history | NOT_IMPLEMENTED | Backend / CR | CR-SCALE-01 |
| TA2-SPH-AC-01…05 | Acceptance set | PARTIALLY_IMPLEMENTED | — | AC-01…04 met in-browser (unit tests + browser check EN/AR, desktop/mobile 2026-12-12); AC-05 UI masking only until CR-AUTH-01 |

#### 8.2.12 Module 12 — `TA2-CVP-*` (Annex §13)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-CVP-01-01…05 | Protected data classes | NOT_IMPLEMENTED | Spec | Cost/profit/supplier/partner/cash? |
| TA2-CVP-02-01…04 | Permission keys + UI mask + export omit + nav deny | NOT_IMPLEMENTED | Partial FE | — |
| TA2-CVP-02-05 | Honesty: FE ≠ server security | NOT_IMPLEMENTED | Frontend-compatible | Mandatory |
| TA2-CVP-02-06 | Grant authority | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-CVP-AUTH` |
| TA2-CVP-02-07 | Server-side enforcement | NOT_IMPLEMENTED | Backend / CR | **CR-AUTH-01** |
| TA2-CVP-AC-01…05 | Acceptance set | NOT_IMPLEMENTED | — | — |

#### 8.2.13 Module 13 — `TA2-PFD-*` (Annex §14)

| ID | Requirement (short) | Status | Classification | Notes |
|----|---------------------|--------|----------------|-------|
| TA2-PFD-01-01 | Daily profitability | NOT_IMPLEMENTED | Partial FE | — |
| TA2-PFD-01-02 | Monthly profitability | NOT_IMPLEMENTED | Partial FE | — |
| TA2-PFD-01-03 | Annual / FY profitability | NOT_IMPLEMENTED | Partial FE | Needs Module 03 |
| TA2-PFD-02-01 | Item dimension | NOT_IMPLEMENTED | Partial FE | `TA2-PFI-01` |
| TA2-PFD-02-02 | Supplier dimension | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-PFI-SUP` |
| TA2-PFD-02-03 | Customer dimension | NOT_IMPLEMENTED | Partial FE | `TA2-PFI-02` |
| TA2-PFD-02-04 | Container dimension | NOT_IMPLEMENTED | Awaiting decision | `DEC-TA2-CSM-TRACE` |
| TA2-PFD-03-01…08 | Labels, filters, drill-down, CVP, honesty, charts, durability | NOT_IMPLEMENTED | Mixed | CR-SCALE-01 / CR-AUTH-01 |
| TA2-PFD-AC-01…05 | Acceptance set | NOT_IMPLEMENTED | — | — |

### 8.3 Open decisions (`DEC-TA2-*`) — authoritative list in Annex 02 §16

Highest blockers for exact financial / security acceptance:

`DEC-TA2-COST-01`, `DEC-TA2-PFI-SUP`, `DEC-TA2-CSM-TRACE`, `DEC-TA2-PIC-OWN`, `DEC-TA2-PIC-WD`, `DEC-TA2-PFI-DIST`, `DEC-TA2-FY-CLOSE`, `DEC-TA2-GL-01`, `DEC-TA2-XIE-DUP`, `DEC-TA2-CVP-AUTH`, `DEC-TA2-IDA-PERSIST`, `DEC-TA2-APW-OPS`.

### 8.4 Duplicate-ID / missing-reference check (2026-12-07)

| Check | Result |
|-------|--------|
| Annex 02 prefixes vs Annex 01 `TA-*` | **No collision** (`TA2-` prefix) |
| New module prefixes | `SAN`, `XIE`, `SPH`, `CVP`, `PFD` added; Modules 01–08 prefixes preserved |
| Modules 01–08 existing IDs | **Preserved** (no renumber) |
| Coverage matrix | Annex 02 §19 — all 13 capabilities |
| Missing Modules 09–13 (pre-correction) | **Corrected** this pass |

### 8.5 Maintenance for `TA2-*`

1. Implement only after Annex 02 written approval (`CR-ANNEX-02`) and any required architecture CRs.  
2. Update rows here with status / files / evidence.  
3. Never rewrite Annex 01 to absorb Annex 02.  
4. Never mark server security satisfied by FE approval UI or FE cost masking.  
5. Do not invent accounting policies to clear `DEC-TA2-*` rows.


---

## 9. Technical Annex 03 — Legacy parity (`TA3-*`)

> **Spec:** [`TECHNICAL_ANNEX_03.md`](./TECHNICAL_ANNEX_03.md) · **CR:** [`change-requests/CR-ANNEX-03.md`](./change-requests/CR-ANNEX-03.md)  
> **Source:** Quick Systems walkthrough over AnyDesk, 2026-12-12 (read-only).

| ID | Requirement | Status | Authorization | Notes |
|----|-------------|--------|---------------|-------|
| TA3-EXP-01…09 | Operating expenses & expense types; net profit | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/expenses`, `/expenses/[id]`, `expenses-store.ts` (draft→posted→void, treasury debit/credit, `referenceType: expense` → operating outflow), types manager, CSV export; net profit = gross profit − posted expenses at company level (`netProfitStatus`); `expenses-store.test.ts` 7/7, `profit-reports-hub.test.ts` 9/9; browser EN/AR + mobile 2026-12-12 (post 250 → cashbox 1,000→750, void → 1,000). Browser-local, not a GL |
| TA3-PRT-01…07 | Purchase returns to supplier | PARTIALLY_IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/purchase-returns`, `/purchase-returns/[id]`, `purchase-returns-store.ts`: linked to posted PI, qty ≤ invoiced − returned and ≤ on hand, stock issue `purchase-return`, credit → invoice outstanding then supplier credit (AP aging FIFO), void reverses once, PI void blocked; supplier statements + party balances show return credits; purchasing reports hub nets posted returns by return date (TA3-PRT-06; invoice rows stay gross); PI "Paid" excludes return credits; `purchase-returns-store.test.ts` 5/5, `purchasing-reports-hub.test.ts` 8/8; browser EN/AR 2026-12-12 (PI 200 → return 3×20 → remaining 140, net purchases 140 less returns 60). Defaults of `DEC-TA3-PRT-*` still awaiting approval · 2026-12-13 client confirmed defaults DEC-TA3-PRT-AP (credit supplier, no cash refund) and DEC-TA3-PRT-PI (posted invoice only) as matching the legacy program |
| TA3-SDS-01…04 | Settlement discounts allowed / earned | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/settlement-discounts`, `/settlement-discounts/[id]`, `settlement-discounts-store.ts`: numbered DSA/DSE vouchers, draft → posted → void, no cash movement; optional link to a posted sales / purchase invoice with cap = effective outstanding (re-checked at post), otherwise the account balance (oldest first). Allowed reduces customer outstanding, statement (credit line), AR aging (linked first, then FIFO with receipts), customer balances and sales-invoice outstanding; earned reduces PI outstanding (linked) or joins AP FIFO, supplier statement, supplier balances. Net profit = gross profit − expenses − allowed + earned (default of `DEC-TA3-SDS-PL`, still awaiting approval); SI cancel / PI void blocked while a posted discount is linked. `?create=allowed|earned&party=&invoice=` prefill. `settlement-discounts-store.test.ts` 7/7; browser 2026-12-12 (SI 1,000 − DSA 100 → statement 900; PI 500 − DSE 50 → 450, void → 500; cap guard; AR mobile). Browser-local, not a GL · 2026-12-13 client confirmed DEC-TA3-SDS-PL (allowed reduces, earned increases net profit) |
| TA3-GTM-01…03 | General treasury deposit / withdrawal | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/treasury-vouchers`, `/treasury-vouchers/[id]`, `treasury-vouchers-store.ts`: DEP/WDR vouchers to a cashbox or bank, draft → posted → void, movement `referenceType: treasury-voucher`; closed classification list (misc income, refund received, loan received, other deposit · loan repayment, security deposit, staff advance, other withdrawal — "other" needs a note), each with a fixed cash-flow class (other receipts/payments, new `loan_proceeds` / `loan_repayment`) shown on list, record and cash-flow report; partner capital, expenses, customer receipts and supplier payments are not offered (TA3-GTM-03). Overdraft refused on post and on voiding a spent deposit. Finance overview cash position shows "General deposits & withdrawals (net)". `treasury-vouchers-store.test.ts` 5/5; browser 2026-12-12 (DEP 1,000 + WDR 300 → cash-flow 700 balanced, classes shown). Ambiguities: annex example "owner top-up" conflicts with TA3-GTM-03 → routed to Partners, not offered here; general deposits are cash only and **not** in net profit (no decision in Annex 03 — flag for client) |
| TA3-CHQ-01…04 | Cheques | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/cheques`, `/cheques/[id]`, `cheques-store.ts`, `types/cheque.ts`: register CHR- (received, from customers) / CHI- (issued, to suppliers) with cheque no., drawer bank, our bank, amount, currency, cheque / due / recorded dates, notes; duplicate (direction + party + cheque no.) refused; party, amount and currency locked after recording (TA3-CHQ-01). Received: in hand → deposited → collected / bounced; collection posts one bank movement `referenceType: cheque` (cash flow = customer collection); bounce allowed from in hand or deposited and restores the customer balance from the bounce date (TA3-CHQ-02). Issued: issued → cleared / cancelled; clearing debits the bank (overdraft refused, cash flow = supplier payment), cancel restores the supplier balance (TA3-CHQ-03). Due list: "Due soon" view with 7 / 14 / 30 days + KPI; Smart Alert type `cheque_due` (rule `ALR-CHQ`, 7 lead days, 14 critical days, seeded into existing rule sets) (TA3-CHQ-04). Balances: customer/supplier statement lines, AR/AP aging (as-of aware), invoice effective outstanding (FIFO), customer/supplier balance pages, finance overview. `cheques-store.test.ts` 6/6; browser 2026-12-12 (CHR 300 → deposit → collect: bank +300 once, statement 600; CHI 500 clear refused on 300 balance; cancel → statement shows issued + cancelled). **Defaults awaiting client (Annex 03 silent):** a received cheque credits the customer when recorded (not on collection); an issued cheque settles the supplier when handed over (not on clearing); cheques are account-level, not linked to an invoice; no cheque endorsement to a third party; no delete (cancel / bounce only). Gap: no bank fees on bounce, no partial collection |
| TA3-TFX-01…03 | Treasury transfer & currency conversion | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/treasury-transfers`, `/treasury-transfers/[id]`, `treasury-transfers-store.ts`, `types/treasury-transfer.ts`: TRF- documents between any two active cashboxes / banks (cashbox↔cashbox, cashbox↔bank, bank↔bank), posted at once; different currencies need an entered EGP-per-USD rate (prefilled from the latest stored rate) and store both amounts (out / in); same account, inactive account, zero amount and insufficient balance refused; both legs `referenceType: transfer` with rollback → transfer category in finance hub, transfer_in/out in reports, excluded from income/expense in cash flow (TA2-CFM-04); void reverses both legs once (blocked if the receiving account no longer holds the amount); activity log with user + datetime; CSV export. **Default `DEC-TA3-TFX-FXD`: no FX gain/loss is recorded — the two amounts simply move (client to confirm).** `treasury-transfers-store.test.ts` 3/3. Gaps: no GL; FX revaluation out of scope (CR-FX-MULTI-01) |
| TA3-SLP-01…05 | Salespeople & job titles | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/salespeople`, `/salespeople/[id]`, `salespeople-store.ts`, `types/salesperson.ts`: SLP- master (name EN/AR, job title, phone, status, notes) and job titles master (delete refused while in use); delete salesperson refused when used on invoices / quotations; optional `salespersonId` on quotations and sales invoices (carried quotation → invoice; empty = without salesperson), shown on both detail pages; sales & profit reports filter `sp` (incl. "without salesperson") via `SalespersonSelect`; workspace KPIs from posted sales by salesperson, date range, honest import dialog, CSV export. Commission not built (TA3-SLP-05 out of scope). `salespeople-store.test.ts` 2/2 |
| TA3-NWS-01…03 | Net-worth snapshot | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/net-worth`, `/net-worth/[id]`, `net-worth-store.ts`, `types/net-worth.ts`: live position per currency (no blending) = inventory at catalogue cost (USD cost → USD, else EGP cost → EGP) + active cashboxes + active banks + customer receivables − supplier payables; cost coverage % of stock lines shown; optional combined estimate at the latest stored rate; NWS- snapshots saved frozen with notes, user and datetime, listed, detail page compares to now; labelled "Net-worth snapshot", never "income statement". `net-worth-store.test.ts` 1/1. Gaps: inventory value is an estimate until `DEC-TA2-COST-01`; not a balance sheet / GL |
| TA3-POS-01…05 | Fast sales entry & printing | IMPLEMENTED (FE) | FE authorized 2026-12-12; legacy F-key layout 2026-12-13 | `pos-print.ts`, `components/pos/*`, `sales-invoice-form-dialog.tsx`: scan field (barcode → item code → part number, repeat scan +1); legacy F-keys in the invoice popup — F1 close, F2 search item, F3 line discount, F4 sales return (new tab), F5 scan field, F6 reprint last receipt, F7 delete line, F9 save + print receipt — plus Alt+N add line, Ctrl+Enter save, Esc; shortcut legend in the footer. 80 mm receipt (preview, reprint last, paid/remaining and foreign currency lines), barcode labels (3 sizes). Browser print, or direct ESC/POS to a paired USB / COM receipt printer with cash drawer (CR-HW-01 browser-direct, 2026-12-13; TA3-POS-05) — no physical-device test. F8 toggles the sub sales invoice (DEC-TA3-D11, 2026-12-13). `pos-print.test.ts` 3/3 |
| TA3-SSR-01…03 | Stock search (legacy "بحث في المخزن") | IMPLEMENTED (FE) | Client request 2026-12-13 (WhatsApp photos of the legacy screen; legacy F1/F2 tested over AnyDesk, nothing saved) | `/stock-search`, `stock-search.ts`, `components/stock-search/*`, nav leaf under Inventory (`stock.search.view`). **01** search by item name or item code (code / part no. / OEM / barcode), filters warehouse (all or one), group (main category), show zero quantity, include inactive; hardware scan fills the code search. **02** columns item code, name, group, warehouse, sell price, average purchase, quantity, total sale (qty × sell), last purchase; footer totals: total purchase (qty × average) and total sale; KPIs; USD / EGP switch; CSV export of the filtered rows; Import opens an honest "not on this screen" dialog; every row opens the item by stable code. **03** F1 edit average price / F2 edit last price for the selected row (↑ ↓ select, Enter opens; pencil buttons too) → `setItemStockCost` stores a manual value per currency with ISO time + item and client activity; it is shown until a newer posted purchase invoice in that currency. Average / last otherwise = weighted average / last unit price of posted purchase invoices in that currency, else the item card cost; source shown on hover. Cost columns follow item-cost visibility (TA2-CVP). No date-range filter: the screen is a live snapshot like the legacy one. Gaps: legacy size / color filters not built (items have no size / color fields — Change Request if wanted); estimate, not FIFO / ledger valuation (`DEC-TA2-COST-01`). `stock-search.test.ts` 3/3 |
| TA3-DJR-01…02 | Daily journal report | IMPLEMENTED (FE) | FE authorized 2026-12-12 | `/daily-journal`, `daily-journal.ts`: every posted document dated in the selected day / range — sales invoices, sales returns, purchase invoices, purchase returns, receipts, payments, expenses, deposits, withdrawals, settlement discounts, transfers, cheques (not cancelled) and standalone stock operations (document-backed stock moves and transfer-in legs skipped) — with amount + currency (or units), party, user and exact time (from the activity log, else the record's own stamp); totals by document type per currency (click to filter), type filter, search, CSV export, every row opens its record by stable ID. `daily-journal.test.ts` 2/2. Gaps: user shown only where this browser logged the action; not a GL journal |
| TA3-D-01…11 | Behaviour differences | PARTIALLY_IMPLEMENTED (FE) | Client ruling 2026-12-13: "same functions as the old program" | Rulings in Annex 03 §12, with these client decisions recorded (annex text unchanged): **D-01** edit posted = automatic void + draft copy (`reviseSalesInvoice` / `revisePurchaseInvoice`, direct PIs only; blockers of cancel/void apply; `revisionOf` / `revisedBy` links) — other document types keep void + new; **D-02** paid / remaining on the credit sales invoice (`paidAmount`, collected to a same-currency cashbox on post, rest receivable; purchase invoices already had `settlementAmount`); **D-03** invoice-level EUR / GBP / TRY on sales invoices at an entered USD rate, books stay USD (`fx` block, `foreign-currency.ts`), optional item list prices per currency (`setItemForeignPrices`, item page dialog) — per-line currency NOT built, other documents stay USD/EGP (client accepted sales-invoice-only 2026-12-13), “Lira” = Turkish lira (TRY), client-confirmed 2026-12-13, Change Request `CR-FX-MULTI-01` scope reduced to this; **D-03 superseded 2026-12-13 (later client decision):** only EGP + USD are offered — EUR / GBP / TRY hidden from new sales invoices and the item page (`FOREIGN_CURRENCIES = []`), stored FX invoices still render; new documents, currency filters and report links default to EGP, and a record with no / unknown currency is read as EGP (import-cost charges excepted: shipments are USD-only); EUR / GBP item-price dialog and dashboard mock rates removed; **D-04** numbered goods issue / receipt permits `/stock-permits` (ISS-/RCV-, multi-line, A4 print, void reverses, daily journal) — `stock-permits-store.test.ts` 3/3; **D-11** sub sales invoice — observed on the legacy machine 2026-12-13 (AnyDesk, nothing saved): F8 switches the same invoice screen to "فاتورة مبيعات فرعية" with the same number sequence, a different header (no company logo) and the "don't print receipt" option disabled. Built: `subInvoice` flag on the sales invoice (F8 / checkbox toggles it in the popup, legend flips between "Sub sales invoice" / "Sales invoice"), same numbering, stock and money effect as a normal invoice, survives edit / post / edit-posted; the receipt prints without the company header and always opens on save; list and record page show the type. Not confirmed by the client: whether the old program keeps sub invoices out of any report — until told, they count everywhere like normal invoices. Tests `sales-paid-at-sale.test.ts` 5/5 (D-01, D-02, D-03), `sales-sub-invoice.test.ts` 2/2 (D-11). D-05…D-10 stay as ruled |
| CLIENT-NAME-AR-01 | Arabic name primary | IMPLEMENTED (FE) | Client decision 2026-12-13 | In every create / edit form the Arabic name is required and the English name is optional (validations, stores, quick-add dialogs, required markers). A blank English name is saved as the Arabic name so English views never show an empty name. Tests updated; `receipts-payments-store.test.ts` checks the fallback |
| CLIENT-RCPT-POST-01 | Customer receipt posts on save + customer balance in form | IMPLEMENTED (FE) | Client request 2026-12-16 (WhatsApp video of legacy "سداد قسط عميل" + voice note): payment must hit the account at once and show what is left | Customer receipts created from `/receipts-payments` are created and posted in one storage transaction (a failed post rolls the draft back); supplier payments keep draft → post. The form shows the customer's balance in the form currency and the balance after this receipt (مدين / دائن / خالص) from `buildCustomerBalanceRows`. Browser EN/AR check 2026-12-16 (saved → Posted, balance updated, test voucher voided). Posted receipts are still not edited (void + re-issue, as TA3-EXP-03 / TA-11-05); a legacy-style "edit customer payments" screen is not built |
| CLIENT-RCPT-EDIT-01 | Edit a posted customer receipt (legacy "تعديل سداد العملاء") | IMPLEMENTED (FE) | Client request 2026-12-16 (WhatsApp) | Posted vouchers stay append-only: `amendPostedReceipt` voids the original and posts the correction in one storage transaction, linked both ways (`amendsId` / `amendedById`), activity `amend`. Invoice-linked receipts void first (frees the invoice); others post first so a spent cashbox never blocks the void. Edit button on posted customer receipts in `/receipts-payments`, form pre-filled, balance-after counts the original. Tests in `receipts-payments-store.test.ts`; checked in the browser on a copy of the client data (EN) and dev (AR). Not on the client PC yet |
| CLIENT-PERF-01 | Slowness on the client PC (offline install) | IMPLEMENTED (FE) | Client complaint 2026-12-16 | Profiled the production build on a copy of the migrated DB (3,214 items, 328 customers, 6.3 MB) with 6× CPU throttling. Root causes fixed: (1) per-item stock lookups scanned every balance (O(items × balances)) → per-item index rebuilt when the balances array changes (`inventory-stock-store.ts`, test added); (2) every money/date format built a new `Intl` formatter → cached formatters (`src/lib/intl-cache.ts`, used by all 33 callers); (3) customers list rendered every customer (22,900 DOM nodes) → paged like suppliers. Measured at 6×: customers page 3.2 s → 1.6 s, items 2.5 s → 1.7 s; in-app navigation 0.36–0.67 s. Tests 1205/1205. Activity log (no retention cap per AM-21) is now stored in chunks: only the newest 500–1000 events are rewritten per action, older ones go to write-once `client-activity:v1:archive:<n>` keys (per action 5.2 → 0.5 ms on the client log, 66 → 1.2 ms at 52k events; payload 2 MB → ≤ 225 KB). The items key (3.8 MB) is still rewritten whole, but only on item edits; client PC inspected 2026-12-17: AMD A10-9700E, 4 GB RAM (84% used at the sign-in screen, 6.7 GB committed) — the main cause is hardware; one free SODIMM slot (DDR4-2133) is the recommended fix. The server died once of low memory and stayed down: `run-server.bat` now stamps start/stop times in `logs/server.log`, and `install.bat` adds a 5-minute scheduled check (`ensure-server.vbs`) that restarts the server if its watchdog is gone |
| CR-LOCAL-DB-01 | Offline on-premise install + local database + legacy data migration | PARTIALLY_IMPLEMENTED | Owner request 2026-12-15 (client wants the system offline on his PC) | Done: SQLite persistence behind `getRawLocalStorage()` when `AZZAM_LOCAL_DB=1` (`/api/kv`, `LocalDbGate`); images/documents in SQLite (`/api/blob`); daily DB backup (30 kept); legacy QS export (61 tables, counts verified) + import via store functions (3,214 items, 820 stock lines, 328 customers, 87 suppliers, cashboxes, salespeople); Windows package (`scripts/offline/package-windows.sh`). Verified: tests 1188/1188, build, packaged server on imported DB. Installed on the client PC (`D:\AzzamMarine`) 2026-12-15 and checked there (dashboard totals, items 3,214, customers 328, bank accounts, cashboxes, legacy archive); latest update 2026-12-15 20:16 (`a411b75`): on the offline install stores no longer seed demo cashboxes, bank accounts, exchange rates or marine engines and drop untouched ones (`offline-seed.ts`, `offline-seed.test.ts`). Not verified: autostart after a real reboot. Party opening balances store feeds AR/AP + aging (`party-openings-store.ts`, tested). Gaps: no screen to edit party openings; transaction history is a read-only archive (CR-LEGACY-ARCHIVE-01); single-user, no server authz. See `docs/change-requests/CR-LOCAL-DB-01.md` |
| CR-LEGACY-ARCHIVE-01 | Read-only Quick Systems history archive | IMPLEMENTED (on-premise only) | Owner request 2026-12-15 ("Yes, import history") | Separate read-only `legacy-archive.db` (never feeds stock/balances), `/api/legacy-archive`, `/reports/financial/legacy-archive` (+ document and statement pages), EN/AR. Verified: archive reconciles exactly with the imported openings (AR 180,334.13; AP 83,506; cash 2,731,126.71); tests 1196/1196; packaged server checked in browser. Gaps: item movements, transfers, equity not archived. See `docs/change-requests/CR-LEGACY-ARCHIVE-01.md` |
