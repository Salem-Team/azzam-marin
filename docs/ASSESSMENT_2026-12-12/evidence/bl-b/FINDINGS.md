# BL-B findings — business logic (store/calculation level), assessment 2026-12-12

Workstream `bl-b`. Code under test: frozen snapshot `scratchpad/live` (11:58 EET, includes uncommitted work and today's fixes), cloned to `scratchpad/assess/bl-b-clone`. Nothing in the repo was edited. All probes are `tsx` scripts against the real stores with in-memory localStorage; expected values were computed by hand and are written in each probe header before the run. Frontend-only: nothing here verifies server auth, server authorization, a database, or backup infrastructure.

Unit tests on the snapshot: **962 / 962 pass** (`unit-tests-summary.txt`).

## 1. Summary

Row set: `MASTER_TRACEABILITY_MATRIX.csv`, Annex 01 rows whose ID section is TA-02, TA-08, TA-09, TA-10, TA-11, TA-12, TA-34, BK, HW, LANG, PERF, RBAC or SEC, and whose Business Logic Status is not blank/—/N/A (the rule from `RE_AUDIT_2026-12-12/BUSINESS_LOGIC_RE_AUDIT.md` §"How the 342 is built"). Duplicate IDs (rows written by different workstreams) are kept as separate rows, as in that report; the "Row" column is the CSV row index.

| Count | Rows |
|---|---:|
| Rows with a business-logic aspect in scope | **182** |
| OUT_OF_SCOPE (matrix "BLOCKED BY CHANGE REQUEST", same rule as the prior 9): TA-02-02-02 (WS2 row, CR-AUTH-01), TA-09-01-04/05 (CR-MSG-01), TA-34-02.19 (no permission model, CR-AUTH-01), TA-HW-01/02/03 (CR-HW-01), TA-BK-01 (CR-BK-01) | 8 |
| BLOCKED (prior set): TA-11-03b (DEC-TA2-COST-01), TA-09-03-05 (CD-05) | 2 |
| **Approved in-scope denominator** | **172** |
| PASS | **36** |
| PARTIAL | 116 |
| FAIL | 20 |
| NOT TESTED | 0 |

**Strict score: 36 / 172 = 20.9 %** (only PASS counts; a row is PASS only if a probe in this run confirmed it and no open defect touches it).

Deviation, reported explicitly: the prior rule keeps TA-SEC-01…06, TA-RBAC-01 and TA-PERF-01/02 in the denominator although they are pure CR-AUTH-01 / CR-SCALE-01 server items. Under the brief's CR rule they would be OUT_OF_SCOPE: **36 / 163 = 22.1 %**. The 41 TA-02-* role rows also name CR-AUTH-01, but their frontend function is testable, so both figures keep them in scope (all PARTIAL: the function works but no role restriction exists anywhere).

Why the score is low: (a) every TA-02-* row is capped at PARTIAL because personas only hide navigation and mask cost; no store or UI mutation checks a role; (b) every TA-34 row is capped by AM-21: the activity log silently keeps only 500 events and the actor is always the demo admin; (c) reports in EGP are touched by NEW-B03 (returns converted at the return-date rate); (d) treasury history is still capped at 500 movements and dated by posting time (AM-41).

Fixed today and confirmed here: AM-05 (dashboard inventory value = report, null when FX missing), AM-08/NEW-B02 (signed ledger), AM-38 (numbering), BL-A NEW-01 (PI void atomic), BL-A NEW-04 (discount > line), AM-61 (wrong-party vouchers), AM-24 (no rounding leak), AM-27 (FY code unique, opening carried forward), AM-32 (variance at count), AM-07 closing-date validation and inventory as-of.

## 2. Row table (every row)

| Row | Requirement ID | Ref | Requirement (expected behaviour) | Result | Sev | Evidence | Actual / note |
|---|---|---|---|---|---|---|---|
| 0 | TA-RBAC-01 | §2 intro L41 | Integrated users/roles/permissions system using RBAC | **FAIL** | P1 | q04 TA-SEC-05/TA-02-03-03/TA-02-04-02 | No enforcement in stores or UI mutations; any persona mutates. Server RBAC = CR-AUTH-01 (would be OUT_OF_SCOPE under the CR rule) |
| 1 | TA-02-01-01 | 2.1 | Admin: add users | **PARTIAL** | P3 | q04 TA-02-01-01 | Create + duplicate-email refusal work; 'not-an-email' and blank EN/AR names accepted by the store |
| 2 | TA-02-01-02 | 2.1 | Admin: edit users | **PARTIAL** | P3 | q04 TA-02-01-02 | Edit works; demo-admin and last-admin guards now exist (D-RBAC-02 closed); edit has the same missing email/name validation |
| 3 | TA-02-01-03 | 2.1 | Admin: disable or delete users per permissions | **PARTIAL** | P3 | q04 TA-02-01-03 | Disable works (flag only, no session to revoke); no delete API |
| 4 | TA-02-01-04 | 2.1 | Admin: create and manage roles | **FAIL** | P2 | q04 TA-02-01-04 | No role create/manage API; roles are a fixed list |
| 5 | TA-02-01-05 | 2.1 | Admin: define permissions | **FAIL** | P2 | q04 TA-02-01-05 | No permission-definition API; permission sets hard-coded in demo-persona-store |
| 6 | TA-02-01-06 | 2.1 | Admin: manage system settings | **PARTIAL** | P2 | q04 TA-34-02.20 | Settings stores work and log before/after; any persona can change them |
| 7 | TA-02-01-07 | 2.1 | Admin: access reports & statistics | **PARTIAL** | P2 | code: canViewNavItem only in sidebar | Reports exist; role scoping = nav only |
| 8 | TA-02-01-08 | 2.1 | Admin: monitor main operations | **PARTIAL** | P2 | q04 TA-34-03.1, AM-21 | Activity feed exists; actor always demo admin; log capped at 500 |
| 9 | TA-02-02-01 | 2.2 | Warehouse mgr: add items | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 10 | TA-02-02-02 | 2.2 | Warehouse mgr: edit items **per permissions** | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 11 | TA-02-02-03 | 2.2 | Receive goods | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 12 | TA-02-02-04 | 2.2 | Add stock | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 13 | TA-02-02-05 | 2.2 | Issue stock | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 14 | TA-02-02-06 | 2.2 | Transfer between warehouses | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 15 | TA-02-02-07 | 2.2 | Stocktaking | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 16 | TA-02-02-08 | 2.2 | Monitor stock balances | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 17 | TA-02-02-09 | 2.2 | Monitor shortage & slow-moving items | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 18 | TA-02-02-10 | 2.2 | Monitor stock movements | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 19 | TA-02-03-01 | 2.3 | Sales: manage customers | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 20 | TA-02-03-02 | 2.3 | Sales: create quotations | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 21 | TA-02-03-03 | 2.3 | Sales: issue invoices | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 22 | TA-02-03-04 | 2.3 | Sales: record returns | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 23 | TA-02-03-05 | 2.3 | Sales: follow sales operations | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 24 | TA-02-03-06 | 2.3 | Sales: follow customer balances | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 25 | TA-02-03-07 | 2.3 | Sales: search items and prices | **PARTIAL** | P3 | code: sales-invoice-form-dialog.tsx:667, quotation-form-dialog.tsx:154 | Invoice picker matches code+names+barcode; quotation picker code+names only; no PN/OEM (D-ITM-09); role not scoped |
| 26 | TA-02-04-01..09 | 2.4 | Accounts role: receipts, payments, cashbox, banks, customer/supplier balances, statements, | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 27 | TA-02-05-01..04, 06..08 | 2.5 | Purchasing role: POs, suppliers, imports, shipments, costs, allocation, shipment status (7 | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 28 | TA-02-05-05 | 2.5 | Purchasing role: record container data | **FAIL** | P3 | code: demo-persona-store purchasing set lacks import.containers.view; navigation.ts:208 | D-RBAC-05 still open: /containers hidden from purchasing persona |
| 72 | TA-SEC-01 | Security | Authentication | **FAIL** | P1 | q04 persona gating checks | Authentication: not implemented in the frontend; server part = CR-AUTH-01 (OUT_OF_SCOPE under the CR rule; kept in the denominator per the prior audit's rule) |
| 73 | TA-SEC-02 | Security | Role-Based Access Control | **FAIL** | P2 | q04 persona gating checks | RBAC: not implemented in the frontend; server part = CR-AUTH-01 (OUT_OF_SCOPE under the CR rule; kept in the denominator per the prior audit's rule) |
| 74 | TA-SEC-03 | Security | User Permissions | **FAIL** | P2 | q04 persona gating checks | User permissions: not implemented in the frontend; server part = CR-AUTH-01 (OUT_OF_SCOPE under the CR rule; kept in the denominator per the prior audit's rule) |
| 75 | TA-SEC-04 | Security | Role Permissions | **FAIL** | P2 | q04 persona gating checks | Role permissions: not implemented in the frontend; server part = CR-AUTH-01 (OUT_OF_SCOPE under the CR rule; kept in the denominator per the prior audit's rule) |
| 76 | TA-SEC-05 | Security | Protection of sensitive operations | **FAIL** | P1 | q04 persona gating checks | Protection of sensitive operations: not implemented in the frontend; server part = CR-AUTH-01 (OUT_OF_SCOPE under the CR rule; kept in the denominator per the prior audit's rule) |
| 77 | TA-SEC-06 | Security | Access permission management | **FAIL** | P2 | q04 persona gating checks | Access permission management: not implemented in the frontend; server part = CR-AUTH-01 (OUT_OF_SCOPE under the CR rule; kept in the denominator per the prior audit's rule) |
| 79 | TA-PERF-01 | Performance | Support >100,000 items | **FAIL** | P2 | q04 TA-PERF-01 (100k items = 111.8 MB JSON) | Cannot persist at that scale in localStorage; CR-SCALE-01 (OUT_OF_SCOPE under the CR rule) |
| 80 | TA-PERF-02 | Performance | >20 concurrent users | **FAIL** | P2 | code | No multi-user concurrency in a browser-local app; CR-SCALE-01 |
| 81 | TA-PERF-03 | Performance | Search <2 s in normal operation | **PARTIAL** | P3 | q04 TA-PERF-03 (filterItems 100k in-memory = 408 ms) | Algorithm meets <2 s in memory; data cannot be loaded at scale (PERF-01); not measured in a browser |
| 102 | TA-02-02-01 | §2.2 (l.59) | Warehouse manager adds items | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 103 | TA-02-02-02 | §2.2 (l.60) | Edit item data **per permissions** | **OUT_OF_SCOPE** | — | matrix: BLOCKED BY CHANGE REQUEST | CR-AUTH-01 (prior OUT_OF_SCOPE set) |
| 104 | TA-02-02-03 | §2.2 (l.61) | Receive goods | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 105 | TA-02-02-04 | §2.2 (l.62) | Add stock | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 106 | TA-02-02-05 | §2.2 (l.63) | Issue stock | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 107 | TA-02-02-06 | §2.2 (l.64) | Transfer goods between warehouses | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 108 | TA-02-02-07 | §2.2 (l.65) | Perform stocktaking | **PARTIAL** | P2 | pb-p02 (CASE1 final 90 = expected), CASE2 | AM-32 fixed (variance at count). Lines with no baseline still skipped while the session is 'applied' (design choice pending); role not enforced |
| 109 | TA-02-02-08 | §2.2 (l.66) | Monitor stock balances | **PASS** | — | pb-p01 (balances A22/B5; signed Σ = 22; opening 0), q03 TA-11-04f (294) | Stored balances equal ledger replay; warehouse totals reconcile |
| 110 | TA-02-02-09 | §2.2 (l.67) | Monitor shortage and stagnant items | **PARTIAL** | P2 | pb-p11 (dashboard 0 / low-stock 2 rows / hub 1) | AM-37: three shortage counts on the same data; per-warehouse vs company rule = CD-07 |
| 111 | TA-02-02-10 | §2.2 (l.68) | Monitor stock movement | **PARTIAL** | P2 | pb-p01 (ledger fixed), q03 TA-11-04e/back-dated (Feb movements 0 vs 7) | AM-08/NEW-B02 fixed. Movements carry posting time only: back-dated sales/returns appear on the posting day (NEW-BLB-01) |
| 119 | TA-12-03 | Dashboard (l.444) | Inventory value KPI | **PASS** | — | q03 TA-12-03 (170,300 = hub), pb-p03 (1,856,920; null when FX missing) | AM-05 fixed |
| 120 | TA-12-09 | Dashboard (l.450) | Shortage items widget | **PARTIAL** | P2 | pb-p11 | AM-37 divergence remains (CD-07 for the rule itself) |
| 121 | TA-09-03-02 | §9.3 (l.346) | Return items to inventory according to approved condition | **PARTIAL** | P2 | q01 TA-09-03-03 (damaged not restocked) | Sellable restock correct; damaged/quarantine handling = CD-06 (not counted BLOCKED to keep the prior row rule) |
| 122 | TA-09-03-03 | §9.3 (l.347) | Update stock quantity on return | **PASS** | — | q01 TA-09-03-01/03 (97; idempotent; over-return refused) |  |
| 123 | TA-02-05-01 | 2.5 | Create purchase orders | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 124 | TA-02-05-02 | 2.5 | Manage suppliers | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 125 | TA-02-05-03 | 2.5 | Record import operations | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 126 | TA-02-05-04 | 2.5 | Track shipments | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 127 | TA-02-05-05 | 2.5 | Record container data | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 128 | TA-02-05-06 | 2.5 | Record freight/insurance/customs/expenses | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 129 | TA-02-05-07 | 2.5 | Allocate import costs to items | **PARTIAL** | P1 | BL-A AM-14 (not re-tested here) | Allocation defects AM-14/AM-33 (basis = DEC-TA2-COST-01) + role not enforced |
| 130 | TA-02-05-08 | 2.5 | Track shipment status | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 179 | TA-10-04-01 (balances) | 10.4 | Supplier balances | **PARTIAL** | P1 | q03 TA-10-04-01 (80), q02 AM-15 | Normal flows correct; unlinked 1000 vs 60 payable accepted and a second linked 60 accepted (double payment), AM-15 / CD-03 |
| 182 | TA-10-04-02 | 10.4 | Debt aging | **PARTIAL** | P1 | q02 AM-15 (AP aging rows [] while invoice shows 60 open) | Aging absorbs unlinked excess; invoice open amount disagrees (AM-15) |
| 183 | TA-10-04-03 | 10.4 | Statements | **PASS** | — | q03 TA-11-05b (200/120/80), q02 statement lines | Statement lists every posted document correctly |
| 184 | TA-02-03-01 | §2.3 | Sales: manage customers | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 185 | TA-02-03-02 | §2.3 | Sales: create quotations | **PARTIAL** | P2 | q01 AM-38 PASS, AM-39 FAIL | Numbering fixed; duplicate quote lines accepted then conversion throws; re-convert returns the cancelled invoice |
| 186 | TA-02-03-03 | §2.3 | Sales: issue sales invoices | **PARTIAL** | P2 | q01 BL-A NEW-02 / AM-34, pa-p01 | Posting/cancel guards correct; wrong-currency funding fallback leaves an orphan draft receipt |
| 187 | TA-02-03-04 | §2.3 | Sales: record sales returns | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 189 | TA-02-03-06 | §2.3 | Sales: follow customer balances | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 190 | TA-02-03-07 | §2.3 | Sales: search items & prices | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 191 | TA-02-04-01 | §2.4 | Accounts: record receipts | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 192 | TA-02-04-02 | §2.4 | Accounts: record payments | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 193 | TA-02-04-03 | §2.4 | Accounts: manage cashbox | **PARTIAL** | P2 | q02 TA-02-04-03, NEW-T01, AM-41 | Edit/deactivate now exist; deactivating a funded cashbox drops its balance from liquidity; 500-movement cap; role not enforced |
| 194 | TA-02-04-04 | §2.4 | Accounts: manage bank accounts | **PARTIAL** | P2 | q02 TA-10-02-01 | Edit/deactivate exist; same 500 cap; role not enforced |
| 195 | TA-02-04-05 | §2.4 | Accounts: follow customer balances | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 196 | TA-02-04-06 | §2.4 | Accounts: follow supplier balances | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 197 | TA-02-04-07 | §2.4 | Accounts: issue account statements | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 198 | TA-02-04-08 | §2.4 | Accounts: follow debt aging | **PARTIAL** | P1 | pa-p01 AM-16 | Aging ≠ balance when a cash invoice's settlement is voided; due dates CD-04; role not enforced |
| 199 | TA-02-04-09 | §2.4 | Accounts: extract financial reports | **PARTIAL** | P2 | q04 (persona gating: stores accept the mutation under readonly/warehouse_employee/sales personas) | Function works (see functional rows); role restriction not enforced anywhere: persona = nav visibility + cost masking only. Server RBAC = CR-AUTH-01 |
| 200 | TA-08-01 | §8 | Integrated profile per customer | **PARTIAL** | P3 | q01 TA-08-* | Profile complete except the operations log (TA-08-05.b) |
| 201 | TA-08-02.a | §8 data | Name | **PASS** | — | q06 |  |
| 202 | TA-08-02.b | §8 data | Phone | **PASS** | — | q06 |  |
| 203 | TA-08-02.c | §8 data | Address | **PASS** | — | q06 |  |
| 204 | TA-08-02.d | §8 data | Tax number — optional | **PASS** | — | q06 |  |
| 205 | TA-08-02.e | §8 data | Other basic data | **PASS** | — | q06 TA-08-02.e, DI-N2 | Seed scalars (12,500/8,000) exist on the record but no balance view uses them; derived AR = 0 |
| 206 | TA-08-03.a | §8 record | Purchases (what the customer bought) | **PASS** | — | q01 TA-08-03.a | Purchased items with qty/returned/net now on the profile |
| 207 | TA-08-03.b | §8 record | Invoices | **PASS** | — | q01 TA-08-03.b |  |
| 208 | TA-08-03.c | §8 record | Payments | **PASS** | — | q01 TA-08-03.c | Voided receipt excluded; cancel requires voiding receipts first |
| 209 | TA-08-03.d | §8 record | Returns | **PASS** | — | q01 TA-08-03.d (credit 50) |  |
| 210 | TA-08-04.a | §8 record | Amount due | **PASS** | — | q01 TA-08-04.a (USD 20 / EGP 970), q03 (76.67) | Customer-level amount due correct per currency (invoice-level B5 is tracked on TA-09-02-02) |
| 211 | TA-08-04.b | §8 record | Last transaction | **PASS** | — | q01 TA-08-04.b (2026-02-07) |  |
| 212 | TA-08-05.a | §8 record | Account statement | **PASS** | — | q03 TA-11-05a (150 / 73.33 / 76.67) |  |
| 213 | TA-08-05.b | §8 record | Operations log | **PARTIAL** | P3 | code: customer-details-view.tsx:1139 | Operations log shows only customer master events, not the customer's documents |
| 214 | TA-09-00 | §9 | Full sales cycle | **PARTIAL** | P1 | q01, q03 | Cycle wired end-to-end; open AM-34, AM-39, B5 |
| 215 | TA-09-01-01 | §9.1 | Create quotation | **PASS** | — | q01 TA-09-01-01, AM-38 | Create + numbering (max+1) + conversion total verified |
| 216 | TA-09-01-02.a | §9.1 | Add items, quantities, prices | **PARTIAL** | P2 | q01 AM-39 | Duplicate item lines accepted on quotations |
| 217 | TA-09-01-02.b | §9.1 | Calculate totals | **PARTIAL** | P3 | q01 TA-09-01-02.b (245.5), pa-p06 AM-59 (0.30000000000000004) | Totals correct; unrounded float storage; tax = CD-09 |
| 218 | TA-09-01-03 | §9.1 | Generate PDF | **PARTIAL** | P3 | code: document-print.ts:openDocumentPdf | 'PDF' downloads an .html file; quotation-pdf.ts PDF builder has no UI caller |
| 219 | TA-09-01-04 | §9.1 | Send quotation via WhatsApp | **OUT_OF_SCOPE** | — | matrix BLOCKED BY CR | CR-MSG-01 |
| 220 | TA-09-01-05 | §9.1 | Send quotation via email | **OUT_OF_SCOPE** | — | matrix BLOCKED BY CR | CR-MSG-01 |
| 221 | TA-09-02-01 | §9.2 | Cash sale | **PARTIAL** | P2 | q01 TA-09-02-01 (+40), pa-p01 AM-34 | Works with a matching cashbox; wrong-currency fallback → generic error + orphan draft |
| 222 | TA-09-02-02 | §9.2 | Credit sale | **PARTIAL** | P1 | q01 TA-09-02-02 (25.3), q01 B5/BP-02 (invoice open 20 vs AR 0) | Credit AR correct; invoice open amount ignores unlinked receipts (double collection risk) |
| 223 | TA-09-02-03 | §9.2 | Bank transfer sale | **PARTIAL** | P2 | q01 TA-09-02-03 (+60), BL-A NEW-02 | USD sale with only an EGP bank → currency-mismatch + orphan draft RCT |
| 224 | TA-09-02-04 | §9.2 | Invoice contains customer, items, qty, prices, totals per system settings | **PARTIAL** | P3 | q01 (25.3 exact; AR 25.299999999999997), pa-p06 | Discount > line now refused; float noise in sums (AM-59); tax/settings = CD-09 |
| 225 | TA-09-03-01 | §9.3 | Register return | **PASS** | — | q01 TA-09-03-01 | Eligibility, over-return refusal, idempotent post |
| 226 | TA-09-03-02 | §9.3 | Return items to stock per approved condition | **PARTIAL** | P2 | q01 | Damaged returns not recorded in any stock location (CD-06) |
| 227 | TA-09-03-03 | §9.3 | Update stock quantity | **PASS** | — | q01 TA-09-03-03 |  |
| 228 | TA-09-03-04 | §9.3 | Update customer account | **PASS** | — | q01 TA-09-03-04 (AR 45; surplus 5) |  |
| 229 | TA-09-03-05 | §9.3 | Record financial effect of return | **BLOCKED** | — | q01 TA-09-03-05 (cash unchanged) | Cash refund policy CD-05 (prior BLOCKED set) |
| 230 | TA-10-01-01 | §10.1 | Daily cash movement | **PARTIAL** | P2 | q02/q03 AM-41 (movement at 2026-12-12 vs doc 2026-02-16) | Daily cash movement is dated by posting time, not voucher date |
| 231 | TA-10-01-02.a | §10.1 | Cash receipts | **PASS** | — | pa-p01 CALC-2, q02 |  |
| 232 | TA-10-01-02.b | §10.1 | Cash payments | **PASS** | — | q02 TA-10-01-02.b, pa-p05 CALC-13 |  |
| 233 | TA-10-01-03.a | §10.1 | Current balance | **PASS** | — | q02 TA-10-01-03.a (5500) |  |
| 234 | TA-10-01-03.b | §10.1 | Cashbox statement | **FAIL** | P2 | q02 AM-41 (506 → 500; statement opening 10005 derived) | 500-movement cap loses history |
| 235 | TA-10-02-01 | §10.2 | Manage bank accounts | **PARTIAL** | P3 | q02 TA-10-02-01, NEW-T01 | Create/edit/deactivate exist; deactivation of a funded account not guarded |
| 236 | TA-10-02-02.a | §10.2 | Record bank movements | **PARTIAL** | P3 | q02 info | Only receipt/payment/transfer movements; no manual bank charge/interest |
| 237 | TA-10-02-02.b | §10.2 | Track balances | **PASS** | — | q02 TA-10-02-02.b, pa-p05 |  |
| 238 | TA-10-02-03.a | §10.2 | Bank transfers | **PASS** | — | q02 TA-10-02-03.a (749.25/250.75; cross-currency refused) |  |
| 239 | TA-10-02-03.b | §10.2 | Bank statements | **FAIL** | P2 | code bank-accounts-store.ts:338 slice(0,500); same as q02 AM-41 | 500 cap on bank history |
| 240 | TA-10-03-01.a | §10.3 | Customer balances | **PASS** | — | q03 TA-10-03-01.a, q01 | Per-currency customer balances agree across customer-ar, finance-balances, statements |
| 241 | TA-10-03-01.b | §10.3 | Payments (customer) | **PASS** | — | pa-p01 CALC-2/CALC-3 |  |
| 242 | TA-10-03-01.c | §10.3 | Amounts due | **PARTIAL** | P1 | pa-p01 AM-16 (aging 100 vs balance 150) | Aging covers credit invoices only |
| 243 | TA-10-03-02 | §10.3 | Debt aging | **PARTIAL** | P1 | pa-p01 AM-16 (d1_30 one day after issue) | No due dates (CD-04) + cash-invoice gap |
| 244 | TA-10-03-03 | §10.3 | Customer statements | **PASS** | — | q03 TA-11-05a | Opening/closing/running balance present |
| 299 | TA-11-01a | §11 sales | Daily | **PARTIAL** | P2 | q03 TA-11-01a-d PASS; pb-p08 NEW-B03 (full return leaves −400 EGP) | Period totals reconcile in USD and EGP; returns converted at return-date FX (NEW-B03) |
| 300 | TA-11-01b | §11 sales | Weekly | **PARTIAL** | P2 | q03 TA-11-01a-d PASS; pb-p08 NEW-B03 (full return leaves −400 EGP) | Period totals reconcile in USD and EGP; returns converted at return-date FX (NEW-B03) |
| 301 | TA-11-01c | §11 sales | Monthly | **PARTIAL** | P2 | q03 TA-11-01a-d PASS; pb-p08 NEW-B03 (full return leaves −400 EGP) | Period totals reconcile in USD and EGP; returns converted at return-date FX (NEW-B03) |
| 302 | TA-11-01d | §11 sales | Yearly | **PARTIAL** | P2 | q03 TA-11-01a-d PASS; pb-p08 NEW-B03 (full return leaves −400 EGP) | Period totals reconcile in USD and EGP; returns converted at return-date FX (NEW-B03) |
| 303 | TA-11-02a | §11 sales | By customer | **PARTIAL** | P2 | q03 TA-11-02a PASS; NEW-B03 | Currency mixing fixed; return FX defect applies |
| 304 | TA-11-02b | §11 sales | By item | **PARTIAL** | P2 | q03 TA-11-02b PASS; NEW-B03 |  |
| 306 | TA-11-03a | §11 profit | Total sales | **PARTIAL** | P2 | q03 TA-11-03a PASS; NEW-B03 |  |
| 307 | TA-11-03b | §11 profit | Total COGS | **BLOCKED** | — | q03 TA-11-03b (100 = catalog estimate) | Cost basis DEC-TA2-COST-01 (prior BLOCKED set) |
| 308 | TA-11-03c | §11 profit | Gross profit | **PARTIAL** | P2 | q03 TA-11-03c PASS; pb-p08 NEW-B04 (EGP cost ignored), NEW-B03 | By-item now single-currency; EGP-cost items treated as uncosted |
| 309 | TA-11-03d | §11 profit | Net profit per recorded data | **FAIL** | P2 | q03 info net = {available:false, reason:no_expense_ledger} | Net profit not computed; honestly labelled |
| 310 | TA-11-04a | §11 inventory | Current inventory value | **PASS** | — | q03 TA-11-04a (170,300 EGP / 3,406 USD), pb-p03 |  |
| 311 | TA-11-04b | §11 inventory | Shortage items | **PARTIAL** | P2 | q03 PASS single-warehouse; pb-p11 AM-37 | Rule divergence across screens (CD-07) |
| 312 | TA-11-04c | §11 inventory | Slow-moving | **PASS** | — | q03b TA-11-04c | Slow/active/no-history classification correct (30-day default threshold = CD-07) |
| 313 | TA-11-04d | §11 inventory | Fast-moving | **FAIL** | P3 | q03 TA-11-04d/AM-59 (5 vs 3) | Fast-moving counts issues of a cancelled invoice |
| 314 | TA-11-04e | §11 inventory | Stock movement | **PARTIAL** | P2 | q03 ledger PASS; q03 back-dated FAIL | Ledger signed and consistent; dated by posting time (NEW-BLB-01), UTC day (BP-04) |
| 315 | TA-11-04f | §11 inventory | Warehouse balances | **PASS** | — | q03 TA-11-04f |  |
| 316 | TA-11-05a | §11 financial | Customer statement | **PASS** | — | q03 TA-11-05a |  |
| 317 | TA-11-05b | §11 financial | Supplier statement | **PASS** | — | q03 TA-11-05b |  |
| 318 | TA-11-05c | §11 financial | Cash movement | **PARTIAL** | P2 | q03 TA-11-05c PASS; AM-41 | Ledger sums right; posting-time dating + 500 cap |
| 319 | TA-11-05d | §11 financial | Bank movement | **PARTIAL** | P2 | q03 TA-11-05d PASS; AM-41 | Same |
| 320 | TA-11-05e | §11 financial | Aging | **PARTIAL** | P1 | q03 TA-11-05e PASS; pa-p01 AM-16; q02 AM-15 | AR aging gap for voided cash settlement; AP aging absorbs unlinked excess |
| 321 | TA-12-00 | §12 | Main dashboard of KPIs per user permissions | **FAIL** | P2 | code dashboard-metrics.ts (no persona input) | No permission scoping of KPIs; 5 annex KPIs absent (AM-18) |
| 322 | TA-12-01 | §12 | Total sales | **PARTIAL** | P2 | q03 TA-12-01 (10,508.33) PASS; q03b no-FX (1,940 partial, no flag); NEW-B03 |  |
| 324 | TA-12-03 | §12 | Stock value | **PASS** | — | q03 TA-12-03, pb-p03 | AM-05 fixed |
| 327 | TA-12-06 | §12 | Cash movement | **PARTIAL** | P2 | q03 liquidity 50,940 PASS; q03b no-FX 1,940; q02 NEW-T01 | Silent partial when FX missing; inactive account balances dropped |
| 328 | TA-12-07 | §12 | Bank movement | **PARTIAL** | P2 | q03, q03b | Same |
| 329 | TA-12-08 | §12 | Profits | **PARTIAL** | P1 | q03 5,658.33 PASS; q03b AM-17 (trend profit 1,940 = sales − purchases), AM-62, no-FX GP 1,940 with zero cost; pb-p08 NEW-B04/AM-28 |  |
| 330 | TA-12-09 | §12 | Shortage items | **PARTIAL** | P2 | q03 PASS; pb-p11 | AM-37 |
| 332 | TA-12-11 | §12 | Recent operations | **PARTIAL** | P3 | code recent-operations-card.tsx | Only sales/purchase invoices; no receipts, payments, stock ops, returns |
| 334 | TA-12-13 | §12 | Period filter recomputes metrics | **PARTIAL** | P3 | q03b TA-12-13 (trend 11,640 / distribution 11,640 vs KPI 10,508.33) | KPIs recompute; trend and category donut ignore returns; trend ignores the range start |
| 335 | TA-34-01 | §34 | Audit log of sensitive ops | **PARTIAL** | P1 | q04 TA-34-* | Item edits, catalog price edits, PI void not logged; 500 cap; fixed actor |
| 336 | TA-34-02.01 | §34 | Add record | **PARTIAL** | P1 | q04 TA-34-* / AM-21 (600 → 500) | Logged; subject to AM-21 500 cap and fixed demo actor |
| 337 | TA-34-02.02 | §34 | Edit record | **PARTIAL** | P1 | q04 TA-34-* / AM-21 (600 → 500) | Customer/invoice edits logged without old/new; item edit not logged |
| 338 | TA-34-02.03 | §34 | Delete record | **PARTIAL** | P1 | q04 TA-34-* / AM-21 (600 → 500) | Item delete logged; supplier delete via supplier-audit; AM-21 cap |
| 339 | TA-34-02.04 | §34 | Add/edit item | **FAIL** | P1 | q04 TA-34-02.04 (0 rows) | updateItem writes no global audit row |
| 340 | TA-34-02.05 | §34 | Edit item price | **FAIL** | P1 | q04 TA-34-02.05 (0 rows) | Catalog cost/sell edits not logged |
| 341 | TA-34-02.06 | §34 | Change FX rate | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged with before/after; AM-21 cap |
| 342 | TA-34-02.07 | §34 | Reprice items | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Apply logged (code); FX-save catalog sync not logged; AM-21 |
| 343 | TA-34-02.08 | §34 | Bulk price update | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Apply logged (code); AM-21 |
| 344 | TA-34-02.09 | §34 | Issue stock | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged; AM-21 |
| 345 | TA-34-02.10 | §34 | Add stock | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged; AM-21 |
| 346 | TA-34-02.11 | §34 | Transfer stock | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged; AM-21 |
| 347 | TA-34-02.12 | §34 | Adjust stock quantities | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Via receive/issue/stocktaking events; AM-21 |
| 348 | TA-34-02.13 | §34 | Create invoice | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged; AM-21 |
| 349 | TA-34-02.14 | §34 | Edit invoice | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged without old/new values; AM-21 |
| 350 | TA-34-02.15 | §34 | Cancel invoice | **FAIL** | P2 | q04 TA-34-02.15 void PI (0 rows) | Sales cancel logged; purchase-invoice void not logged |
| 351 | TA-34-02.16 | §34 | Record payment | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged; AM-21 |
| 352 | TA-34-02.17 | §34 | Edit customer data | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged without old/new; AM-21 |
| 353 | TA-34-02.18 | §34 | Edit supplier data | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Not in global activity; appears in /audit-log via supplier-audit merge; AM-21 |
| 354 | TA-34-02.19 | §34 | Change permissions | **OUT_OF_SCOPE** | — | matrix BLOCKED BY CR; q04 shows persona switch not logged | Real permission model = CR-AUTH-01 |
| 355 | TA-34-02.20 | §34 | Change system settings | **PARTIAL** | P2 | q04 TA-34-* / AM-21 (600 → 500) | Logged with before/after; AM-21 |
| 365 | TA-34-04 | §34 | Management review who/when/what | **PARTIAL** | P1 | q04 TA-34-* / AM-21 (600 → 500) | Review hub exists; actor fixed; 500 cap |
| 366 | TA-HW-01 | Hardware | Barcode scanner | **OUT_OF_SCOPE** | — | matrix BLOCKED BY CR | CR-HW-01 |
| 367 | TA-HW-02 | Hardware | Invoice printer | **OUT_OF_SCOPE** | — | matrix BLOCKED BY CR | CR-HW-01 |
| 368 | TA-HW-03 | Hardware | Barcode printer | **OUT_OF_SCOPE** | — | matrix BLOCKED BY CR | CR-HW-01 |
| 369 | TA-BK-01 | Backup | Automatic daily backups | **OUT_OF_SCOPE** | — | matrix BLOCKED BY CR | CR-BK-01 |
| 371 | TA-BK-03 | Backup | Restore capability | **PARTIAL** | P2 | q04 TA-BK-03 (garbage payload accepted) | Restore is now all-or-nothing with rollback; validation is shape-only and restore merges (keys absent from the backup survive) |
| 374 | TA-LANG-01 | Languages | Arabic | **PASS** | — | q04 TA-LANG-01 (AR 12-hour ص/م); tsc typed EN/AR dictionaries (Record<Key,string>) | BL aspect only; UI coverage belongs to the UI workstream |
| 375 | TA-LANG-02 | Languages | English | **PASS** | — | q04 TA-LANG-02 (EN 12-hour) |  |
## 3. Status of prior defects in this domain

Sources: `RE_AUDIT_2026-12-12/BUSINESS_LOGIC_RE_AUDIT.md`, `evidence/BL-A-findings.md` (sales/AR/AP/treasury parts), `evidence/BL-B-findings.md` (reports/dashboard/fiscal/partners parts). The prior BL-A and BL-B probes were re-run unchanged against this snapshot (`prior-probes-rerun/`): BL-A p01 49/58, p02 36/45, p03 21/27, p05 6/14, p06 1/3 (p01 "AM-61 refused" counts as FAIL only because the old probe expected a literal `throw:*`; the store now throws `unsupported-party`, which is the fix).

| ID | Status | Sev now | Evidence (expected → actual) |
|---|---|---|---|
| AM-02 cancel after return | FIXED_AND_VERIFIED (refusal; policy CD-01) | closed | pa-p01: refused `cancel-has-returns`, stock 97 unchanged |
| AM-03 cancel with receipts | FIXED_AND_VERIFIED (refusal; CD-01) | closed | pa-p01: refused; after void, cancel works, stock 100 |
| AM-04 USD+EGP added raw | STILL_OPEN (screens fixed, library not) | P3 | q03: every report/hub path converts (by customer 126.67/90 USD; by item 46.67/130/40). pa-p03: `buildProfitByItem` 4,850, `buildProfitByCustomer` 4,950 / 99.39 %, `finance-balances.invoicedTotal` 4,950, supplier master 4,950 |
| AM-05 dashboard inventory value | **FIXED_AND_VERIFIED** | closed | q03: KPI 170,300 = hub 170,300 = hand; pb-p03: 1,856,920 = hand; no FX → null (was 3,000) |
| AM-07 FY close as of closing date | **FIXED_AND_VERIFIED** for date validation and inventory as-of; money as-of STILL_OPEN | P2 residual | pb-p05: FY2099 refused `closing-date-future`, 2020-05-05 refused `closing-date-outside-year`, FY2025 snapshot qty 0. q05: cash in FY2025 snapshot 700 (receipt dated 2026-03-01; expected 0), status `partial` (honest flag). Hard-close controls = DEC-TA2-FY-CLOSE |
| AM-08 / BL-B NEW-02 ledger signs | **FIXED_AND_VERIFIED** | closed | pb-p01: Σ signed = 22 = balance; opening 0; hub in/out 41/14; GR reversal = decrease |
| AM-15 supplier payments uncapped | STILL_OPEN (forbid vs advance = CD-03; double pay is a defect either way) | P1 | q02: unlinked 1,000 vs 60 payable accepted; second linked 60 accepted; AP aging rows [] while invoice open 60 |
| AM-16 aging ≠ balance | STILL_OPEN (due dates CD-04) | P1 | pa-p01: aging 100 vs balance 150 (voided cash settlement); credit invoice `d1_30` the day after issue |
| AM-17 several profit formulas | STILL_OPEN | P1 | q03b: dashboard trend "profit" Feb = 1,940 (sales 11,640 − purchases 9,700) vs GP 5,658.33; pb-p08b legacy 100 % margin |
| AM-18 dashboard KPIs missing / unscoped | STILL_OPEN | P1 | q03: 6 KPIs (liquidity, sales, inventory, GP, shipments, shortages); no persona input |
| AM-19 FX fallbacks | STILL_OPEN (KPIs improved) | P1 | q03b with no rate: total sales 1,940 and liquidity 1,940 shown as silent partial values; GP 1,940 (USD costs treated as 0); trend sales 2,140 = 1,940 EGP + 200 USD raw |
| AM-21 audit coverage / cap / actor | STILL_OPEN | P1 | q04: item edit 0 rows, catalog price edit 0 rows, PI void 0 rows, supplier edit 0 global rows; 600 events → 500 kept; actor always `user-ahmed-azzam` |
| AM-22 approvals (SoD) | STILL_OPEN | P1 | q05: requester approves own request (status approved, approver = requester) |
| AM-23 cost visibility | STILL_OPEN | P1 | pb-p09: sales persona items CSV still has costUsd/costEgp; q04: sales persona self-grants item_cost → true |
| AM-24 distribution rounding | **FIXED_AND_VERIFIED** | closed (default method = DEC-TA2-PIC-OWN, BLOCKED) | pb-p06: 100,000 → allocated 100,000, leak 0 |
| AM-26 cash-flow opening as inflow | STILL_OPEN | P1 | q02/pb-p07: opening 0, inflows 50,000 (expected opening 50,000, inflow 0); formulaOk always true |
| AM-27 FY openings / codes | **FIXED_AND_VERIFIED** | closed | q05: `code-taken` (case-insensitive); pb-p05: opening exists for a year created after the close |
| AM-28 unknown cost → 100 % | STILL_OPEN (profit hub correct) | P1 | pb-p08b: legacy totals margin 100 %; pb-p08: dashboard GP 2,140 counts no-cost and EGP-cost lines at 0 |
| AM-32 stocktake after sale | **FIXED_AND_VERIFIED** (decision "variance at count") | closed | pb-p02: final 90 (expected 90). No-baseline lines still skipped while session = applied (open design choice) |
| AM-34 orphan draft receipt | STILL_OPEN | P2 | pa-p01 (cash leg) and q01 (bank leg): `currency-mismatch`, draft RCT left |
| AM-35 supplier cached totals | STILL_OPEN | P3 | pa-p02: master purchases 0 / balance −100 after retry |
| AM-37 shortage rule | STILL_OPEN (rule = CD-07) | P2 | pb-p11: dashboard 0 / low-stock 2 rows / hub low 1 on the same data |
| AM-38 numbering | **FIXED_AND_VERIFIED** | closed | q01, pa-p05: QT-2026-0002 / -0003 after delete |
| AM-39 quotation duplicates / re-conversion | STILL_OPEN | P2 | q01: duplicate lines accepted; re-convert returns the cancelled invoice |
| AM-41 treasury cap / dating | STILL_OPEN | P2 | q02: 506 → 500, statement opening derived 10,005; voucher 2026-03-01 dated 2026-12-12 |
| AM-57 fiscal / partner validation | STILL_OPEN | P3 | q05: FY 2031-13-45 accepted; pb-p06: ownership {150, −50} and unknown partner accepted |
| AM-59 rounding / fast-moving | STILL_OPEN | P3 | pa-p06: 0.30000000000000004; q03: fast-moving item A 5 (expected 3, cancelled invoice counted) |
| AM-61 wrong-party voucher | **FIXED_AND_VERIFIED** (party guard) | closed | q02: `unsupported-party` both ways. Supplier bank currency / IBAN validation (pa-p05) is supplier-master scope, still open |
| AM-62 KPI vs card | STILL_OPEN | P3 | q03: GP sparkline === sales sparkline; pb-p12: shipments KPI 2 vs card 1 |
| BL-A NEW-01 PI void | **FIXED_AND_VERIFIED** | closed | pa-p02: refused void leaves cash 830 and outstanding 30 |
| BL-A NEW-02 funding fallback | STILL_OPEN | P2 | q01: USD bank sale with only an EGP bank → `currency-mismatch` (expected `settlement-funding-missing`) |
| BL-A NEW-03 / BL-B NEW-06 USD distribution | STILL_OPEN (latent; UI forces EGP) | P3 | pa-p03: 500 (expected 24,250); pb-p06: 33,433.33 = EGP + raw USD |
| BL-A NEW-04 discount > line | **FIXED_AND_VERIFIED** | closed | pa-p01, q01: `invalid-discount` on invoices and quotations |
| BL-A NEW-05 / BL-B NEW-07 raw-sum library | STILL_OPEN (latent) | P3 | pa-p03 (see AM-04) |
| BL-B NEW-03 return FX | STILL_OPEN | P2 | pb-p08: full return of a $100 sale (FX 48 → 52) leaves net sales −400 EGP, GP −360 (hub and dashboard) |
| BL-B NEW-04 EGP cost ignored | STILL_OPEN | P2 | pb-p08: dashboard GP 2,140; hub treats EGP-cost item as uncosted |
| BL-B NEW-05 partner dialog profit | STILL_OPEN | P2 | pb-p08b: 5,200 EGP "profit" on a 4,800 EGP sale with unknown cost |
| B5 / BP-02 invoice open vs AR | STILL_OPEN | P1 | q01: invoice open 20, customer AR 0 after an unlinked 20 receipt. The correctness note asks for a client decision, but no CD/DEC is registered, so it stays a defect, not BLOCKED |
| BP-03 PI approval at store | STILL_OPEN | P2 | q05: 150,000 EGP PI posts with the 100,000 rule active |
| BP-04 UTC-day dating in inventory hub | STILL_OPEN | P3 | code `inventory-reports-hub.ts:311` `createdAt.slice(0,10)` |
| D-RBAC-05 containers permission | STILL_OPEN | P3 | purchasing persona lacks `import.containers.view` |
| D-RBAC-02 user edit guard | FIXED_AND_VERIFIED | closed | q04 / code: `immutable-demo`, `last-admin` |

No REGRESSED defect was found.

## 4. New defects

| ID | Sev | Defect | Evidence | Code |
|---|---|---|---|---|
| NEW-BLB-01 | P2 | Stock movements store only the posting time (`createdAt`); there is no document date. A back-dated sale, return or receipt shows on the posting day in the inventory movement report, slow/fast-moving and the hub ledger, and the fiscal-close as-of rollback uses the same timestamp, so a December sale posted in January is counted in the wrong year | q03 `TA-11-04e/back-dated`: Feb movements 0 (expected 7) | `inventory-stock-store.ts` `StockMovement` (no doc date); `inventory-reports-hub.ts:311`; `fiscal-close-store.ts:stockBalancesAsOf` |
| NEW-BLB-02 | P2 | A cashbox or bank account holding money can be set inactive; its balance then vanishes from liquidity, finance overview and the fiscal snapshot (they count active accounts only) | q02 `NEW-T01`: cashEgp 5,500 → 0 | `cashboxes-store.ts:updateCashbox`, `bank-accounts-store.ts:updateBankAccount`; `finance-balances.ts:buildFinanceOverviewKpis` |
| NEW-BLB-03 | P3 | Dashboard sales trend and category donut ignore returns, so they disagree with the Total Sales KPI on the same screen (Feb: 11,640 vs 10,508.33); the trend also ignores the range start | q03b `TA-12-13` | `dashboard-sales-trend.ts`, `dashboard-sales-distribution.ts` |
| NEW-BLB-04 | P2 | With no FX rate, dashboard Gross Profit treats USD-costed lines as zero cost (GP 1,940 = the whole EGP revenue), and Total Sales / Liquidity show EGP-only partial values with no "unavailable" state (unlike Inventory Value, which correctly shows null) | q03b `AM-19` KPIs with no FX | `dashboard-metrics.ts:grossProfitEstimateEgp`, `postedSalesEgp`, `liquidityEgp` |

## 5. Annex 02 (CR-ANNEX-02 unsigned — not in the approved denominator)

| Area | Ref | Result | Sev | Evidence | Note |
|---|---|---|---|---|---|
| Fiscal years: create, unique code, current year | TA2-FY | PARTIAL | P3 | q05 `code-taken`; pb-p05 current FY = FY2026 | Impossible dates (2031-13-45, "31/01/2032"/"abc") accepted (AM-57) |
| Closing date validation | TA2-FY close | PASS | — | pb-p05: future and outside-year dates refused; default = year end | |
| Closing snapshot: inventory as of closing date | TA2-FY close | PASS | — | pb-p05 / q05: qty 0 for stock received after the year | NEW-BLB-01 applies to back-dated documents |
| Closing snapshot: cash/bank/AR/AP as of closing date | TA2-FY close | PARTIAL | P2 | q05: cash 700 in a FY2025 snapshot for a 2026-03-01 receipt | Marked `partial` honestly; treasury stores have no as-of query |
| Hard-close controls (year not ended, prior year open) | TA2-FY close | BLOCKED | — | pb-p05: warnings only | DEC-TA2-FY-CLOSE |
| Opening balances carried to next year | TA2-FY open | PARTIAL | P2 | q05: FY2026 opening created; cash 700 (expected 0 as of 2025-12-31) | Values are capture-time balances on a back-dated close |
| Cash-flow statement | TA2-CFM | FAIL | P1 | q02 / pb-p07: opening 0, inflow 50,000 | AM-26; self-check tautological |
| Partners: distribution allocation | TA2-PIC | PASS | — | pb-p06: 100,000 fully allocated; duplicate per FY refused | AM-24 fixed |
| Partners: currency of distributions | TA2-PIC | FAIL | P3 | pb-p06: 33,433.33 = EGP + raw USD | Latent (UI forces EGP) |
| Partners: ownership validation | TA2-PIC | FAIL | P3 | pb-p06: {150, −50}, unknown partner, "not-a-date" accepted | UI partly protects |
| Partners: "company profit" in distribution dialog | TA2-PIC / PFI | FAIL | P2 | pb-p08b: 5,200 EGP on a 4,800 EGP sale with unknown cost | BL-B NEW-05 |
| Partners: ownership default method | TA2-PIC | BLOCKED | — | store default `capital_pro_rata` | DEC-TA2-PIC-OWN |
| Approvals: segregation of duties | TA2-APW | FAIL | P1 | q05: requester approves own request | AM-22 |
| Approvals: PI threshold enforced at store | TA2-APW | FAIL | P2 | q05: 150,000 EGP PI posted | BP-03 (UI gate exists) |
| Approvals: state machine | TA2-APW | PASS | — | pb-p16: approved → rejected refused | |
| Approvals: operation catalog | TA2-APW | BLOCKED | — | 3 illustrative rules | DEC-TA2-APW-OPS |

## 6. Dashboard / report reconciliation (seeded scenario, probe q03 / q03b)

Scenario (all February 2026, FX 48.5; rate 50 from 2026-03-01 = today's rate): SI1 USD credit 150 (gross 155, discount 5); SI2 EGP cash 1,940; SI3 USD 60 posted then cancelled; SI4 USD bank 50; return 1 × A on SI1 = 23.333 USD; receipt 50 linked to SI1; PI 200 USD credit, unlinked payment 120; item F (cost 2, min 5, qty 3). Opening cash 1,000 USD.

| KPI / report total | Hand value | Shown | Result |
|---|---:|---:|---|
| Dashboard Total Sales (Feb, EGP, doc-date FX) | 10,508.33 | 10,508.33 | PASS |
| Sales report EGP net sales | 10,508.33 | 10,508.33 | PASS |
| Sales report USD gross / discounts / invoice net / returns / net | 245 / 5 / 240 / 23.33 / 216.67 | same | PASS |
| Sales report invoice count / cancelled | 3 / 1 | 3 / 1 | PASS |
| Daily series 02-02 / 02-05 / 02-12 / 02-15 | 150 / 40 / 50 / −23.33 | same | PASS |
| Weekly (sum) / monthly Feb / year 2026 | 216.67 / 216.67 / 216.67 | same (W06 190, W07 26.67) | PASS |
| Sales by customer (USD) | 126.67 / 90 | same | PASS |
| Sales by item A / B / C (USD) | 46.67 / 130 / 40 | same | PASS |
| Profit report COGS / GP / margin (USD) | 100 / 116.67 / 53.85 % | same | PASS |
| GP by item A / B / C (USD) | 26.67 / 70 / 20 | same | PASS |
| Dashboard Gross Profit (EGP) = profit report EGP | 5,658.33 | 5,658.33 / 5,658.33 | PASS |
| Dashboard Inventory Value = inventory report (EGP @ 50) | 170,300 | 170,300 / 170,300 | PASS |
| Inventory report value (USD) | 3,406 | 3,406 | PASS |
| Dashboard Liquidity (EGP) | 50,940 | 50,940 | PASS |
| Dashboard Shortages = hub low count = /low-stock rows | 1 | 1 / 1 / 1 | PASS (single warehouse; diverges with two warehouses, AM-37) |
| Customer AR (customer-ar / finance-balances / sales hub / statement index / AR aging) | 76.67 | 76.67 ×5 | PASS |
| Customer statement debit / credit / closing | 150 / 73.33 / 76.67 | same | PASS |
| Supplier AP (balance rows / statement / AP aging d1_30) | 80 | 80 / 80 / 80 | PASS |
| Cash ledger cb-main / bank ledger bank-usd | 930 / 50 | 930 / 50 | PASS |
| Item A ledger Σ signed / opening | 98 / 0 | 98 / 0 | PASS |
| Warehouse balance qty | 294 | 294 | PASS |
| Fast-moving item A issued qty (cancelled invoice excluded) | 3 | 5 | FAIL (AM-59) |
| Feb inventory movements (back-dated docs) | 7 | 0 | FAIL (NEW-BLB-01) |
| Receipt movement date | 2026-02-16 | 2026-12-12 | FAIL (AM-41) |
| Dashboard trend Feb sales (should equal KPI) | 10,508.33 | 11,640 | FAIL (NEW-BLB-03) |
| Dashboard trend Feb "profit" (should equal GP) | 5,658.33 | 1,940 | FAIL (AM-17) |
| Dashboard category donut total Feb | 10,508.33 | 11,640 | FAIL (NEW-BLB-03) |
| GP sparkline differs from sales sparkline | different | identical | FAIL (AM-62) |
| No FX: Total Sales | null or flagged | 1,940 unflagged | FAIL (NEW-BLB-04) |
| No FX: Gross Profit | null | 1,940 (zero cost) | FAIL (NEW-BLB-04) |
| No FX: Inventory Value | null | null | PASS |
| No FX: trend Feb sales | null or EGP only 1,940 | 2,140 (USD as EGP) | FAIL (AM-19) |

## 7. Probes

All in `probes/` (script + `.out`); run from a clone with `npx tsx audit/q/<probe>.ts`. Shared helper `hh.ts`; fixture `src/lib/test-support/finance-fixture.ts`.

| Probe | Covers | Result |
|---|---|---|
| `q01_sales_cycle` | quotations, cash/credit/bank sales, funding fallback, returns, customer profile, B5, AM-16 | 26 / 31 |
| `q02_treasury_ap` | cashbox/bank management, transfers, statements, 500 cap, dating, cash-flow opening, AP payments, AM-15, AM-61 | 16 / 23 |
| `q03_reconciliation` | full dashboard / sales / profit / inventory / AR / AP / treasury reconciliation | 43 / 47 |
| `q03b_dashboard_extras` | trend and donut vs KPI, slow-moving, missing-FX behaviour | 3 / 7 |
| `q04_rbac_audit_backup_lang` | users, persona gating, cost visibility, §34 audit coverage, cap, backup restore, 12-hour formatting, search speed | 18 / 38 |
| `q05_annex02` | FY close as-of money, openings, FY validation, PI approval at store, SoD | 4 / 8 |
| `q06_customer_master` | TA-08-02 fields, seeded scalars | 6 / 6 |
| `prior-probes-rerun/bl-a/*` | BL-A p00–p06 re-run unchanged (import path only) | see §3 |
| `prior-probes-rerun/bl-b/*` | BL-B p00–p17 re-run unchanged (p04-pricing stops at AM-20 `invalid-form`, outside this scope) | see §3 |

`rows.csv` holds one line per row (id, result, severity, evidence, note). Evidence codes: `qNN` = this run's probes; `pa-pNN` / `pb-pNN` = prior BL-A / BL-B probes re-run on this snapshot.
