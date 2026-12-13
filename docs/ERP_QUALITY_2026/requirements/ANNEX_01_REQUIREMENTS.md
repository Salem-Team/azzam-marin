# Annex 01 — Business Requirements Map 

> **Source:** `docs/TECHNICAL_ANNEX.md` (Annex 01, Arabic original authoritative — read in full, lines 1–1093).
> **Status sources:** `docs/REQUIREMENTS_TRACEABILITY.md` (**RTM**) and `docs/TECHNICAL_ANNEX_COMPLIANCE_MATRIX.md` (**CM**). Both statuses are quoted verbatim; none were upgraded here. Where they disagree, the CM row is usually older (its own §1 note says many MISSING rows are stale) — the disagreement is itself a finding.
> **Draft only.** Not a contractual restatement. Annex terminology preserved. Generated 2026-12-12 (read-only pass; no code or annex edits).

## Summary

1. **Requirements mapped: 378 rows** (= every TA-* row in RTM/CM) across §1–§36 (§36 included because it fixes scope for §27–§34). Per section: §1 16 · §2 43 · §3 22 · §4 6 · §5 19 · §6 20 · §7 9 · §8 5 · §9 15 · §10 12 · §11 6 · §12 14 · §13 3 · §14 5 · §15 4 · §16 4 · §17 7 · §18 15 · §19 3 · §20 6 · §21 25 · §22 27 · §23 2 · §24 1 · §25 2 · §26 1 · §27 12 · §28 7 · §29 7 · §30 7 · §31 4 · §32 4 · §33 8 · §34 4 · §35 19 · §36 14. Functional sections (§2–§17, §27–§34) = 247 rows; scope/process/commercial/gate rows (§1, §18–§26, §35, §36) = 131.
2. **By RTM status (378):** VERIFIED (FE) 36 · VERIFIED 4 · IMPLEMENTED 87 · IMPLEMENTED (FE) 1 · IMPLEMENTED (FE UX) 1 · IMPLEMENTED_UNVERIFIED 40 · PARTIALLY_IMPLEMENTED 120 · PARTIAL 2 · NOT_IMPLEMENTED 77 · NOT_INSPECTED 9 · BLOCKED 1.
3. **By CM status (378):** PASS 19 · PASS (FE) 25 · VERIFIED (FE) 28 · IMPLEMENTED 8 · PARTIAL 163 · MISSING 113 · NOT_TESTED 6 · BLOCKED 13 · NOT_REQUIRED 3.
4. **No new `§x.n` IDs were needed** — every annex bullet maps to an existing RTM row (some rows bundle several bullets). Section numbers §1–§26 are **implied** (annex headings before §27 are unnumbered except 2.x/3.x/6.x/9.x/10.x — RTM AMB-01). Mapping used: §1 تعريف المشروع · §2 المستخدمون · §3 الأصناف · §4 المحركات · §5 المخازن · §6 المشتريات · §7 الموردين · §8 العملاء · §9 المبيعات · §10 الحسابات · §11 التقارير · §12 Dashboard · §13 الأجهزة · §14 النسخ الاحتياطي · §15 اللغات · §16 الأداء · §17 الأمان · §18 الاختبار · §19 التدريب · §20 مراحل التنفيذ · §21 Acceptance Criteria · §22 Deliverables · §23 حدود النطاق · §24 الاستضافة · §25 الضمان · §26 الملكية الفكرية.
5. **BACKEND_DEPENDENCY** rows: authentication/RBAC enforcement (§2, §17, §21-01/22), multi-user & 20 concurrent users (§16), 100k items / <2 s search (§3.2-07, §16), daily automatic backup & storage (§14), hardware drivers (§13), WhatsApp/email gateway (§9.1), server identity for "المستخدم" stamps (§28, §31, §34), IP address (§34), Database/Backend/APIs deliverables (§22, §26), API testing (§18).
6. **Biggest RTM↔CM disagreements:** §27–§31 pricing/FX (RTM mostly IMPLEMENTED/PARTIALLY_IMPLEMENTED vs CM MISSING), §6.2 shipment fields (RTM IMPLEMENTED_UNVERIFIED vs CM MISSING), §9.3 returns (RTM VERIFIED (FE) vs CM MISSING), §35-01..12 (RTM NOT_IMPLEMENTED vs CM PARTIAL/MISSING) while the underlying §27–§31 rows say IMPLEMENTED — internal inconsistency inside RTM.
7. **Known conflicts carried from RTM:** CF-01 no login (a `/api/auth/login` route exists but returns HTTP 501 "frontend-only"); CF-02 menu filtering ≠ authorization; CF-03 no Backend/DB/APIs; CR-PI-03 hides the §6.1 purchase order as a user-facing document (owner sign-off pending).
8. **Ambiguities** are tagged inline as `AMBIGUOUS:` with the exact annex phrase (≈25 items).
9. Highest business-risk rows (financial/inventory correctness) are listed at the bottom (§ "Risk shortlist").
10. Routes are under `src/app/(erp)`; there is **no** `/login` page.

Legend — **Status** cell format: `RTM: <word> · CM: <word>`. "FE" = browser localStorage only.

---

## §1 تعريف المشروع (Project definition) — 16

Scope list; each bullet is detailed in a later section. Rows kept short and cross-referenced.

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-01-01 | §1 "منصة مركزية واحدة" | One central platform for ops/admin/finance | Platform | all `(erp)` routes | navigate modules | 8 groups × 43 leaves nav | — | all modules | — | — | §2 | all §21 items pass | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-01-02 | §1 "إدارة المستخدمين والصلاحيات" | Users & permissions | Users/RBAC | `/settings/users` | see §2 | see §2 | — | §17 | — | — | admin | see §2 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-01-03 | §1 "إدارة الأصناف وقطع الغيار" | Items & spare parts | Items | `/items`, `/spare-parts` | see §3 | see §3 | — | §5, §6, §9 | — | — | — | see §3 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-01-04 | §1 "إدارة المحركات البحرية" | Marine engines | Engines | `/marine-engines` | see §4 | see §4 | — | §3 | — | — | — | see §4 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-01-05 | §1 "إدارة المخازن والمخزون" | Warehouses & stock | Inventory | `/warehouses` | see §5 | see §5 | — | — | — | — | — | see §5 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-01-06 | §1 "إدارة المشتريات والاستيراد" | Purchasing & import | Purchasing | `/purchase-invoices`, `/import-shipments` | see §6 | see §6 | — | — | — | — | — | see §6 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-01-07 | §1 "إدارة الموردين" | Suppliers | Suppliers | `/suppliers` | see §7 | — | — | — | — | — | — | see §7 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-01-08 | §1 "إدارة العملاء" | Customers | Customers | `/customers` | see §8 | — | — | — | — | — | — | see §8 | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-01-09 | §1 "إدارة المبيعات" | Sales | Sales | `/quotations`, `/sales-invoices`, `/sales-returns` | see §9 | — | — | — | — | — | — | see §9 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-01-10 | §1 "إدارة الصندوق والحسابات البنكية" | Cash & bank | Finance | `/cashboxes`, `/bank-accounts` | see §10 | — | — | — | — | — | — | see §10 | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-01-11 | §1 "إدارة أرصدة العملاء والموردين" | AR/AP balances | Finance | `/customer-balances`, `/supplier-balances` | see §10.3–10.4 | — | — | — | — | — | — | see §10 | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-01-12 | §1 "إدارة المصروفات والتكاليف المرتبطة بالاستيراد" | Import expenses/costs | Import Costs | `/import-costs` | see §6.3, §33 | — | — | — | — | — | — | see §33 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-01-13 | §1 "التقارير والإحصائيات" | Reports | Reports | `/reports/*` | see §11 | — | — | — | — | — | — | see §11 | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-01-14 | §1 "النسخ الاحتياطي واستعادة البيانات" | Backup/restore | Backup | `/settings/backup` | see §14 | — | — | — | — | — | — | see §14 · BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-01-15 | §1 "التكامل مع الأجهزة الخارجية المتفق عليها" | Device integration | Hardware | `/settings/hardware` | see §13 | — | — | — | — | — | — | see §13 · BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-01-16 | §1 "دعم اللغتين العربية والإنجليزية" | Bilingual | i18n | all | see §15 | — | — | — | — | — | — | see §15 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §2 المستخدمون والصلاحيات (Users & RBAC) — 43

Annex: "نظام متكامل ... باستخدام Role-Based Access Control (RBAC)". Enforcement of every "يتمكن من" duty is **BACKEND_DEPENDENCY** (server AuthZ; CR-AUTH-01).

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-RBAC-01 | §2 "Role-Based Access Control (RBAC)" | Access by role | Users/RBAC | `/settings/users` | assign role | role→screen map | users | every module, §12 KPIs | — | role-access preview | admin | role blocks unpermitted screen/action server-side · BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-01-01 | §2.1 "إضافة المستخدمين" | Admin adds users | Users | `/settings/users` | add user | unique email; name EN/AR; role | — | §34 audit actor | active | user list | admin | user created & can sign in · BACKEND_DEPENDENCY (sign-in) | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-01-02 | §2.1 "تعديل المستخدمين" | Admin edits users | Users | `/settings/users/[id]` | edit | before/after logged | user | §34 | — | — | admin | edits saved + audited | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-01-03 | §2.1 "تعطيل أو حذف المستخدمين وفق الصلاحيات" | Disable/delete users | Users | `/settings/users/[id]` | disable/enable | last active admin protected | user | login blocked | active ↔ disabled | — | admin | disabled user cannot act. `AMBIGUOUS: "تعطيل أو حذف"` — delete not offered (DEC-SET-USER-DISABLE) | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-01-04 | §2.1 "إنشاء وإدارة الأدوار" | Create/manage roles | Roles | `/settings/users` | create/edit role | — | — | permissions | — | — | admin | new role definable | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-01-05 | §2.1 "تحديد الصلاحيات" | Define permissions | Roles | `/settings/users`, `/settings/cost-visibility` | assign permissions | per-role cost visibility | roles | all screens | — | — | admin | permission change takes effect · BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-01-06 | §2.1 "إدارة إعدادات النظام" | System settings | Settings | `/settings/company`, `/settings/document-numbering`, `/settings/*` | edit settings | numbering prefix unique 1–6 chars | — | doc numbers, §34 | — | — | admin | settings persist + audited | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-01-07 | §2.1 "الوصول إلى التقارير والإحصائيات" | Admin reaches reports | Reports | `/reports/*` | view reports | — | §11 | — | — | reports | admin | admin opens all reports | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-01-08 | §2.1 "متابعة العمليات الرئيسية للنظام" | Monitor main ops | Audit | `/audit-log`, `/dashboard` | review activity | — | §34 | — | review state | activity list | admin | admin sees who did what | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-02-01 | §2.2 "إضافة الأصناف" | WH manager adds items | Items | `/items` | create item | see §3.1 | — | §5 | — | — | wh manager | item created | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-02-02 | §2.2 "تعديل بيانات الأصناف وفق الصلاحيات" | Edit items per permission | Items | `/items/[itemCode]` | edit item | — | item | §31, §34 | — | — | per permission · `AMBIGUOUS: "وفق الصلاحيات"` (which fields) | edit restricted by role | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-02-03 | §2.2 "استلام البضائع" | Receive goods | Goods Receipts | `/goods-receipts`, `/goods-receipts/[id]` | receive (full/partial/damaged), reverse | qty ≤ outstanding | PO/PI | stock +, PO status | draft → posted → reversed | GR doc | wh manager | stock increases by received qty | RTM: VERIFIED (FE) · CM: PASS (FE) |
| TA-02-02-04 | §2.2 "إضافة المخزون" | Add stock | Stock | `/stock-adjustments` | receive | qty > 0 | — | ledger + | posted | movement | wh manager | on-hand up | RTM: IMPLEMENTED · CM: MISSING |
| TA-02-02-05 | §2.2 "صرف المخزون" | Issue stock | Stock | `/stock-adjustments` | issue | qty ≤ available | — | ledger − | posted | movement | wh manager | on-hand down; no negative | RTM: IMPLEMENTED · CM: MISSING |
| TA-02-02-06 | §2.2 "تحويل البضائع بين المخازن" | Transfer | Transfers | `/stock-transfers` | transfer | from ≠ to; qty ≤ available | — | 2 ledger legs | posted | transfer doc | wh manager | totals unchanged | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-02-02-07 | §2.2 "إجراء الجرد" | Stocktaking | Stocktaking | `/stocktaking` | count/approve/post | variance = counted − system | ledger | adjustments | see TA-05-08 | count sheet | wh manager | variance posts | RTM: IMPLEMENTED · CM: IMPLEMENTED |
| TA-02-02-08 | §2.2 "متابعة أرصدة المخزون" | Monitor balances | Inventory | `/warehouses/[id]` | view | on-hand by WH | ledger | — | — | balances | wh manager | per-WH balance correct | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-02-09 | §2.2 "متابعة الأصناف الناقصة والراكدة" | Low & slow items | Inventory | `/low-stock`, `/reports/inventory` | view | on-hand < min; inactivity | §3.1 min | — | — | lists | wh manager | lists correct | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-02-10 | §2.2 "متابعة حركة المخزون" | Monitor movements | Movements | `/stock-movements` | filter/export | — | ledger | — | — | movement list | wh manager | all movements visible | RTM: IMPLEMENTED · CM: MISSING |
| TA-02-03-01 | §2.3 "إدارة العملاء" | Sales manages customers | Customers | `/customers` | CRUD | see §8 | — | §9 | — | — | sales | — | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-02-03-02 | §2.3 "إنشاء عروض الأسعار" | Create quotations | Sales | `/quotations` | create | see §9.1 | — | — | — | — | sales | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-02-03-03 | §2.3 "إصدار فواتير البيع" | Issue invoices | Sales | `/sales-invoices` | post | see §9.2 | — | — | — | — | sales | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-02-03-04 | §2.3 "تسجيل مرتجعات المبيعات" | Record returns | Sales | `/sales-returns` | post | see §9.3 | — | — | — | — | sales | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-02-03-05 | §2.3 "متابعة عمليات البيع" | Follow sales | Sales | sales hubs | view | — | — | — | — | lists | sales | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-02-03-06 | §2.3 "متابعة أرصدة العملاء" | Follow AR | AR | `/customer-balances` | view | — | §10.3 | — | — | — | sales | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-02-03-07 | §2.3 "البحث عن الأصناف والأسعار" | Search items & prices | Items/Pricing | topbar search, `/items` | search | see §3.2 | §3, §27 | §9 | — | — | sales | price + stock found | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-04-01 | §2.4 "تسجيل المقبوضات" | Record receipts | Finance | `/receipts-payments` | create/post/void | amount > 0; link SI | SI | cash/bank +, AR − | draft → posted → void | voucher | accounts | balances update | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-02 | §2.4 "تسجيل المدفوعات" | Record payments | Finance | `/receipts-payments` | create/post/void | overpayment blocked; funds check | PI | cash/bank −, AP − | draft → posted → void | voucher | accounts | AP updates | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-03 | §2.4 "إدارة الصندوق" | Manage cashbox | Cashboxes | `/cashboxes` | create, view | see §10.1 | — | — | — | — | accounts | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-04 | §2.4 "إدارة الحسابات البنكية" | Manage banks | Banks | `/bank-accounts` | CRUD, transfer | see §10.2 | — | — | — | — | accounts | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-05 | §2.4 "متابعة أرصدة العملاء" | AR balances | AR | `/customer-balances` | view | posted SI − returns − receipts | §9 | — | — | — | accounts | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-06 | §2.4 "متابعة أرصدة الموردين" | AP balances | AP | `/supplier-balances` | view | posted PI − payments | §6 | — | — | — | accounts | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-07 | §2.4 "إصدار كشوف الحساب" | Statements | Statements | `/reports/financial/customer-statements`, `/supplier-statements` | issue/export | opening + running balance | AR/AP | — | — | statement PDF/Excel | accounts | statement reconciles to balance | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-08 | §2.4 "متابعة أعمار الديون" | Debt aging | Aging | `/reports/financial/ar-aging`, `/ap-aging` | view as-of | buckets by due date | AR/AP | — | — | aging | accounts | buckets sum = balance | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-04-09 | §2.4 "استخراج التقارير المالية" | Financial reports | Reports | `/reports/financial` | export | — | §10 | — | — | PDF/Print/Excel | accounts | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-05-01 | §2.5 "إنشاء أوامر الشراء" | Create POs | Purchasing | `/purchase-invoices` (`/purchase-orders` redirects) | create | see §6.1 | supplier | GR | see §6.1 | — | purchasing | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-02-05-02 | §2.5 "إدارة الموردين" | Manage suppliers | Suppliers | `/suppliers` | CRUD | see §7 | — | — | — | — | purchasing | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-02-05-03 | §2.5 "تسجيل عمليات الاستيراد" | Record imports | Import | `/import-shipments` | create shipment | — | PO | costs | — | — | purchasing | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-05-04 | §2.5 "متابعة الشحنات" | Track shipments | Import | `/import-shipments/[id]` | update | see §6.2 | — | — | — | — | purchasing | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-05-05 | §2.5 "تسجيل بيانات الحاويات" | Container data | Import | `/containers`, `/containers/[id]` | record | container no. | shipment | — | — | — | purchasing | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-02-05-06 | §2.5 "تسجيل تكاليف الشحن والتأمين والجمارك والمصروفات" | Record import charges | Import Costs | `/import-costs/[id]` | add charge | kind; USD/EGP + rate | shipment | allocation | — | — | purchasing | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-02-05-07 | §2.5 "توزيع تكاليف الاستيراد على الأصناف" | Allocate charges | Import Costs | `/import-costs/[id]` | allocate/approve | see §33 | charges | item landed cost | see §33 | — | purchasing | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-02-05-08 | §2.5 "متابعة حالة الشحنات" | Shipment status | Import | `/import-shipments` | status update | — | — | — | see §6.2 | — | purchasing | — | RTM: NOT_IMPLEMENTED · CM: MISSING |

> Note: TA-02-05-03/04/05/08 are NOT_IMPLEMENTED in RTM §4.2 while the same fields in §4.6 (TA-06-02-*) are IMPLEMENTED_UNVERIFIED and routes exist — RTM is internally stale here. Not upgraded.

## §3 إدارة الأصناف وقطع الغيار (Items & spare parts) — 22

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-03-00 | §3 "وحدة متكاملة لإدارة الأصناف وقطع الغيار" | Integrated items module | Items | `/items`, `/items/[itemCode]`, `/spare-parts`, `/spare-parts/[id]` | CRUD | — | — | §5, §6, §9, §27 | — | — | wh manager | full item lifecycle | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-01 | §3.1 "كود الصنف" | Unique item code | Items | item form | enter | required, unique | — | all docs | — | — | — | duplicate rejected | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-02 | §3.1 "اسم الصنف باللغة العربية" | AR name | Items | item form | enter | required | — | docs/print | — | — | — | shown in AR UI | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-03 | §3.1 "اسم الصنف باللغة الإنجليزية" | EN name | Items | item form | enter | required | — | docs/print | — | — | — | shown in EN UI | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-04 | §3.1 "الشركة المصنعة" | Manufacturer | Items | item form | select | — | — | §30 brand update | — | — | — | filterable | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-05 | §3.1 "بلد المنشأ" | Origin | Items | item form | select | — | — | — | — | — | — | stored | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-06 | §3.1 "OEM Number" | OEM no. | Items | item form | enter | — | — | §3.2, §32 | — | — | — | searchable | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-07 | §3.1 "Part Number" | Part no. | Items | item form | enter | — | — | §3.2, §32 | — | — | — | searchable | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-08 | §3.1 "نوع المحرك المرتبط" | Linked engine type | Items/Engines | item form | link | — | §4 | §4 compat | — | — | — | link visible both sides | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-09 | §3.1 "صورة الصنف" | Item image | Items | item form | upload | — | — | lists/print | — | — | — | image stored & shown · BACKEND_DEPENDENCY (media storage) | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-10 | §3.1 "وحدة القياس" | UoM | Items | item form | select | required | — | qty on docs | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-11 | §3.1 "الحد الأدنى للمخزون" | Minimum stock | Items | item form | enter | ≥ 0 | — | §5 low-stock, §12 | — | low-stock list | — | below-min flagged | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-12 | §3.1 "سعر التكلفة" | Cost price | Items | item pricing tab | enter / derived | `AMBIGUOUS: "سعر التكلفة"` — purchase vs landed (§6.3) vs average not stated | §6, §33 | §11 profit, stock value | — | — | cost visibility per role | cost used in COGS/valuation | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-13 | §3.1 "سعر البيع" | Selling price | Items | item pricing tab | enter | see §27 | §27–§30 | §9 | — | — | — | default price on SI/QT | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-01-14 | §3.1 "حالة الصنف" | Item status | Items | item record | change status | confirm | — | sellable/purchasable gate | active ↔ inactive (statuses not enumerated) | — | — | inactive item blocked on new docs | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-02-01 | §3.2 "اسم الصنف" | Search by name | Items | topbar, `/items` | search | AR+EN | — | §9 | — | results | — | match found | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-03-02-02 | §3.2 "كود الصنف" | Search by code | Items | `/items` | search | — | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-02-03 | §3.2 "Part Number" | Search by PN | Items | `/items`, `/spare-parts` | search | incl. cross refs §32 | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-02-04 | §3.2 "OEM Number" | Search by OEM | Items | same | search | — | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-02-05 | §3.2 "Serial Number" | Search by serial | Items | `/items` | search | `AMBIGUOUS: "Serial Number"` — §3.1 has no item serial field; only engines (§4) carry serials | §4 | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-02-06 | §3.2 "Barcode" | Search by barcode | Items | `/items`, scanner | scan/search | barcode field not listed in §3.1 | §13 | §9 | — | — | — | scan finds item | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-03-02-07 | §3.2 "آلية بحث مناسبة للتعامل مع حجم البيانات المستهدف" | Scalable search | Items | — | — | ties to §16 (100k, <2s) | §16 | — | — | — | — | BACKEND_DEPENDENCY (indexed search) | RTM: NOT_IMPLEMENTED · CM: MISSING |

## §4 إدارة المحركات البحرية (Marine engines) — 6

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-04-01 | §4 "وحدة مستقلة لإدارة المحركات البحرية" | Independent engines module | Engines | `/marine-engines`, `/marine-engines/[id]` | CRUD | — | — | §3 links | — | — | — | standalone module | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-04-02 | §4 "الشركة المصنعة. الموديل. سنة الصنع. القدرة بالحصان" | Engine master data | Engines | engine form | enter | manufacturer, model, year, HP, Serial Number (unique), origin. `AMBIGUOUS: "البيانات الأساسية للمحرك"` | — | §3.2 serial search | — | — | — | required fields validated | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-04-03 | §4 "قطع الغيار المتوافقة مع المحرك" | Compatible parts | Engines/Items | engine record tabs | link part | link ≠ alternative | §3 | §9 search | — | parts list | — | engine shows compatible parts | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-04-04 | §4 "القطع البديلة" | Alternatives via engine | Engines | engine record | view | via §32 links | §32 | — | — | — | — | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-04-05 | §4 "القطع المرتبطة بموديل معين" | Parts by model | Engines | engine record "Model parts" | view | same manufacturer+model | — | — | — | — | — | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-04-06 | §4 "سجل المبيعات المرتبطة بالمحرك عند توفر البيانات" | Engine sales history | Engines/Sales | engine record sales tab | view | posted SI − returns of compatible parts. `AMBIGUOUS: "عند توفر البيانات"` | §9 | — | — | sales list | profitability visibility | — | RTM: IMPLEMENTED · CM: PASS |

## §5 إدارة المخازن والمخزون (Warehouses & inventory) — 19

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-05-01 | §5 "إدارة عدة مخازن بصورة مستقلة" | Multi-warehouse | Warehouses | `/warehouses`, `/warehouses/[id]` | CRUD | delete blocked if stock | — | all stock ops | active/inactive | WH register | wh manager | independent balances | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-05-02 | §5 "المخزن الرئيسي ... مخزن المحركات الكاملة" | Warehouse types (examples) | Warehouses | WH form | select kind | main/new/used/engines (examples only) | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-05-03 | §5 "إضافة المخزون" | Add stock | Inventory | `/stock-adjustments` | receive | qty > 0; WH | — | ledger, value | posted | movement | wh manager | on-hand + qty | RTM: IMPLEMENTED · CM: PASS |
| TA-05-04 | §5 "استلام البضائع" | Goods receipt | Inventory | `/goods-receipts` | receive / reverse | qty ≤ outstanding; reversal needs stock on hand | PO/PI | ledger, PO status, §6.3 | draft → posted → reversed | GR | wh manager | partial + full receive | RTM: VERIFIED (FE) · CM: PASS (FE) |
| TA-05-05 | §5 "صرف المخزون" | Stock issue | Inventory | `/stock-adjustments`, SI post | issue | qty ≤ available; idempotent | SI | ledger − | posted | movement | wh manager | no negative stock | RTM: IMPLEMENTED · CM: PASS |
| TA-05-06 | §5 "تحويل المخزون بين المخازن" | Transfer | Transfers | `/stock-transfers`, `/stock-transfers/[id]` | transfer multi-line | from ≠ to; atomic both legs | — | 2 ledger legs | posted | transfer doc | wh manager | company total unchanged | RTM: IMPLEMENTED · CM: PASS |
| TA-05-07 | §5 "تسوية المخزون" | Adjustment | Adjustments | `/stock-adjustments` | adjust ± | reason; balance-after | stocktaking | ledger, value | posted | movement | wh manager · `AMBIGUOUS:` approval for adjustments not stated | adjustment logged §34 | RTM: IMPLEMENTED · CM: PASS |
| TA-05-08 | §5 "الجرد الدوري" | Periodic count | Stocktaking | `/stocktaking`, `/stocktaking/[id]` | snapshot, count, approve, post | variance = counted − snapshot | ledger | adjustments | draft → counting → approved → posted | count sheet, variance | wh manager | posted variance hits ledger | RTM: IMPLEMENTED · CM: VERIFIED (FE) |
| TA-05-09 | §5 "الجرد المفاجئ" | Surprise count | Stocktaking | `/stocktaking` | same, kind=surprise | same | same | same | same | same | same | same | RTM: IMPLEMENTED · CM: IMPLEMENTED |
| TA-05-10 | §5 "متابعة حركة الصنف" | Item movement history | Movements | `/stock-movements`, `/stock-movements/[id]` | filter by item/WH | balance before/after | ledger | — | — | movement list | — | full trail per item | RTM: IMPLEMENTED · CM: PASS |
| TA-05-11 | §5 "معرفة الرصيد الحالي لكل مخزن" | Balance per WH | Inventory | `/warehouses/[id]`, item record | view | on-hand = Σ ledger by WH | ledger | §9 availability | — | — | — | matches ledger | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-05-12 | §5 تقارير "كمية كل صنف" | Qty per item report | Reports | `/reports/inventory` | view/export | ledger | — | — | — | report | — | — | RTM: IMPLEMENTED · CM: IMPLEMENTED |
| TA-05-13 | §5 تقارير "قيمة المخزون الحالية" | Inventory value | Reports | `/reports/inventory` | view | qty × cost. `AMBIGUOUS:` valuation method not stated (catalog cost estimate today, no WAC) | §3.1 cost, §33 | §12, §11 | — | report | cost visibility | value reconciles | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-05-14 | §5 تقارير "الأصناف الناقصة" | Low stock | Inventory | `/low-stock` | view/export | on-hand < min, per WH | §3.1 min | §12 | — | report | — | — | RTM: IMPLEMENTED · CM: IMPLEMENTED |
| TA-05-15 | §5 تقارير "الأصناف الراكدة" | Slow-moving | Reports | `/reports/inventory` | view | configurable inactivity days. `AMBIGUOUS:` threshold not defined | ledger | — | — | report | — | — | RTM: IMPLEMENTED · CM: IMPLEMENTED |
| TA-05-16 | §5 تقارير "الأصناف الأكثر مبيعًا" | Best sellers | Reports | `/reports/inventory` | view | net sold = SI − returns | §9 | §12 | — | report | — | — | RTM: IMPLEMENTED · CM: PASS |
| TA-05-17 | §5 تقارير "الأصناف سريعة الحركة" | Fast-moving | Reports | `/reports/inventory` | view | `AMBIGUOUS:` "سريعة الحركة" vs "الأكثر مبيعًا" not distinguished | ledger | — | — | report | — | — | RTM: IMPLEMENTED · CM: IMPLEMENTED |
| TA-05-18 | §5 تقارير "حركة المخزون" | Movement report | Reports | `/reports/inventory` | view | — | ledger | — | — | report | — | — | RTM: IMPLEMENTED · CM: IMPLEMENTED |
| TA-05-19 | §5 تقارير "التحويلات بين المخازن" | Transfer report | Reports | `/reports/inventory`, `/stock-transfers` | view | paired legs complete/incomplete | transfers | — | — | report | — | — | RTM: IMPLEMENTED · CM: IMPLEMENTED |

## §6 إدارة المشتريات والاستيراد (Purchasing & import) — 20

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-06-00 | §6 "دورة متكاملة لإدارة عمليات الشراء والاستيراد" | Full purchase/import cycle | Purchasing | `/purchase-invoices`, `/goods-receipts`, `/import-shipments`, `/import-costs` | PO→GR→PI→pay | — | §7 | §5, §10.4 | — | — | purchasing | cycle end-to-end | RTM: VERIFIED (FE) · CM: PASS (FE) |
| TA-06-01-UX | §6.1 + CR-PI-03 | PO hidden behind purchase invoice | Purchasing | `/purchase-orders` → `/purchase-invoices` | — | PO kept internally as commitment | — | — | — | — | owner sign-off pending | **CONFLICT** with §6.1 "أمر الشراء" as user-facing doc | RTM: IMPLEMENTED (FE UX) · CM: PASS (FE) |
| TA-06-01-01 | §6.1 "رقم أمر الشراء" | PO number | Purchasing | PI/PO form | auto-number | unique; settings prefix | `/settings/document-numbering` | — | — | — | — | unique sequential | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-02 | §6.1 "المورد" | Supplier | Purchasing | PO form | select | active supplier required | §7 | AP | — | — | — | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-03 | §6.1 "تاريخ الشراء" | Purchase date | Purchasing | PO form | enter | required | — | aging | — | — | — | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-04 | §6.1 "العملة" | Currency | Purchasing | PO form | select | USD/EGP + FX snapshot frozen | §28 | AP per currency | — | — | — | snapshot unchanged on FX change | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-05 | §6.1 "الأصناف" | Line items | Purchasing | PO form | add lines | active items | §3 | GR | — | — | — | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-06 | §6.1 "الكميات" | Quantities | Purchasing | PO form | enter | qty > 0; ordered/received/outstanding | — | GR limit | — | — | — | outstanding = ordered − received | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-07 | §6.1 "أسعار الشراء" | Purchase prices | Purchasing | PO form | enter | unit price ≥ 0; GR unitCost snapshot | — | §6.3 goods value | — | — | — | — | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-08 | §6.1 "إجمالي أمر الشراء" | PO total | Purchasing | PO form | auto | Σ qty × price | lines | §12 purchases | — | — | — | total correct | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-01-09 | §6.1 "حالة أمر الشراء" | PO status | Purchasing | PO/PI record | progress | `AMBIGUOUS:` statuses not enumerated | GR | — | draft → approved → partially received → received/closed (FE) | — | approval (Annex 02 TA2-APW) | status follows receipts | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-06-02-01 | §6.2 "رقم الحاوية" | Container no. | Import | `/import-shipments/[id]`, `/containers` | enter | — | PO | — | — | — | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-06-02-02 | §6.2 "شركة الشحن" | Shipping company | Import | shipment form | enter | — | — | — | — | — | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-06-02-03 | §6.2 "ميناء التحميل" | Loading port | Import | shipment form | enter | — | — | — | — | — | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-06-02-04 | §6.2 "ميناء الوصول" | Arrival port | Import | shipment form | enter | — | — | — | — | — | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-06-02-05 | §6.2 "تاريخ الشحن" | Ship date | Import | shipment form | enter | — | — | — | — | — | — | — | RTM: IMPLEMENTED · CM: PASS |
| TA-06-02-06 | §6.2 "تاريخ الوصول المتوقع" | ETA | Import | shipment form | enter | ETA ≥ ship date (implied) | — | GR planning | — | — | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-06-02-07 | §6.2 "حالة الشحنة" | Shipment status | Import | `/import-shipments/[id]` | update | `AMBIGUOUS:` statuses not enumerated | — | GR, §33 | FE enum | shipment list | purchasing | — | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-06-03-01 | §6.3 "قيمة البضاعة. الشحن. التأمين. الجمارك. المصروفات الإدارية" | Record import cost types | Import Costs | `/import-costs`, `/import-costs/[id]` | add charges | goods value from lines; freight/insurance/customs/admin/other (+FE extras) | shipment | allocation | — | cost sheet | purchasing | all annex kinds recordable | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-06-03-02 | §6.3 "بهدف الوصول إلى التكلفة النهائية للصنف" | Final unit (landed) cost | Import Costs | `/import-costs/[id]` | allocate → approve | `AMBIGUOUS: "وفق آلية التوزيع المعتمدة داخل النظام"`; see §33 | charges | item cost §3.1, profit §11, stock value | draft → review → approved | allocation log | authorised user | landed = purchase + allocated share | RTM: IMPLEMENTED · CM: PARTIAL |

## §7 إدارة الموردين (Suppliers) — 9

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-07-01 | §7 "ملفًا متكاملًا لكل مورد" | Supplier profile | Suppliers | `/suppliers`, `/suppliers/[id]` | view tabs | — | PI, payments | — | — | profile | purchasing | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-02 | §7 "الاسم. الدولة. رقم الهاتف. البريد الإلكتروني. WhatsApp. الحساب البنكي" | Supplier master data | Suppliers | supplier wizard/form | CRUD | name, country, phone, email, WhatsApp, bank account, basics; validation | — | PO, payments | active/inactive | — | purchasing; bank data sensitive | fields saved + validated | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-03 | §7 سجل "أوامر الشراء" | PO history | Suppliers | supplier record | view | — | §6.1 | — | — | list | — | (Orders tab removed by CR-PI-03) | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-04 | §7 سجل "المشتريات" | Purchases history | Suppliers | supplier record | view | posted PI only count to AP | PI | — | — | list | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-05 | §7 سجل "المدفوعات" | Payments history | Suppliers | supplier record | view | posted payments | §10 | — | — | list | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-06 | §7 سجل "الرصيد الحالي" | Current balance | Suppliers | supplier record | view | posted PI − payments, per currency | PI, payments | §12 | — | — | — | balance = statement closing | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-07 | §7 سجل "كشف الحساب" | Statement | Suppliers | supplier record, `/reports/financial/supplier-statements/[id]` | export | opening/running/closing | — | — | — | PDF/Excel | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-08 | §7 سجل "سجل التعاملات" | Transaction log | Suppliers | supplier activity tab | view | — | §34 | — | — | log | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-07-09 | §7 (implied) supplier data persistence | Durable storage | Suppliers | — | — | browser storage only | — | — | — | — | — | BACKEND_DEPENDENCY (multi-user DB) | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §8 إدارة العملاء (Customers) — 5

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-08-01 | §8 "ملفًا متكاملًا لكل عميل" | Customer profile | Customers | `/customers`, `/customers/[id]` | view tabs | — | §9, §10 | — | — | profile | sales | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-08-02 | §8 "الاسم. رقم الهاتف. العنوان. الرقم الضريبي – اختياري" | Customer master | Customers | customer dialogs | CRUD, CSV import | name, phone, address required; tax id optional; delete blocked if docs | — | §9 | active/inactive | — | sales | — . Note: §9.1 sends via WhatsApp/email but §8 lists neither field | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-08-03 | §8 سجل "المشتريات. الفواتير. المدفوعات. المرتجعات" | Customer history | Customers | customer record tabs | view | posted docs only | §9, §10 | — | — | lists | — | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-08-04 | §8 سجل "الرصيد المستحق. آخر تعامل" | Due balance & last txn | Customers | customer record | view | outstanding per currency (never summed) | AR | §12 | — | — | — | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-08-05 | §8 سجل "كشف الحساب. سجل العمليات" | Statement & ops log | Customers | statement + activity tabs | export | opening + running balance | AR, §34 | — | — | PDF/Print/Excel | — | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |

## §9 إدارة المبيعات (Sales) — 15

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-09-00 | §9 "دورة مبيعات متكاملة" | Full sales cycle | Sales | `/quotations` → `/sales-invoices` → `/sales-returns` | QT→SI→stock→receipt→return | — | §3, §8 | §5, §10 | — | — | sales | cycle end-to-end | RTM: VERIFIED (FE) · CM: PASS (FE) |
| TA-09-01-01 | §9.1 "إنشاء عرض سعر" | Create quotation | Quotations | `/quotations`, `/quotations/[id]` | create/edit | customer, date | §8 | SI conversion | draft → sent → accepted/rejected → converted | QT | sales | QT saved | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-09-01-02 | §9.1 "إضافة الأصناف والكميات والأسعار" + "احتساب الإجماليات" | Lines & totals | Quotations | QT dialog | add lines | total = Σ qty × price (− discount) | §3, §27 | SI | — | — | sales | totals correct | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-09-01-03 | §9.1 "إنشاء PDF" | Quotation PDF | Quotations | QT record | download PDF | bilingual | QT | — | — | PDF | sales | PDF matches QT | RTM: IMPLEMENTED · CM: PASS |
| TA-09-01-04 | §9.1 "إرسال العرض عبر WhatsApp" | Send via WhatsApp | Quotations | QT send dialog | send | wa.me deep link only | PDF | — | sent | — | sales | `AMBIGUOUS:` mechanism (AMB-02) · BACKEND_DEPENDENCY (gateway/delivery) | RTM: PARTIAL · CM: BLOCKED |
| TA-09-01-05 | §9.1 "إرسال العرض عبر البريد الإلكتروني" | Send via email | Quotations | QT send dialog | send | mailto only; manual attach | PDF | — | sent | — | sales | `AMBIGUOUS:` mechanism (AMB-02) · BACKEND_DEPENDENCY | RTM: PARTIAL · CM: BLOCKED |
| TA-09-02-01 | §9.2 "البيع النقدي" | Cash sale | Invoices | `/sales-invoices` | post cash | auto cashbox receipt | §8 | stock −, cashbox + | draft → posted → cancelled | SI, receipt | sales | stock & cash both move | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-09-02-02 | §9.2 "البيع الآجل" | Credit sale | Invoices | `/sales-invoices` | post credit | AR increases | §8 | stock −, AR + | same | SI | sales | AR + invoice total | RTM: VERIFIED (FE) · CM: PARTIAL |
| TA-09-02-03 | §9.2 "التحويل البنكي" | Bank-transfer sale | Invoices | `/sales-invoices` | post bank | active bank account required | §10.2 | stock −, bank + | same | SI, receipt | sales | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-09-02-04 | §9.2 "بيانات العميل والأصناف والكميات والأسعار والإجماليات وفق إعدادات النظام" | Invoice content | Invoices | `/sales-invoices/[id]` | create/edit/post/print | qty ≤ available; discount approval rule. `AMBIGUOUS: "وفق إعدادات النظام"` (no tax setting defined) | §3, §5, §8 | §11, §12, §34 | draft → posted → cancelled | invoice print (§13) | sales; discount approval | posting moves stock + AR/cash | RTM: VERIFIED (FE) · CM: PARTIAL |
| TA-09-03-01 | §9.3 "تسجيل المرتجع" | Record return | Returns | `/sales-returns`, `/sales-returns/[id]` | create/post | against posted SI; qty ≤ sold − returned | SI | stock, AR | draft → posted | SR | sales | — | RTM: VERIFIED (FE) · CM: PARTIAL |
| TA-09-03-02 | §9.3 "إعادة الأصناف للمخزون وفق الحالة المعتمدة" | Restock by condition | Returns/Inventory | SR form | set condition | sellable → stock; damaged → no stock. `AMBIGUOUS: "الحالة المعتمدة"` | SR | ledger | — | — | sales | only sellable restocked | RTM: VERIFIED (FE) · CM: MISSING |
| TA-09-03-03 | §9.3 "تحديث كمية المخزون" | Update stock qty | Returns/Inventory | — | auto on post | ledger receive | SR | §5 | — | movement | — | on-hand + sellable qty | RTM: VERIFIED (FE) · CM: MISSING |
| TA-09-03-04 | §9.3 "تحديث حساب العميل" | Update customer account | Returns/AR | — | auto on post | credit reduces outstanding; surplus shown | SR | AR, statement | — | — | — | outstanding drops by credit | RTM: VERIFIED (FE) · CM: MISSING |
| TA-09-03-05 | §9.3 "تسجيل الأثر المالي للمرتجع" | Financial impact | Returns/Finance | SR record | auto | credit amount snapshot (no GL credit note) | SR | §11 profit, AR | — | — | — | net sales reduced | RTM: IMPLEMENTED · CM: MISSING |

## §10 الحسابات والإدارة المالية (Accounting & finance) — 12

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-10-01-01 | §10.1 "الحركة النقدية اليومية" | Daily cash movement | Cashboxes | `/cashboxes/[id]`, `/finance` | view by day | from posted vouchers/transfers | §2.4 vouchers | §11, §12 | — | daily list | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-01-02 | §10.1 "المقبوضات. المدفوعات" | Cash receipts/payments | Cashboxes | `/receipts-payments` | post | linked vouchers | SI/PI | balance | draft → posted → void | vouchers | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-01-03 | §10.1 "الرصيد الحالي. كشف حركة الصندوق" | Cash balance & statement | Cashboxes | `/cashboxes/[id]`, `/reports/financial/cash-movement` | view/export | opening + in − out = closing; no negative | — | — | — | statement | accounts | closing reconciles | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-02-01 | §10.2 "إدارة الحسابات البنكية" | Bank accounts | Banks | `/bank-accounts`, `/bank-accounts/[id]` | CRUD | opening balance; currency | — | — | active/inactive | — | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-02-02 | §10.2 "تسجيل الحركات. متابعة الأرصدة" | Bank movements & balances | Banks | bank record | post vouchers | — | vouchers | §12 | — | — | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-02-03 | §10.2 "التحويلات البنكية. كشوف الحساب" | Bank transfers & statements | Banks | bank record, `/reports/financial/bank-movement` | transfer | same-currency only; dual movements. `AMBIGUOUS: "التحويلات البنكية"` (inter-account vs transfer receipts) | — | — | posted | statement | accounts | both legs balance | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-03-01 | §10.3 "أرصدة العملاء. المدفوعات. المبالغ المستحقة" | AR balances/dues | AR | `/customer-balances` | view | outstanding = max(0, SI − SR − receipts) per currency | §9, vouchers | §12 | — | — | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-03-02 | §10.3 "أعمار الديون" | AR aging | AR | `/reports/financial/ar-aging` | as-of | buckets; FIFO unallocated | AR | — | — | aging | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-03-03 | §10.3 "كشوف الحساب" | Customer statements | AR | `/reports/financial/customer-statements/[id]` | export | — | AR | — | — | statement | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-04-01 | §10.4 "أرصدة الموردين. المدفوعات. المبالغ المستحقة" | AP balances/dues | AP | `/supplier-balances` | view | posted PI − payments − FIFO; PO ≠ AP | §6, vouchers | §12 | — | — | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-04-02 | §10.4 "أعمار الديون" | AP aging | AP | `/reports/financial/ap-aging` | as-of | due buckets | AP | — | — | aging | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-10-04-03 | §10.4 "كشوف الحساب" | Supplier statements | AP | `/reports/financial/supplier-statements/[id]` | export | — | AP | — | — | statement | accounts | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |

## §11 التقارير والإحصائيات (Reports) — 6

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-11-01 | §11 تقارير المبيعات "يومي. أسبوعي. شهري. سنوي" | Sales by period | Reports | `/reports/sales`, `/reports/sales/periods/[key]` | toggle period, export | net = gross − discounts − returns | §9 | — | — | report | role | totals = posted SI − SR | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-11-02 | §11 تقارير المبيعات "حسب العميل. حسب الصنف" | Sales by customer/item | Reports | `/reports/sales/customers/[id]`, `/items/[id]` | drill | — | §9 | — | — | report | role | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-11-03 | §11 تقارير الأرباح "إجمالي المبيعات ... صافي الربح وفق البيانات المسجلة" | Profit report | Reports | `/reports/profit` (+ drill pages) | view | GP = sales − COGS; COGS null when cost missing. `AMBIGUOUS: "صافي الربح وفق البيانات المسجلة بالنظام"` (which expenses) | §3.1 cost, §33, §9 | §12 | — | report | profitability visibility | GP correct when cost present | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-11-04 | §11 تقارير المخزون "قيمة المخزون ... أرصدة المخازن" | Inventory reports | Reports | `/reports/inventory` (+ items/warehouses/periods) | view/export | opening + flows = closing | §5 | — | — | report | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PASS |
| TA-11-05 | §11 التقارير المالية "كشف حساب العميل ... أعمار الديون" | Financial reports | Reports | `/reports/financial/*` | view/export | per currency, never blended | §10 | — | — | report | cash_detail visibility | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-11-06 | (not an annex §11 bullet) purchasing/import reports | Purchasing/import reports | Reports | `/reports/purchasing-import` | view | posted PIs only | §6 | — | — | report | — | Annex §11 lists no purchasing report; row exists in RTM | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §12 Dashboard — 14

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-12-00 | §12 "Dashboard رئيسية ... وفق صلاحيات المستخدم" | Main dashboard | Dashboard | `/dashboard` | view, filter period | — | all modules | — | — | KPIs | per role | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-12-01 | §12 "إجمالي المبيعات" | Sales KPI | Dashboard | `/dashboard` | — | posted SI − SR in period | §9 | — | — | KPI | — | = sales report | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-12-02 | §12 "إجمالي المشتريات" | Purchases KPI | Dashboard | `/dashboard` | — | posted PI in period | §6 | — | — | KPI | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-12-03 | §12 "قيمة المخزون" | Stock value KPI | Dashboard | `/dashboard` | — | see TA-05-13 (no WAC) | §5 | — | — | KPI | cost visibility | = inventory report | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-12-04 | §12 "أرصدة العملاء" | AR KPI | Dashboard | `/dashboard` | — | derived AR | §10.3 | — | — | KPI | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-12-05 | §12 "أرصدة الموردين" | AP KPI | Dashboard | `/dashboard` | — | derived AP | §10.4 | — | — | KPI | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-12-06 | §12 "حركة الصندوق" | Cash movement | Dashboard | `/dashboard` | — | — | §10.1 | — | — | KPI | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-12-07 | §12 "حركة البنوك" | Bank movement | Dashboard | `/dashboard` | — | — | §10.2 | — | — | KPI | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-12-08 | §12 "الأرباح" | Profit KPI | Dashboard | `/dashboard` | — | see TA-11-03 | §11 | — | — | KPI | profitability visibility | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-12-09 | §12 "الأصناف الناقصة" | Low stock widget | Dashboard | `/dashboard` | open item | on-hand < min | §5 | — | — | list | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-12-10 | §12 "الأصناف الأكثر مبيعًا" | Best sellers widget | Dashboard | `/dashboard` | — | — | §5 | — | — | list | — | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-12-11 | §12 "آخر العمليات" | Recent operations | Dashboard | `/dashboard` | open record | — | §34 | — | — | list | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-12-12 | §12 "وفق صلاحيات المستخدم" | KPIs per permissions | Dashboard | `/dashboard` | — | hide KPIs by role | §2 | — | — | — | per role | BACKEND_DEPENDENCY for real enforcement | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-12-13 | (not an annex bullet) period filter | Period filter | Dashboard | `/dashboard` | filter | — | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §13 التكامل مع الأجهزة (Hardware) — 3 — all BACKEND_DEPENDENCY (drivers)

Annex caveat: "يعتمد تشغيل التكامل على توافق الأجهزة مع بيئة التشغيل" — `AMBIGUOUS:` protocols/drivers not named (AMB-03).

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-HW-01 | §13 "Barcode Scanner" | Scan to find item | Hardware | `/settings/hardware`, item search, SI lines | scan | keyboard-wedge / camera | §3.2 barcode | §9, §5 | — | — | — | scan adds item to doc · BACKEND_DEPENDENCY (device) | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-HW-02 | §13 "Invoice Printer" | Print invoices | Hardware | `/settings/hardware`, SI record | print | browser print only | §9.2 | — | — | printed invoice | — | prints on agreed printer · BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-HW-03 | §13 "Barcode Printer" | Print labels | Hardware | `/settings/hardware` | print label | no templates | §3 | — | — | labels | — | prints label · BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §14 النسخ الاحتياطي واستعادة البيانات (Backup) — 5 — BACKEND_DEPENDENCY

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-BK-01 | §14 "نسخًا احتياطية تلقائية يومية" | Daily auto backup | Backup | `/settings/backup` | schedule | daily | all data | — | — | backup file | admin | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-BK-02 | §14 "تخزين النسخ الاحتياطية في بيئة مناسبة" | Backup storage | Backup | — | — | `AMBIGUOUS: "بيئة مناسبة"` | — | — | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-BK-03 | §14 "إمكانية استعادة البيانات" | Restore | Backup | `/settings/backup` | restore (browser CSV) | validate + confirm | backup | all stores | — | — | admin | restore reproduces data; server restore BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-BK-04 | §14 "حماية النسخ الاحتياطية وفق إعدادات بيئة الاستضافة" | Backup protection | Backup | — | — | — | hosting | — | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-BK-05 | §14 "رسوم خاصة بخدمات التخزين السحابي ... مستقلة" | Fees clause | Commercial | — | — | non-functional | — | — | — | — | — | — | RTM: NOT_INSPECTED · CM: NOT_REQUIRED |

## §15 اللغات (Languages) — 4

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-LANG-01 | §15 "العربية" | Arabic UI | i18n | all, `/settings/languages` | switch | full AR dictionaries | — | prints/PDF | — | — | — | every screen in AR | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-LANG-02 | §15 "الإنجليزية" | English UI | i18n | all | switch | — | — | — | — | — | — | every screen in EN | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-LANG-03 | §15 "دعم اتجاه الكتابة المناسب للغة العربية" | RTL/LTR | i18n | all | — | persisted pref, no flicker | — | — | — | — | — | RTL correct everywhere | RTM: IMPLEMENTED_UNVERIFIED · CM: NOT_TESTED |
| TA-LANG-04 | §15 "واجهة استخدام متوافقة مع اللغتين" | Language settings | i18n | `/settings/languages` | set default | — | — | — | — | — | admin | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §16 الأداء وقابلية التوسع (Performance) — 4 — BACKEND_DEPENDENCY

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-PERF-01 | §16 "دعم أكثر من 100,000 صنف" | 100k items | Platform | — | — | — | — | §3.2 | — | — | — | load test 100k · BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-PERF-02 | §16 "دعم أكثر من 20 مستخدمًا متزامنًا" | 20 concurrent users | Platform | — | — | — | — | — | — | — | — | BACKEND_DEPENDENCY (multi-user) | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-PERF-03 | §16 "سرعة البحث المستهدفة أقل من ثانيتين" | Search < 2 s | Platform | search | — | — | — | — | — | — | — | measured < 2 s · BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-PERF-04 | §16 "يعتمد الأداء الفعلي على مواصفات الخادم" | Constraint note | — | — | — | non-functional | — | — | — | — | — | — | RTM: NOT_INSPECTED · CM: NOT_REQUIRED |

## §17 الأمان وإدارة الوصول (Security) — 7 — BACKEND_DEPENDENCY

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-SEC-01 | §17 "Authentication" | Sign-in | Security | none (`/api/auth/login` returns 501) | log in/out | — | §2 users | all | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-SEC-02 | §17 "Role-Based Access Control" | RBAC enforcement | Security | — | — | — | §2 | all | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-SEC-03 | §17 "User Permissions" | Per-user permissions | Security | — | — | — | — | — | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-SEC-04 | §17 "Role Permissions" | Per-role permissions | Security | — | — | — | — | — | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-SEC-05 | §17 "حماية العمليات الحساسة" | Protect sensitive ops | Security | confirm dialogs | confirm | `AMBIGUOUS:` "العمليات الحساسة" not listed here (cf. §34 list) | — | §34 | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-SEC-06 | §17 "إدارة صلاحيات الوصول" | Access management UI | Security | `/settings/users`, `/settings/cost-visibility` | edit | — | — | — | — | — | admin | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-SEC-07 | §17 "HTTPS عند التشغيل على بيئة إنتاجية" | HTTPS | Ops | — | — | env-dependent | hosting | — | — | — | — | BACKEND_DEPENDENCY | RTM: NOT_INSPECTED · CM: BLOCKED |

## §18 الاختبار وضمان الجودة (Testing) — 15 (process obligations)

| ID | Annex ref | Objective | Module | Acceptance | Status |
|---|---|---|---|---|---|
| TA-QA-01 | §18 "Functional Testing" | Functional tests | QA | test evidence | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-02 | §18 "User Flow Testing" | Flow tests | QA | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-03 | §18 "Inventory Testing" | Inventory tests | QA | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-QA-04 | §18 "Sales Testing" | Sales tests | QA | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-05 | §18 "Purchase Testing" | Purchase tests | QA | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-06 | §18 "Import Cost Testing" | Import-cost tests | QA | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-QA-07 | §18 "Customer Testing" | Customer tests | QA | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-08 | §18 "Supplier Testing" | Supplier tests | QA | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-QA-09 | §18 "Accounting Testing" | Accounting tests | QA | — | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-QA-10 | §18 "Reports Testing" | Report tests | QA | — | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-11 | §18 "Permissions Testing" | Permission tests | QA | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-12 | §18 "API Testing" | API tests | QA | BACKEND_DEPENDENCY | RTM: BLOCKED · CM: BLOCKED |
| TA-QA-13 | §18 "Backup & Restore Testing" | Backup tests | QA | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-14 | §18 "Integration Testing للأجهزة المدعومة" | Device tests | QA | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-QA-15 | §18 "يتم إصلاح الأخطاء البرمجية ... قبل التسليم النهائي" | Fix defects pre-handover | QA | — | RTM: NOT_INSPECTED · CM: NOT_TESTED |

## §19 التدريب والدعم الفني (Training & support) — 3 (non-functional)

| ID | Annex ref | Objective | Acceptance | Status |
|---|---|---|---|---|
| TA-TRN-01 | §19 "تدريب الموظفين الأساسيين" (+ شرح العمليات/الصلاحيات/المخزون/المبيعات/الحسابات) | Train core staff | delivery phase | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-TRN-02 | §19 "دعمًا فنيًا لمدة 12 شهرًا بعد Go-Live" | 12-month support | post Go-Live | RTM: NOT_INSPECTED · CM: NOT_TESTED |
| TA-TRN-03 | §19 "ولا يشمل الدعم الفني: إضافة Modules جديدة" | Support exclusions → CR | process | RTM: VERIFIED · CM: PASS |

## §20 مراحل التنفيذ والمدة الزمنية (Phases) — 6 (project management)

| ID | Annex ref | Objective | Status |
|---|---|---|---|
| TA-PH-01 | §20 "45 يوم عمل فعلي" | Duration (excl. Fri/Sat, holidays, client delays) | RTM: NOT_INSPECTED · CM: NOT_TESTED |
| TA-PH-02 | §20 "المرحلة الأولى – Discovery & Analysis" | 5 days: requirements, flows, DB structure | RTM: NOT_INSPECTED · CM: NOT_TESTED |
| TA-PH-03 | §20 "المرحلة الثانية – UX/UI" | 7 days: UI, dashboard, visual direction | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-PH-04 | §20 "المرحلة الثالثة – Core Development" | 23 days: Backend, Database, UI, modules — BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-PH-05 | §20 "المرحلة الرابعة – Integration & QA" | 7 days: integration & tests | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-PH-06 | §20 "المرحلة الخامسة – Final Handover" | 3 days: training, env, docs, source | RTM: NOT_IMPLEMENTED · CM: MISSING |

## §21 Acceptance Criteria (basic) — 25

Each row is a gate over the functional rows referenced.

| ID | Annex ref | Gate over | Status |
|---|---|---|---|
| TA-AC-01 | §21 "تسجيل الدخول" | TA-SEC-01 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-AC-02 | §21 "إدارة المستخدمين والصلاحيات" | §2 — BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-AC-03 | §21 "إدارة الأصناف" | §3.1 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-AC-04 | §21 "البحث عن الأصناف" | §3.2 | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-AC-05 | §21 "إدارة المحركات البحرية" | §4 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-AC-06 | §21 "ربط قطع الغيار بالمحركات" | TA-04-03..05 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-AC-07 | §21 "إدارة المخازن" | TA-05-01 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-AC-08 | §21 "إدخال وصرف وتحويل المخزون" | TA-05-03..06 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-AC-09 | §21 "تنفيذ عمليات الجرد" | TA-05-08/09 | RTM: IMPLEMENTED (FE) · CM: VERIFIED (FE) |
| TA-AC-10 | §21 "إنشاء أوامر الشراء" | §6.1 (CR-PI-03 conflict) | RTM: IMPLEMENTED · CM: PASS (FE) |
| TA-AC-11 | §21 "إدارة الموردين" | §7 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-AC-12 | §21 "تسجيل بيانات الشحنات" | §6.2 | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-AC-13 | §21 "توزيع تكاليف الاستيراد" | §6.3, §33 | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-AC-14 | §21 "إدارة العملاء" | §8 | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-AC-15 | §21 "إنشاء عروض الأسعار" | §9.1 | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-AC-16 | §21 "إصدار فواتير البيع" | §9.2 | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-AC-17 | §21 "تسجيل المرتجعات" | §9.3 | RTM: IMPLEMENTED_UNVERIFIED · CM: MISSING |
| TA-AC-18 | §21 "إدارة الصندوق" | §10.1 | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-AC-19 | §21 "إدارة الحسابات البنكية" | §10.2 | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-AC-20 | §21 "متابعة أرصدة العملاء والموردين" | §10.3–10.4 | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-AC-21 | §21 "إصدار التقارير الأساسية" | §11 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-AC-22 | §21 "تشغيل نظام الصلاحيات" | §17 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-AC-23 | §21 "تشغيل النسخ الاحتياطي" | §14 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-AC-24 | §21 "دعم العربية والإنجليزية" | §15 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-AC-25 | §21 "تشغيل التكاملات المتفق عليها مع الأجهزة المتوافقة" | §13 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |

> Annex: final acceptance "بعد إتاحة النسخة النهائية للعميل واختبار الوظائف" — client UAT required; no row may be treated as accepted without it.

## §22 Deliverables — 27

| ID | Annex ref | Maps to | Status |
|---|---|---|---|
| TA-DEL-SYS | §22 "نظام إدارة الشركة" | §1 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-DASH | §22 "Dashboard" | §12 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-USER | §22 "User Management" | §2 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-ROLE | §22 "Roles & Permissions" | §2, §17 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-INV | §22 "Inventory Management" | §5 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-WH | §22 "Warehouse Management" | §5 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-PARTS | §22 "Spare Parts Management" | §3, §32 | RTM: IMPLEMENTED · CM: PASS |
| TA-DEL-ENG | §22 "Marine Engines Management" | §4 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-DEL-PUR | §22 "Purchasing Management" | §6.1 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-IMP | §22 "Import Management" | §6.2–6.3 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-SUP | §22 "Suppliers Management" | §7 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-CUS | §22 "Customers Management" | §8 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-SAL | §22 "Sales Management" | §9 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-FIN | §22 "Basic Accounting & Financial Management" | §10 | RTM: VERIFIED (FE) · CM: VERIFIED (FE) |
| TA-DEL-REP | §22 "Reports & Dashboard" | §11, §12 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-BC | §22 "Barcode Integration" | TA-HW-01 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-IPR | §22 "Invoice Printer Integration" | TA-HW-02 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-BPR | §22 "Barcode Printer Integration" | TA-HW-03 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-DB | §22 "Database" | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-DEL-BE | §22 "Backend" | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-DEL-API | §22 "APIs" | BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |
| TA-DEL-BK | §22 "Backup System" | §14 — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-I18N | §22 "Arabic & English Interface" | §15 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-DOC | §22 "Basic Documentation" | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-DEL-TRN | §22 "User Training" | §19 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-WALK | §22 "Operational Walkthrough" | §19 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-DEL-SRC | §22 "Source Code بعد سداد كامل قيمة المشروع" | §26 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

> RTM deliverable rows (e.g. TA-DEL-CUS/SAL/IMP = NOT_IMPLEMENTED) are stale vs. their module rows (§8 VERIFIED (FE), §9 VERIFIED (FE)); not upgraded here.

## §23–§26 Commercial clauses — 6 (non-functional)

| ID | Annex ref | Objective | Status |
|---|---|---|---|
| TA-SCOPE-01 | §23 "أي وظيفة أو Module أو تقرير ... غير مذكور صراحةً ... Change Request" | Out-of-annex work = CR | RTM: VERIFIED · CM: PASS |
| TA-SCOPE-02 | §23 "دراسة الطلب فنيًا ... اعتماد الطلب كتابيًا" | CR process | RTM: VERIFIED · CM: PASS |
| TA-HOST-01 | §24 "لا تشمل قيمة المشروع أي رسوم خاصة بخدمات الطرف الثالث" | 3rd-party fees excluded (Hosting, WhatsApp/SMS, email, storage) | RTM: NOT_INSPECTED · CM: NOT_REQUIRED |
| TA-WAR-01 | §25 "ضمانًا فنيًا لمدة 12 شهرًا من تاريخ Go-Live" | Warranty | RTM: NOT_INSPECTED · CM: NOT_TESTED |
| TA-WAR-02 | §25 "ولا يشمل الضمان: إضافة وظائف جديدة" | Warranty exclusions | RTM: VERIFIED · CM: PASS |
| TA-IP-01 | §26 "Source Code. Database. Backend. APIs" | Handover after full payment — BACKEND_DEPENDENCY | RTM: NOT_IMPLEMENTED · CM: BLOCKED |

## §27 التسعير متعدد العملات وإدارة سعر الصرف (Multi-currency pricing) — 12

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-27-01 | §27 "أكثر من عملة، وعلى رأسها USD وEGP" | Multi-currency pricing | Pricing | `/price-lists`, `/price-lists/[id]`, item pricing tab | set prices | per-line currency, effective dates. `AMBIGUOUS: "وعلى رأسها USD وEGP"` (other currencies? CR-FX-MULTI-01) | §3 | §9 | in force / scheduled | price list | authorised | USD + EGP prices per item | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-27-02 | §27 "تكلفة الشراء بالدولار الأمريكي" | Cost USD | Pricing | item pricing | enter | ≥ 0 | §6 | margin | — | — | cost visibility | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-27-03 | §27 "تكلفة الشراء بالعملة المحلية عند الحاجة" | Cost EGP (optional) | Pricing | item pricing | enter | optional | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-27-04 | §27 "سعر البيع بالدولار الأمريكي" | Sell USD | Pricing | item pricing | enter | — | — | EGP calc | — | — | — | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-27-05 | §27 "نسبة الربح المستهدفة" | Target margin % | Pricing | item pricing | enter | `AMBIGUOUS:` margin vs markup not defined | — | price calc | — | — | — | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-27-06 | §27 "سعر البيع بالجنيه المصري" | Sell EGP | Pricing | item pricing | auto/enter | — | FX | §9 | — | — | — | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-27-07 | §27 "سعر الصرف المستخدم في احتساب السعر" | FX used | Pricing | item pricing | auto stamp | — | §28 | §31 | — | — | — | stamped on each price | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-27-08 | §27 "تاريخ آخر تحديث للسعر" | Last update date | Pricing | item pricing | auto | — | — | — | — | — | — | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-27-09 | §27 "مصدر أو نوع سعر الصرف المعتمد" | FX source/type | Pricing | `/exchange-rates` | select | `AMBIGUOUS: "مصدر أو نوع"` (values not listed) | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-27-10 | §27 "سعر البيع بالدولار × سعر الصرف المعتمد = سعر البيع بالجنيه المصري" | Auto EGP price | Pricing | item pricing, price-list popup | calculate/apply | **EGP = USD × approved FX** (rounding not specified) | §28 | §9 | — | — | authorised | calc exact | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-27-11 | §27 "احتساب سعر البيع بناءً على نسبة ربح محددة وفق إعدادات الصنف أو الفئة" | Price from margin | Pricing | item / list | calculate | item margin wins, category/list fallback | cost | price | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-27-12 | §27 "الاحتفاظ بسعر الصرف الذي تم استخدامه عند آخر عملية تسعير" | Keep last FX used | Pricing | price history | auto | stamp FX on line + history | §28 | §31 | — | — | — | traceable why/when price changed | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §28 إدارة سعر الصرف (Exchange rate management) — 7

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-28-01 | §28 "شاشة مستقلة لإدارة أسعار الصرف" | Dedicated FX screen | FX | `/exchange-rates`, `/exchange-rates/[id]` | — | — | — | §27, §29 | — | — | authorised | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-28-02 | §28 "عرض سعر الدولار الحالي المعتمد" | Show approved USD | FX | `/exchange-rates` | view | one approved rate | — | — | — | — | — | — | RTM: IMPLEMENTED · CM: MISSING |
| TA-28-03 | §28 "تحديث سعر الدولار" | Update USD | FX | `/exchange-rates` | update | rate > 0 | — | §29 trigger | draft → approved (FE) | — | authorised | new rate becomes basis | RTM: IMPLEMENTED · CM: MISSING |
| TA-28-04 | §28 "تسجيل تاريخ ووقت التحديث. تسجيل المستخدم" | Stamp time & user | FX | FX history | auto | ISO datetime + session user | §2 | §31, §34 | — | — | — | BACKEND_DEPENDENCY (real identity) | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-28-05 | §28 "الاحتفاظ بسجل أسعار الصرف السابقة" | FX history | FX | `/exchange-rates` | view | immutable history | — | §31 | — | history | — | — | RTM: IMPLEMENTED · CM: MISSING |
| TA-28-06 | §28 "معرفة السعر المستخدم عند كل عملية إعادة تسعير" | FX per repricing | FX | `/automatic-repricing/[id]` | view | FX pair on each job | §29 | §31 | — | — | — | every repricing shows rate | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-28-07 | §28 "سعر الصرف المعتمد ... هو الأساس المستخدم في عمليات التسعير التلقائي" | Approved FX = basis | FX | — | — | — | — | §27, §29 | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |

## §29 إعادة التسعير التلقائي (Automatic repricing) — 7

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-29-01 | §29 "عند تحديث سعر الصرف، يتيح النظام إعادة تسعير الأصناف تلقائيًا" | Reprice on FX change | Pricing | `/automatic-repricing`, `/automatic-repricing/[id]` | start job | never silent | §28 | §27 prices, §31 | draft → previewed → applied | job record | authorised | — | RTM: IMPLEMENTED · CM: MISSING |
| TA-29-02 | §29 "إعادة حساب أسعار البيع بالجنيه المصري" | Recalc EGP | Pricing | job | — | EGP = USD × new FX | — | §9 | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-29-03 | §29 "الحفاظ على سعر البيع بالدولار عند الحاجة" | Keep USD price | Pricing | job options | toggle | `AMBIGUOUS: "عند الحاجة"` | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-29-04 | §29 "الحفاظ على نسبة الربح المحددة للصنف" | Keep margin | Pricing | job options | toggle | price = cost × (1+m) or cost/(1−m) — not specified | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-29-05 | §29 "إمكانية اختيار الأصناف التي سيتم إعادة تسعيرها" | Select items | Pricing | job | select | respects §30 exclusions | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-29-06 | §29 "إمكانية معاينة التغييرات قبل اعتمادها" | Preview | Pricing | job preview | preview | old vs new | — | — | previewed | preview table | — | — | RTM: IMPLEMENTED · CM: MISSING |
| TA-29-07 | §29 "لا يتم اعتماد التغييرات الجماعية ... إلا بعد تأكيد المستخدم المخول" | Authorised confirm | Pricing | job | confirm | — | §2 | §31, §34 | previewed → applied | — | **authorised user** — BACKEND_DEPENDENCY for enforcement | no apply w/o authorised confirm | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |

## §30 التحديث الجماعي للأسعار (Bulk price updates) — 7

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-30-01 | §30 "Bulk Price Updates" | Bulk tools | Pricing | `/bulk-price-updates`, `/bulk-price-updates/[id]` | create job | — | §3 | §27, §31 | draft → previewed → applied | job | authorised | — | RTM: IMPLEMENTED · CM: MISSING |
| TA-30-02 | §30 "رفع ... خفض أسعار مجموعة من الأصناف بنسبة محددة" | ± % with preview | Pricing | bulk job | set %, preview, apply | new = old × (1 ± %) | — | — | same | old/new preview | authorised | — | RTM: IMPLEMENTED · CM: MISSING |
| TA-30-03 | §30 "فئة معينة. مجموعة أصناف محددة. نوع معين من المنتجات" | By category/set/type | Pricing | bulk job | filter | `AMBIGUOUS: "نوع معين من المنتجات"` | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-30-04 | §30 "Brand / Manufacturer معين" | By brand | Pricing | bulk job | filter | — | §3.1 manufacturer | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-30-05 | §30 "أصناف مستثناة يدويًا" | Manual exclusions | Pricing | bulk job, item form | exclude | — | — | §29 | — | — | — | excluded unchanged | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-30-06 | §30 "أصناف محمية من التحديث التلقائي" | Protected items | Pricing | item form | flag | — | — | §29 | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-30-07 | §30 "أصناف لا تتأثر بتغيير سعر الصرف" | FX-immune items | Pricing | item form | flag | — | — | §29 | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |

## §31 سجل تغييرات الأسعار وسعر الصرف (Price & FX history) — 4

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-31-01 | §31 "سجل تاريخي كامل للتغييرات المتعلقة بالتسعير" | Full price history | Pricing | `/price-history`, `/price-history/[id]` | view/filter | append-only | §27–§30 | — | — | history | — | every change logged | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-31-02 | §31 "السعر القديم. السعر الجديد. نسبة التغيير. سعر الصرف القديم. سعر الصرف الجديد" | Old/new values | Pricing | history row | — | % = (new − old)/old | — | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-31-03 | §31 "تاريخ ووقت التغيير. المستخدم. سبب التغيير عند تسجيله. الأصناف التي تأثرت" | Who/when/why/what | Pricing | history row | — | user stamp — BACKEND_DEPENDENCY | §2 | — | — | — | — | — | RTM: PARTIALLY_IMPLEMENTED · CM: MISSING |
| TA-31-04 | §31 "نوع التغيير. مصدر التغيير: يدوي / تلقائي / تحديث جماعي" | Type & source | Pricing | history row | filter | manual/auto/bulk | — | — | — | — | — | — | RTM: IMPLEMENTED · CM: MISSING |

## §32 Cross Reference & Alternative Parts — 4

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-32-01 | §32 "خاصية Cross Reference لقطع الغيار" | Cross reference | Parts | `/cross-reference`, `/cross-reference/[id]` | CRUD, CSV | — | §3 | §3.2 search | — | — | — | — | RTM: IMPLEMENTED · CM: PASS |
| TA-32-02 | §32 "OEM Number. Part Number. Manufacturer Part Number. Alternative ... Compatible Part Number" | Multiple numbers per part | Parts | cross-ref record | add refs | typed refs | — | search | — | — | — | — | RTM: IMPLEMENTED · CM: PASS |
| TA-32-03 | §32 "القطعة الأصلية. القطعة البديلة ... درجة التوافق عند الحاجة. ملاحظات المستخدم" | Alternatives definition | Parts | spare part record | link alt | original, alt, manufacturer, PN, compat grade (`AMBIGUOUS:` scale undefined), notes | — | §4, §9 | — | — | — | — | RTM: IMPLEMENTED · CM: PASS |
| TA-32-04 | §32 "عند البحث عن قطعة معينة معرفة القطع البديلة أو المتوافقة" | Show alternatives in search | Parts | search results | search | — | — | §9 | — | — | — | — | RTM: IMPLEMENTED · CM: PASS |

## §33 طرق توزيع تكلفة الاستيراد (Import cost allocation methods) — 8

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-33-01 | §33 "أكثر من طريقة لتوزيع المصروفات والتكاليف" | Multiple methods | Import Costs | `/import-costs/[id]` | choose | value/qty/weight/manual | §6.3 | item cost | — | — | — | all 4 available | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-33-02 | §33 "التوزيع حسب القيمة" | By value | Import Costs | worksheet | allocate | share = line value ÷ shipment value × charge | lines | landed cost | — | — | — | Σ shares = charge | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-33-03 | §33 "التوزيع حسب الكمية" | By quantity | Import Costs | worksheet | allocate | share = line qty ÷ total qty × charge | — | — | — | — | — | Σ = charge | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-33-04 | §33 "التوزيع حسب الوزن، عند توفر بيانات الوزن" | By weight | Import Costs | worksheet | allocate | share = line weight ÷ total; never invent weights | item weight | — | — | — | — | blocked when weight missing | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-33-05 | §33 "للمستخدم المخول تحديد قيمة التكلفة ... بشكل يدوي" | Manual | Import Costs | worksheet | enter per line | Σ manual must = charge (unbalanced rejected) | — | — | — | — | **authorised user** | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-33-06 | §33 "يمكن للمستخدم اختيار طريقة التوزيع المناسبة وفق طبيعة المصروف" | Method per charge | Import Costs | charge editor | select | per-charge method; default to worksheet | — | — | — | — | — | — | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-33-07 | §33 "عرض قيمة التكلفة قبل التوزيع. عرض التكلفة التي سيتم تحميلها على كل صنف" | Preview | Import Costs | worksheet | preview | purchase vs landed unit | — | — | — | preview | — | — | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-33-08 | §33 "مراجعة التوزيع ... اعتماد التوزيع. تحديث التكلفة النهائية ... الاحتفاظ بسجل" | Review/approve/update/log | Import Costs | worksheet | submit, approve, return | frozen allocation on approve; does not rewrite PO price | — | item landed cost, §11 profit, stock value | draft → under review → approved (return with reason) | allocation log | approver | final cost updated once | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |

## §34 Audit Log – سجل العمليات — 4

| ID | Annex ref | Objective | Module | Screens | Key actions | Fields / rules / calc | Upstream | Downstream | Status flow | Outputs | Perm / approval | Acceptance | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-34-01 | §34 "Audit Log لتسجيل العمليات الحساسة والمهمة" | Audit log | Audit | `/audit-log`, `/audit-log/[id]` | filter/view | — | all mutations | §2.1 monitoring | — | log | admin | tamper-evident server log — BACKEND_DEPENDENCY | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-34-02 | §34 "إضافة سجل ... تغيير إعدادات النظام" (20 ops) | Capture listed ops | Audit | coverage card | — | add/edit/delete record; item add/edit; price edit; FX change; repricing; bulk update; stock issue/add/transfer/qty edit; invoice create/edit/cancel; payment; customer/supplier edits; permission edits; settings changes | all modules | — | — | — | — | each of the 20 ops leaves a row | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-34-03 | §34 "المستخدم ... نوع العملية ... السجل المتأثر ... القيمة القديمة ... عنوان IP عند توفره" | Audit fields | Audit | record page | — | user, action, module, record, old/new, datetime, details; **IP — BACKEND_DEPENDENCY** | §2 | — | — | — | — | all fields present | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |
| TA-34-04 | §34 "مراجعة العمليات الحساسة ومعرفة من قام بالتغيير ومتى" | Management review | Audit | review popup | mark reviewed/flag | note required unless reviewed | — | — | unreviewed → reviewed / follow-up / flagged | — | management | — | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

## §35 معايير القبول الإضافية (Additional acceptance) — 19

| ID | Annex ref | Gate over | Status |
|---|---|---|---|
| TA-35-01 | §35 "تسجيل تكلفة الصنف بالدولار" | TA-27-02 | RTM: NOT_IMPLEMENTED · CM: PARTIAL |
| TA-35-02 | §35 "تسجيل سعر البيع بالدولار" | TA-27-04 | RTM: NOT_IMPLEMENTED · CM: PARTIAL |
| TA-35-03 | §35 "تحديد نسبة الربح" | TA-27-05 | RTM: NOT_IMPLEMENTED · CM: PARTIAL |
| TA-35-04 | §35 "احتساب سعر البيع بالجنيه وفق سعر الصرف المعتمد" | TA-27-10 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-05 | §35 "تعديل سعر الدولار من شاشة مخصصة" | TA-28-01/03 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-06 | §35 "حفظ سجل تاريخي لأسعار الصرف" | TA-28-05 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-07 | §35 "إعادة تسعير الأصناف بناءً على سعر صرف جديد" | §29 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-08 | §35 "رفع أو خفض أسعار مجموعة أصناف بنسبة محددة" | TA-30-02 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-09 | §35 "تحديث أسعار فئة معينة" | TA-30-03 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-10 | §35 "تحديث أسعار علامة تجارية معينة" | TA-30-04 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-11 | §35 "استثناء أصناف من إعادة التسعير" | TA-30-05..07 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-12 | §35 "حفظ سجل كامل لتغييرات الأسعار" | §31 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-35-13 | §35 "دعم Cross Reference" | TA-32-01/02 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-35-14 | §35 "دعم القطع البديلة" | TA-32-03/04 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-35-15 | §35 "توزيع تكلفة الاستيراد حسب القيمة" | TA-33-02 | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-35-16 | §35 "... حسب الكمية" | TA-33-03 | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-35-17 | §35 "... حسب الوزن" | TA-33-04 | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-35-18 | §35 "دعم التوزيع اليدوي" | TA-33-05 | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-35-19 | §35 "وجود Audit Log للعمليات الحساسة" | §34 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

> Inconsistency: TA-35-01..12 are NOT_IMPLEMENTED in RTM while the rows they gate (TA-27-02/04/05, TA-28-01/03/05, TA-29-01, TA-30-01/02) are IMPLEMENTED in RTM. Needs a status reconciliation pass — not done here.

## §36 نطاق العمل – التسعير والـ Audit والـ Import Cost (In-scope confirmation) — 14

Annex: "جزءًا أصيلًا من نطاق المشروع وليست وظائف إضافية" — these may **not** be treated as CRs.

| ID | Annex ref | Maps to | Status |
|---|---|---|---|
| TA-36-01 | §36 "Multi-Currency Pricing" | §27 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-02 | §36 "USD / EGP Pricing" | §27 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-03 | §36 "Exchange Rate Management" | §28 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-04 | §36 "Automatic Repricing" | §29 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-05 | §36 "Bulk Price Updates" | §30 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-06 | §36 "Category-Based Price Updates" | TA-30-03 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-07 | §36 "Brand-Based Price Updates" | TA-30-04 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-08 | §36 "Price Exclusions" | TA-30-05..07 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-09 | §36 "Price History" | §31 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-10 | §36 "Exchange Rate History" | TA-28-05 | RTM: NOT_IMPLEMENTED · CM: MISSING |
| TA-36-11 | §36 "Cross Reference" | §32 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-36-12 | §36 "Alternative Parts" | §32 | RTM: IMPLEMENTED · CM: PARTIAL |
| TA-36-13 | §36 "Multiple Import Cost Allocation Methods" | §33 | RTM: IMPLEMENTED_UNVERIFIED · CM: PARTIAL |
| TA-36-14 | §36 "Audit Log" | §34 | RTM: PARTIALLY_IMPLEMENTED · CM: PARTIAL |

---

## Ambiguity index (exact annex phrases)

| # | Section | Phrase | Why ambiguous |
|---|---|---|---|
| A1 | §2.1 | "تعطيل أو حذف المستخدمين وفق الصلاحيات" | delete vs disable; DEC-SET-USER-DISABLE chose disable only |
| A2 | §2.2 | "تعديل بيانات الأصناف وفق الصلاحيات" | which fields are permission-gated |
| A3 | §3.1 | "سعر التكلفة" | purchase vs landed (§6.3/§33) vs average cost |
| A4 | §3.2 | "Serial Number" | items have no serial field in §3.1; only engines |
| A5 | §3.2 | "آلية بحث مناسبة للتعامل مع حجم البيانات المستهدف" | no measurable target except §16 |
| A6 | §4 | "البيانات الأساسية للمحرك" | field list undefined |
| A7 | §4 | "عند توفر البيانات" | engine sales history source undefined |
| A8 | §5 | "قيمة المخزون الحالية" | valuation method (WAC/FIFO/last cost) not stated |
| A9 | §5 | "الأصناف الراكدة" / "سريعة الحركة" | thresholds undefined; fast-moving vs best-selling overlap |
| A10 | §6.1 | "حالة أمر الشراء" | statuses not enumerated; CR-PI-03 hides PO |
| A11 | §6.2 | "حالة الشحنة" | statuses not enumerated |
| A12 | §6.3 | "وفق آلية التوزيع المعتمدة داخل النظام" | resolved by §33 methods, default not stated |
| A13 | §9.1 | "إرسال العرض عبر WhatsApp" / "البريد الإلكتروني" | mechanism (AMB-02); §8 has no email/WhatsApp field |
| A14 | §9.2 | "وفق إعدادات النظام" | tax/discount settings not defined |
| A15 | §9.3 | "وفق الحالة المعتمدة" | return condition list undefined |
| A16 | §10.2 | "التحويلات البنكية" | inter-account vs incoming transfers |
| A17 | §11 | "صافي الربح وفق البيانات المسجلة بالنظام" | which expenses reduce net profit |
| A18 | §12 | "وفق صلاحيات المستخدم" | KPI-by-role matrix undefined |
| A19 | §13 | "وفق التوافق الفني والبروتوكولات المتاحة" | devices/protocols not named (AMB-03) |
| A20 | §14 | "بيئة مناسبة" | storage location undefined |
| A21 | §17 | "حماية العمليات الحساسة" | which ops (cf. §34 list) |
| A22 | §27 | "وعلى رأسها USD وEGP" / "مصدر أو نوع سعر الصرف" | other currencies? FX source values? |
| A23 | §27 / §29 | "نسبة الربح" | margin vs markup formula; rounding |
| A24 | §29 | "الحفاظ على سعر البيع بالدولار عند الحاجة" | trigger condition |
| A25 | §30 | "نوع معين من المنتجات" | product-type taxonomy undefined |
| A26 | §32 | "درجة التوافق عند الحاجة" | grading scale undefined |
| A27 | §34 | "عنوان IP عند توفره ضمن بيئة التشغيل" | needs server — BACKEND_DEPENDENCY |

## Risk shortlist (financial / inventory correctness)

| # | ID | Why |
|---|---|---|
| 1 | TA-06-03-02 / TA-33-08 | Landed-cost approval writes final item cost → drives COGS, margin, stock value |
| 2 | TA-03-01-12 | "سعر التكلفة" undefined (A3) — every profit/valuation figure depends on it |
| 3 | TA-05-13 / TA-12-03 | Inventory value uses catalog-cost estimate, no valuation method (A8) |
| 4 | TA-11-03 / TA-12-08 | Profit: COGS null when cost missing; net profit undefined (A17) |
| 5 | TA-09-02-04 | Invoice posting must move stock and AR/cash atomically |
| 6 | TA-09-03-02..05 | Returns: restock by condition + AR credit + financial impact (CM says MISSING) |
| 7 | TA-05-05 | Stock issue: no negative stock; idempotent posting |
| 8 | TA-05-06 | Transfer: both legs atomic; company total unchanged |
| 9 | TA-05-08 / TA-05-07 | Stocktaking variance and adjustments post to ledger (approval unstated) |
| 10 | TA-05-04 | Goods receipt / reversal: qty ≤ outstanding; drives AP 3-way match |
| 11 | TA-02-04-01 / TA-02-04-02 | Receipts/payments: overpayment, void rollback, cash/bank balance |
| 12 | TA-10-03-02 / TA-10-04-02 | AR/AP aging & FIFO allocation of unallocated payments |
| 13 | TA-27-10 / TA-29-02 | EGP = USD × approved FX; repricing writes sale prices in bulk |
| 14 | TA-29-07 / TA-30-02 | Bulk price apply requires authorised confirm — no server enforcement |
| 15 | TA-06-01-04 | FX snapshot on purchase docs must not be rewritten when FX changes |
