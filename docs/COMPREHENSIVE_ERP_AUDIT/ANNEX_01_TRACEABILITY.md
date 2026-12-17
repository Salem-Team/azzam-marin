# Annex 01 — Requirement Traceability (Independent Audit)

> **Audit date:** 2026-12-11 · **Baseline:** commit `a25ed08` (Release 0.7.30). Releases `cc3616a` (0.7.31) and `2baad1b` (0.7.32) were committed by another actor **during** the audit — see [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) § Baseline.
> **Contract source:** [`docs/TECHNICAL_ANNEX.md`](../TECHNICAL_ANNEX.md) (Arabic original authoritative; not modified).
> **IDs:** `TA-*` reused from [`docs/REQUIREMENTS_TRACEABILITY.md`](../REQUIREMENTS_TRACEABILITY.md); bullets with no prior ID received `AUD-<area>-NN`.
> **Sortable version:** [MASTER_TRACEABILITY_MATRIX.csv](MASTER_TRACEABILITY_MATRIX.csv) (adds a Browser Evidence column).

## How to read this file

- One row per individual annex bullet (some workstreams group identical-behaviour bullets into one row and state the multiplicity).
- **FE / BL / BP** columns: `Y` = present & correct, `P` = partial, `N` = absent, `D` = present but defective.
- **Final status vocabulary (only these are used):** FULLY IMPLEMENTED · PARTIALLY IMPLEMENTED · NOT IMPLEMENTED · IMPLEMENTED BUT DEFECTIVE · BLOCKED BY CLIENT DECISION · BLOCKED BY CHANGE REQUEST · OUT OF SCOPE · NOT TESTED · NOT APPLICABLE.
- **FULLY IMPLEMENTED** required all six: UI exists, function works, business rules correct, process sequence complete, errors/edge cases handled, meaningful automated test. In a frontend-only build it additionally means *frontend scope only* — browser `localStorage` is never counted as a central database, and sidebar visibility is never counted as authorization.
- Evidence: `Source evidence` = file:line in `src/`; `Test evidence` = test file + test name; probe scripts (tsx against real stores with a Map-backed localStorage stub) are referenced inline. Browser evidence for the sales journeys and dashboard is in [BUSINESS_PROCESS_AUDIT.md](BUSINESS_PROCESS_AUDIT.md).
- Some rows appear in two workstreams (e.g. WS5's acceptance/deliverable rows summarise features audited in depth by WS1–WS4; WS5 marked those `NOT TESTED` from its own vantage point). For an acceptance verdict, use the detailed row in the owning workstream.

## Status summary (all Annex 01 rows, all workstreams)

| Final status | Rows |
|---|---:|
| IMPLEMENTED BUT DEFECTIVE | 115 |
| PARTIALLY IMPLEMENTED | 209 |
| FULLY IMPLEMENTED | 53 |
| NOT IMPLEMENTED | 24 |
| BLOCKED BY CLIENT DECISION | 3 |
| BLOCKED BY CHANGE REQUEST | 29 |
| NOT TESTED | 40 |
| NOT APPLICABLE | 5 |
| **Total** | **478** |

| Workstream | Rows | Fully | Partial | Defective | Not impl. | Blocked CR | Blocked DEC | Not tested | N/A |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| WS1 | 83 | 25 | 35 | 8 | 12 | 0 | 0 | 2 | 1 |
| WS2 | 40 | 3 | 21 | 13 | 0 | 1 | 2 | 0 | 0 |
| WS3 | 61 | 15 | 34 | 11 | 1 | 0 | 0 | 0 | 0 |
| WS4 | 61 | 10 | 27 | 19 | 1 | 2 | 0 | 2 | 0 |
| WS5 | 233 | 0 | 92 | 64 | 10 | 26 | 1 | 36 | 4 |

**Reading the numbers:** no Annex 01 functional area is fully compliant. The FULLY IMPLEMENTED rows are concentrated in master-data fields (item/supplier/customer fields, PO fields, value/quantity/weight allocation maths, goods receipt). Every financial-aggregation area (reports, dashboard, balances, profit) has IMPLEMENTED BUT DEFECTIVE rows driven by the P0 defects in [QA_AND_DEFECT_REGISTER.md](QA_AND_DEFECT_REGISTER.md).

## Contractual items that cannot be accepted in the current architecture

| Annex clause | Status | Dependency |
|---|---|---|
| تسجيل الدخول / Authentication, RBAC, user & role permissions, protection of sensitive operations | NOT IMPLEMENTED (nav visibility only) | CR-AUTH-01 |
| Database, Backend, APIs (Deliverables; Phase 3) | NOT IMPLEMENTED (API routes return 501; `prisma/` is an out-of-scope leftover) | Architecture decision / CR |
| Daily automatic backup, protected backup storage | BLOCKED BY CHANGE REQUEST (browser JSON export/import only, with defects) | CR-BK-01 |
| Barcode scanner, invoice printer, barcode printer | BLOCKED BY CHANGE REQUEST | CR-HW-01 |
| WhatsApp / email quotation sending | BLOCKED BY CHANGE REQUEST (UI honestly says unavailable) | CR-MSG-01 |
| >100,000 items, >20 concurrent users, <2 s search | NOT IMPLEMENTED (100k items ≈ 82.8 MB JSON vs ~5–10 MB browser quota; single-browser storage) | CR-SCALE-01 |
| API Testing, Permissions Testing, Backup & Restore Testing, device integration testing | NOT IMPLEMENTED | Same CRs |

---


## WS1 — Users & roles (§2, Security), Items & search (§3), Marine engines (§4), Cross reference (§32), Performance

_Rows: 83 · NOT IMPLEMENTED: 12 · PARTIALLY IMPLEMENTED: 35 · IMPLEMENTED BUT DEFECTIVE: 8 · FULLY IMPLEMENTED: 25 · NOT TESTED: 2 · NOT APPLICABLE: 1_

Legend for status columns: Y = present/works, P = partial, N = absent. "Role" rows for modules outside WS1 (receipts, invoices, POs…) assess the **role capability** (is the function scoped to that role?) — the underlying module function is audited by other workstreams.

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-RBAC-01 | §2 intro L41 | Integrated users/roles/permissions system using RBAC | Users/RBAC | P (users list + demo persona) | N (no enforcement) | N | N/A | auth.test.ts "denies readonly role from warehouses.write" (unused helper only) | permissions.ts:1-42; demo-persona-store.ts:21-97; sidebar-navigation.tsx:16-22 | Persona is nav-visibility only; any user can switch persona; mutations ungated | CR-AUTH-01 (pending) | NOT IMPLEMENTED |
| TA-02-01-01 | 2.1 | Admin: add users | Settings/Users | Y | P (email uniqueness only; no email format, store accepts empty names) | N (created user cannot log in; no effect on access) | P (UI required-field check only) | none | users-settings-store.ts:174-205; users-settings-workspace.tsx:90-108 | User records are inert — not linked to session/persona/actor | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-01-02 | 2.1 | Admin: edit users | Settings/Users | Y | Defective (D-RBAC-02) | N | P | none | users-settings-store.ts:207-237 | Edit bypasses demo-admin guard | CR-AUTH-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-01-03 | 2.1 | Admin: disable or delete users per permissions | Settings/Users | P (disable toggle; no delete) | P | N (disabled user has no consequence; "per permissions" not enforced) | P | none | users-settings-store.ts:239-264 | Disable is a flag only; no session to revoke | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-01-04 | 2.1 | Admin: create and manage roles | Roles | N (fixed 7 roles in code) | N | N | N/A | none | users-settings-store.ts:266-274 (`ANNEX_USER_ROLES` const) | No role editor | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-02-01-05 | 2.1 | Admin: define permissions | Permissions | N (hard-coded matrix) | N | N | N/A | none | demo-persona-store.ts:21-97; capabilities.ts:34-70 | Two divergent, unused-for-enforcement matrices | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-02-01-06 | 2.1 | Admin: manage system settings | Settings | P (pages exist) | P | N (not restricted to admin) | — | not reviewed in WS1 | src/app/(erp)/settings/* | Any visitor can change settings (no auth) | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-01-07 | 2.1 | Admin: access reports & statistics | Reports | P | role-scoping N | N | — | other WS | navigation.ts reports.* keys | Role scoping = nav only | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-01-08 | 2.1 | Admin: monitor main operations | Audit/Activity | P (/audit-log, client activity) | P (actor always MOCK_USER) | P | — | client-activity-store.test.ts (other WS) | activity-actor.ts:23-32 | Actor not real identity | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-01 | 2.2 | Warehouse mgr: add items | Items | Y | P (D-ITM-01,-02) | role N | Y (UI) | items-store.test.ts "creates an item with stable unique id" | items-store.ts:468-492 | Not role-restricted | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-02 | 2.2 | Warehouse mgr: edit items **per permissions** | Items | Y | Defective (D-ITM-01, D-ITM-04, D-ITM-06) | "per permissions" N | Y (UI) | items-store.test.ts "updates item and preserves qtyOnHand" | items-store.ts:512-543 | Any user may edit | CR-AUTH-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-02-03 | 2.2 | Receive goods | GR | function: other WS | role N | — | — | other WS | persona key purchasing.receipts.view | Role = nav only | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-04 | 2.2 | Add stock | Inventory | other WS | role N | — | — | other WS | canMutateInventory has no callers | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-05 | 2.2 | Issue stock | Inventory | other WS | role N | — | — | other WS | same | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-06 | 2.2 | Transfer between warehouses | Inventory | other WS | role N | — | — | other WS | same | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-07 | 2.2 | Stocktaking | Stocktaking | other WS | role N | — | — | other WS | same | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-08 | 2.2 | Monitor stock balances | Inventory | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-09 | 2.2 | Monitor shortage & slow-moving items | Inventory | other WS (slow-moving code exists in inventory-reports.ts) | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-10 | 2.2 | Monitor stock movements | Inventory | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-01 | 2.3 | Sales: manage customers | Customers | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-02 | 2.3 | Sales: create quotations | Sales | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-03 | 2.3 | Sales: issue invoices | Sales | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-04 | 2.3 | Sales: record returns | Sales | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-05 | 2.3 | Sales: follow sales operations | Sales | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-06 | 2.3 | Sales: follow customer balances | AR | other WS | role N | — | — | other WS | — | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-07 | 2.3 | Sales: search items and prices | Items/Sales | P (topbar search shows sell USD/EGP) | P (invoice/quotation line pickers match code+names only — D-ITM-09) | P | — | global-product-search.test.ts "matches code, names, part, OEM, barcode, manufacturer" | global-product-search.ts:28-53; sales-invoices-directory.tsx:1066; quotations-directory.tsx:691 | No PN/OEM/barcode in sales line pickers | — | PARTIALLY IMPLEMENTED |
| TA-02-04-01..09 | 2.4 | Accounts role: receipts, payments, cashbox, banks, customer/supplier balances, statements, aging, financial reports (9 bullets) | Finance | other WS | role N (persona `accounts` keys exist: demo-persona-store.ts:62-77) | — | — | other WS | — | Role = nav only | CR-AUTH-01 | PARTIALLY IMPLEMENTED (×9) |
| TA-02-05-01..04, 06..08 | 2.5 | Purchasing role: POs, suppliers, imports, shipments, costs, allocation, shipment status (7 bullets) | Purchasing/Import | other WS | role N | — | — | other WS | demo-persona-store.ts:78-93 | — | CR-AUTH-01 | PARTIALLY IMPLEMENTED (×7) |
| TA-02-05-05 | 2.5 | Purchasing role: record container data | Containers | other WS | Role mapping wrong: purchasing persona lacks `import.containers.view` (D-RBAC-05) | — | — | none | demo-persona-store.ts:78-93 vs navigation.ts:205-208 | /containers hidden from purchasing persona | CR-AUTH-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-03-00 | §3 intro | Integrated items & spare-parts module | Items/Spares | Y (separate /items and /spare-parts leaves; spare = overlay on `spare_part` catalog spine) | Defective (D-ITM-03, -04, -05, -07) | P | P | items-store.test.ts; spare-parts-store.test.ts (2 failing) | items-store.ts; spare-parts-store.ts:252-281, 473-531, 770-852 | Items⇄Spares sync is one-way and lossy | — | IMPLEMENTED BUT DEFECTIVE |
| TA-03-01-01 | 3.1 | Item code | Items | Y (auto `ITM-####`, editable) | Y unique (case-insens.) on create & edit at store + UI | Y | Y regex `^ITM-[A-Za-z0-9-]{2,20}$` | items-store.test.ts "rejects duplicate item codes", "isItemCodeTaken respects exceptId on edit" | items-store.ts:210-221, 470, 519; item-validation.ts:52,76-83 | ID (not code) reuse after delete — D-ITM-05 | — | FULLY IMPLEMENTED (code field itself; see D-ITM-05 for record identity) |
| TA-03-01-02 | 3.1 | Arabic name | Items | Y | Y required | Y | Y | items-store.test.ts "requires core fields" | item-validation.ts:72 | — | — | FULLY IMPLEMENTED |
| TA-03-01-03 | 3.1 | English name | Items | Y | Y required | Y | Y | same | item-validation.ts:71 | — | — | FULLY IMPLEMENTED |
| TA-03-01-04 | 3.1 | Manufacturer | Items | Y | Y required | Y | Y | same | item-validation.ts:73 | Free text | — | FULLY IMPLEMENTED |
| TA-03-01-05 | 3.1 | Country of origin | Items | Y (world country select) | Y required | Y | Y | same | item-validation.ts:74 | — | — | FULLY IMPLEMENTED |
| TA-03-01-06 | 3.1 | OEM Number | Items/Spares | Y | P — Items→Spare sync cannot clear (D-ITM-06); no uniqueness (annex silent → AMB-03) | P | N | items-store.test.ts "finds by barcode / part / oem via stored fields" | items-store.ts:333; spare-parts-store.ts:258-262 | — | AMB-03 | PARTIALLY IMPLEMENTED |
| TA-03-01-07 | 3.1 | Part Number | Items/Spares | Y | Defective — spare PN uniqueness bypassable via Items (D-ITM-04); Items allow dup PN while Spares forbid (inconsistent rule) | P | P (spares only) | spare-parts-store.test.ts "rejects duplicate part numbers case-insensitively" | spare-parts-store.ts:283-294, 478, 777; items-store.ts:334 | — | AMB-03 | IMPLEMENTED BUT DEFECTIVE |
| TA-03-01-08 | 3.1 | Linked engine type | Items | Y (free-text `relatedEngineType`) | P (not linked to engine records; spare↔engine linkage is a separate mechanism) | P | N | items-store.test.ts "persists relatedEngineType…" | item-validation.ts:34; items-store.ts:335 | Free text, no referential link | AMB-04 | PARTIALLY IMPLEMENTED |
| TA-03-01-09 | 3.1 | Item image | Items | Y (wizard + details; IndexedDB blob) | Y (type png/jpeg/webp, ≤2 MB) | P (image not in browser backup; browser-local only) | Y | item-images.test.ts (4 tests: empty/oversize/type/accept) | item-images.ts:6-17, 102; item-create-drawer.tsx:316-366 | Not included in `browser-backup.ts` (no image refs); single device | — | PARTIALLY IMPLEMENTED |
| TA-03-01-10 | 3.1 | Unit of measure | Items | Y | Y required | Y | Y | items-store.test.ts "requires core fields" | item-validation.ts:87 | — | — | FULLY IMPLEMENTED |
| TA-03-01-11 | 3.1 | Minimum stock | Items | Y | Y (required, ≥0 in UI; store clamps negative to 0) | Y (low-stock uses it) | Y | items-store.test.ts | item-validation.ts:90-96; items-store.ts:321 | — | — | FULLY IMPLEMENTED |
| TA-03-01-12 | 3.1 | Cost price | Items | Y (USD + optional EGP) | P — store accepts negative (UI blocks); spare edit recomputes costUsd from EGP | P | P (UI only) | items-store.test.ts "rejects negative pricing numbers" (validator only) | item-validation.ts:99-118; items-store.ts:308-314 | Store has no guard (probe P12) | DEC-TA2-* n/a | PARTIALLY IMPLEMENTED |
| TA-03-01-13 | 3.1 | Selling price | Items/Spares | Y | Defective — spare edit leaves stale sellUsd (D-ITM-07); empty price saves as 0 | P | P | items-store.test.ts "records local price history when pricing changes" | spare-parts-store.ts:327-332 | — | — | IMPLEMENTED BUT DEFECTIVE |
| TA-03-01-14 | 3.1 | Item status | Items | Y (active/inactive/discontinued, bulk) | Y | Y | Y | items-store.test.ts "deactivates without erasing master data", "bulk status updates only selected ids" | items-store.ts:556-582, 660-695 | Not role-gated | — | FULLY IMPLEMENTED |
| TA-03-02-01 | 3.2 | Search by item name | Items | Y (directory + topbar) | Y (EN+AR substring) | Y | — | catalog-query.items.test.ts; global-product-search.test.ts | catalog-query.ts:278-292 | Client-side scan | — | FULLY IMPLEMENTED |
| TA-03-02-02 | 3.2 | Search by item code | Items | Y | Y | Y | — | same | catalog-query.ts:280 | — | — | FULLY IMPLEMENTED |
| TA-03-02-03 | 3.2 | Search by Part Number | Items/Spares | Y | Y | P (not in sales line pickers) | — | same | catalog-query.ts:286 | — | — | FULLY IMPLEMENTED |
| TA-03-02-04 | 3.2 | Search by OEM Number | Items/Spares | Y | Y | P (not in sales line pickers) | — | same | catalog-query.ts:285 | Cross-reference codes not searched by topbar (P14) | — | FULLY IMPLEMENTED |
| TA-03-02-05 | 3.2 | Search by Serial Number | Items | P | P — only serials of marine-engine records linked via `engine.itemId`; no unit serial numbers exist anywhere (`serialTracked` is a flag with no serial capture) | P | — | catalog-query.items.test.ts "searches by barcode, part, oem, related engine type, and linked serial" | catalog-query.ts:236-242, 290 | Serial of a spare/serial-tracked unit cannot be searched | AMB-05 | PARTIALLY IMPLEMENTED |
| TA-03-02-06 | 3.2 | Search by Barcode | Items | Y (scanner-wedge focus on barcode field) | Defective — barcode uniqueness never enforced, so a scan can return multiple items (D-ITM-01) | P | N | global-product-search.test.ts; items-store.test.ts "generateItemBarcode allocates unique numeric barcode" | catalog-query.ts:289; items-store.ts:223-234 (`isBarcodeTaken` unused) | — | — | IMPLEMENTED BUT DEFECTIVE |
| TA-03-02-07 | 3.2 | Search mechanism suitable for target data volume | Items | P (in-memory substring) | N at 100k (storage cannot hold catalog — PERF probe) | N | — | cross-reference-search.bench.test.ts (100 ms client budget, explicitly not 100k) | catalog-query.ts:155-159 | See TA-PERF-01 | CR-SCALE-01 | NOT IMPLEMENTED |
| TA-04-01 | §4 intro | Independent marine engines module | Engines | Y (/marine-engines, details) | Y | Y | Y | marine-engines-store.test.ts "creates, reads, updates, and deactivates an engine" | marine-engines-store.ts | — | — | FULLY IMPLEMENTED |
| TA-04-02a | §4 fields | Manufacturer | Engines | Y | Y required | Y | Y | marine-engines-store.test.ts "requires annex identity fields" | marine-engine-validation.ts:37 | — | — | FULLY IMPLEMENTED |
| TA-04-02b | §4 fields | Model | Engines | Y | Y required | Y | Y | same | marine-engine-validation.ts:38 | — | — | FULLY IMPLEMENTED |
| TA-04-02c | §4 fields | Year of manufacture | Engines | Y | Y 4-digit, 1950..current+1 | Y | Y | same | marine-engine-validation.ts:44-55 | 1950 floor is an invented bound (AMB-06) | AMB-06 | FULLY IMPLEMENTED |
| TA-04-02d | §4 fields | Horsepower | Engines | Y | Y >0 | Y | Y | same | marine-engine-validation.ts:57-62 | — | — | FULLY IMPLEMENTED |
| TA-04-02e | §4 fields | Serial Number | Engines | Y | Y required, unique case-insensitive on create & edit | Y | Y | marine-engines-store.test.ts "rejects duplicate serial numbers" | marine-engines-store.ts:136-147, 249, 286 | — | — | FULLY IMPLEMENTED |
| TA-04-02f | §4 fields | Country of origin | Engines | Y | Y required | Y | Y | same | marine-engine-validation.ts:66 | — | — | FULLY IMPLEMENTED |
| TA-04-02g | §4 fields | Basic engine data | Engines | P (notes; `specs` array not editable in form — only carried from previous/seed) | P | P | — | none | marine-engines-store.ts:213 | New engines can never get specs | AMB-07 | PARTIALLY IMPLEMENTED |
| TA-04-03 | §4 link | Compatible spare parts for an engine | Engines/Spares | Y (direct link in engine form + evidence review panel) | Defective — evidence verify silently unlinks direct links (D-ENG-01); deleted spare leaves evidence links (D-ENG-03) | P | P | engine-compatibility.test.ts "requires evidence, blocks duplicates, verifies into spare links"; marine-engines-spare-integration.test.ts | spare-parts-store.ts:181-241; engine-compatibility-store.ts:166-177 | Two writers to one SoT | — | IMPLEMENTED BUT DEFECTIVE |
| TA-04-04 | §4 link | Alternative parts (via engine) | Engines/XREF | Y (`alternativePartsForEngine`) | P (only outbound links of compatible spares; reverse links invisible — D-XREF-01) | P | — | marine-engines-system-integration.test.ts | engine-relationships.ts:21-43 | — | — | PARTIALLY IMPLEMENTED |
| TA-04-05 | §4 link | Parts linked to a specific model | Engines/Spares | P (links are per engine *instance* (serial); model only via text search `engineModel` match) | P | P | — | catalog-query.spares.test.ts | catalog-query.ts:162-207 | No model-level compatibility; same-model engines must be linked one by one | AMB-08 | PARTIALLY IMPLEMENTED |
| TA-04-06 | §4 link | Sales history linked to engine when available | Engines/Sales | Y (details tab) | P — derived = posted invoices of *currently* compatible spares; not engine-attributed; retroactive on relinking; ignores returns; excludes sales of the engine's own catalog item | P | — | none dedicated (system test exists) | engine-related-sales.ts:25-64; engine-details-view.tsx:214 | Interpretation, not attribution | AMB-09 | PARTIALLY IMPLEMENTED |
| TA-32-01 | §32 intro | Cross Reference capability for spare parts | XREF | Y (/cross-reference, typed refs, CSV) | P | P | P | cross-reference.test.ts (10 tests); cross-reference-csv.test.ts | cross-reference-query.ts; spare-parts-store.ts:680-768 | Topbar product search ignores xref codes (P14) | — | PARTIALLY IMPLEMENTED |
| TA-32-02a..e | §32 Cross Reference | Link a part to multiple OEM / Part / Manufacturer PN / Alternative PN / Compatible PN (5 bullets) | XREF | Y (typed references + spine OEM/PN/MPN) | Y (dedupe, invalid-reference, duplicate-reference guards) | Y | Y | cross-reference.test.ts "searches by supported reference fields" | spare-parts-store.ts:697-768; cross-reference-numbers.ts | Browser-local | — | FULLY IMPLEMENTED (×5, FE scope) |
| TA-32-03a | §32 Alternatives | Original part | XREF | Y | Y | Y | Y (self-link, missing ids rejected) | cross-reference.test.ts "rejects self-referencing relationships", "rejects nonexistent part IDs" | spare-parts-store.ts:545-613 | — | — | FULLY IMPLEMENTED |
| TA-32-03b | §32 Alternatives | Alternative part | XREF | Y | P (directed; reverse not shown on alternative's page — D-XREF-01) | P | Y | cross-reference.test.ts "creates a valid alternative relationship" | spare-part-details-view.tsx:300-311 | — | AMB-10 | PARTIALLY IMPLEMENTED |
| TA-32-03c | §32 Alternatives | Manufacturer | XREF | Y (from part record) | Y | Y | — | same | cross-reference-query.ts:89-110 | — | — | FULLY IMPLEMENTED |
| TA-32-03d | §32 Alternatives | Part number | XREF | Y | Y | Y | — | same | same | — | — | FULLY IMPLEMENTED |
| TA-32-03e | §32 Alternatives | Compatibility degree when needed | XREF | Y | Y | Y | Y | cross-reference.test.ts "edits compatibility degree and notes" | spare-parts-store.ts:615-642 | — | — | FULLY IMPLEMENTED |
| TA-32-03f | §32 Alternatives | User notes | XREF | Y | Y | Y | — | same | same | — | — | FULLY IMPLEMENTED |
| TA-32-04 | §32 closing | When searching a part, user sees its alternatives/compatibles | XREF | P | P — cross-ref directory matches either side; spare details of the *alternative* side do not list the original; topbar search ignores xref codes | P | — | cross-reference.test.ts "surfaces relationship changes in spare-part views (store)" | cross-reference-query.ts:120-176; probe P8/P14 | — | AMB-10 | PARTIALLY IMPLEMENTED |
| TA-SEC-01 | Security | Authentication | Auth | N | N | N | N | none | api/auth/*/route.ts → 501; no login route/middleware | Hash helper exists only server-side and unused | CR-AUTH-01 (pending) | NOT IMPLEMENTED |
| TA-SEC-02 | Security | Role-Based Access Control | Authz | P (nav filter by demo persona, desktop sidebar only) | N | N | N | auth.test.ts (unused helper) | permissions.ts:26-42 | Mobile bottom nav & topbar search unfiltered (D-RBAC-04) | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-SEC-03 | Security | User Permissions | Authz | N (no per-user permissions; user role not linked to persona) | N | N | N | none | users-settings-store.ts; demo-persona-store.ts | — | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-SEC-04 | Security | Role Permissions | Authz | P (hard-coded persona matrix) | N | N | N | none | demo-persona-store.ts:21-97 | Not editable, not enforced | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-SEC-05 | Security | Protection of sensitive operations | Authz | P (confirm dialogs on delete/status; approvals module is TA2) | N (no actor verification; any console call mutates) | N | — | none | items-store.ts:584 deleteItem (no role check); users-settings-store.ts | — | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-SEC-06 | Security | Access permission management | Settings | P (persona selector, disclosed as nav-only) | N | N | — | none | users-settings-workspace.tsx:146-176 | Any visitor can switch to "all/admin" persona; no route guard | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-SEC-07 | Security | HTTPS in production environments that support it | Ops | N/A in repo (no deploy config, no HSTS header) | — | — | — | none | next.config.ts | Environment-dependent | — | NOT TESTED |
| TA-PERF-01 | Performance | Support >100,000 items | Platform | N | N — 100k items serialise to **82.8 MB** JSON (probe PERF); localStorage quota ≈5–10 MB, so the catalog cannot be persisted | N | — | cross-reference-search.bench.test.ts (explicitly not a 100k claim) | item-persist.ts:83-104 | Persist would fail with quota error | CR-SCALE-01 | NOT IMPLEMENTED |
| TA-PERF-02 | Performance | >20 concurrent users | Platform | N (per-browser storage, no shared state) | N | N | — | none | browser-entity-store / *-store.ts | — | CR-SCALE-01 | NOT IMPLEMENTED |
| TA-PERF-03 | Performance | Search <2 s in normal operation | Items | P — in-memory `filterItems` over 100k synthetic rows = 27 ms in Node (probe) | P (algorithm fast in memory; data can't be loaded at that scale in browser) | N | — | cross-reference-search.bench.test.ts | catalog-query.ts:229-293 | Not measured in browser/with real data path | CR-SCALE-01 | NOT TESTED |
| TA-PERF-04 | Performance | Performance depends on server/data/network/DB | Platform | — | — | — | — | — | annex clause | Constraint note, not a feature | — | NOT APPLICABLE |


Counting each table row once (grouped rows TA-02-04-01..09, TA-02-05-xx, TA-32-02a..e counted as one row each):

| Final status | Rows | Bullets |
|---|---|---|
| FULLY IMPLEMENTED | 25 | 29 |
| PARTIALLY IMPLEMENTED | 35 | 49 |
| IMPLEMENTED BUT DEFECTIVE | 8 | 8 |
| NOT IMPLEMENTED | 12 | 12 |
| NOT TESTED | 2 | 2 |
| NOT APPLICABLE | 1 | 1 |
| BLOCKED / OUT OF SCOPE | 0 | 0 |
| **Total** | **83** | **101** |

Notes: role-capability rows for other modules are PARTIALLY IMPLEMENTED solely because role scoping is nav-only (CR-AUTH-01); they say nothing about the underlying module quality.

---

## WS2 — Warehouses & inventory (§5, §2.2, inventory reports)

_Rows: 40 · PARTIALLY IMPLEMENTED: 21 · FULLY IMPLEMENTED: 3 · IMPLEMENTED BUT DEFECTIVE: 13 · BLOCKED BY CLIENT DECISION: 2 · BLOCKED BY CHANGE REQUEST: 1_

Legend for the FE / BL / BP columns: Y = present and works, P = partial, N = absent, D = defective.

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-05-01 | §5 إدارة المخازن والمخزون (l.179) | Manage several warehouses independently | Warehouses | Y (`/warehouses`, `/warehouses/[id]`) | Y: balances are keyed by warehouseId+itemId. Delete is blocked when stock or movements exist | P: a warehouse with stock can be deactivated, which freezes its stock (transfers out are refused) while that stock is still counted in value | Code unique; required fields; delete guard `has-stock`/`has-movements` | `warehouses-store.test.ts` "refuses delete when ledger balance rows exist…", "updates warehouse fields and toggles status" | `warehouses-store.ts:245-295`; `inventory-stock-store.ts:311-316` | localStorage only; cross-tab lost update (D-INV-09); no per-warehouse access control; probe P10 | CR-AUTH-01 (access) | PARTIALLY IMPLEMENTED |
| TA-05-02 | §5 أمثلة للمخازن (l.181-186) | Example warehouses: main / new parts / used parts / complete engines | Warehouses | Y (seed `wh-main`,`wh-new-parts`,`wh-used`,`wh-engines`; `WarehouseKind`) | Y (informational only) | Y | kind enum | `warehouses-store.test.ts` "creates a warehouse" | `config/mock-warehouses.ts:3-56`; `types/warehouse.ts:5-10` | Kind has no behaviour (e.g. used/damaged segregation is not enforced). localStorage | — | FULLY IMPLEMENTED |
| TA-05-03 | §5 عمليات المخزون (l.192) | Add stock | Stock adjustments (Receive / Opening tabs) | Y (`/stock-adjustments`) | Y: qty must be >0 and finite; warehouse and item must be active; idempotent per operationId; opening balance once per warehouse+item | P | `assertPositiveQty`, `assertActiveWarehouse`, `assertStockableItem`; submit-lock | `inventory-stock-store.test.ts` "receive stock creates balance and movement", "duplicate operationId does not double-post" | `inventory-stock-store.ts:385-428, 525-554`; `stock-adjustments-directory.tsx:220-333` | A write from another tab can be lost (D-INV-09). Opening unit cost is only stored as reason text (no cost ledger). No role enforcement | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-05-04 | §5 (l.193) | Goods receiving | Goods receipts | Y (`/goods-receipts`, PO deep-link) | Y: PO must be receivable; over-receipt refused; no duplicate lines; inactive item or warehouse refused; snapshot/restore on failure; PO receivedQty updated | Y: partial then remaining receipt works; PO-linked import shipments are forced through GR (`use-goods-receipt`) | clientRequestId idempotency + submit-lock | `goods-receipts-store.test.ts` "receipt updates stock and PO received qty", "partial then remaining receipt…", "clientRequestId makes createGoodsReceipt idempotent", "rejects over-receipt", "failure injection…" | `goods-receipts-store.ts:179-315`; `import-shipments-store.ts:493-515` | localStorage; not multi-tab ACID (D-INV-09). Receipt cost = PO unit price (valuation basis open) | DEC-TA2-COST-01 (cost only) | FULLY IMPLEMENTED |
| TA-05-05 | §5 (l.194) | Stock issue | Stock adjustments (Issue) + sales posting | Y | Y: issue is refused when current < qty (probe P1); zero, negative and sub-precision qty refused | P: the negative-stock guard can be bypassed through a cross-tab race (probe P9: final real balance −2, persisted 2, other tab's movement lost) | `insufficient-stock`; submit-lock | `inventory-stock-store.test.ts` "insufficient stock is rejected without changing balances or movements"; `sales-inventory.test.ts` "rejects post when insufficient stock…" | `inventory-stock-store.ts:446-492` | D-INV-09; `allowNegative` flag exists (no caller uses it) | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-05-06 | §5 (l.195) | Transfer stock between warehouses | Stock transfers | Y (`/stock-transfers`, multi-line) | Y: source decreases and destination increases in one call; same-warehouse transfer refused; insufficient source refused; batch rolls back (probe P3: 6/4 after duplicate op and failed batch) | P: a failed batch writes intermediate state to storage before restoring (D-INV-11); cross-tab race (D-INV-09); no in-transit state | duplicate-item, same-warehouse, insufficient | `inventory-stock-store.test.ts` "transfer decreases source and increases destination by the same qty", "failed transfer leaves no partial balances or movements" | `inventory-stock-store.ts:567-733`; `stock-transfers-directory.tsx:146-191` | Not server ACID; intermediate persist | — | PARTIALLY IMPLEMENTED |
| TA-05-07 | §5 (l.196) | Stock adjustment | Stock adjustments (Adjust tab) | Y | D: the adjustment is posted as `type:"adjustment"` with an **unsigned** qty. Direction is guessed from referenceType/reason text and defaults to "increase" (`inventory-operations.ts:129-158`, probe P5) | D: the movement running balance ignores adjustments, so every later balanceAfter is wrong (probe P5: shows 8, real 5). The movements KPI adds adjustment qty unsigned | counted ≥0; "No variance" guard; reason presets | `inventory-operations.test.ts` "scenario: count adjustment 30→27 posts −3 once", "adjustment direction + KPIs from adjust-up/down refs" | `stock-adjustments-directory.tsx:252-293`; `inventory-reports.ts:703-734` | diff is computed from the render-time `available` value | — | IMPLEMENTED BUT DEFECTIVE |
| TA-05-08 | §5 (l.197) | Periodic stocktaking | Stocktaking | Y (`/stocktaking`, `/stocktaking/[id]`) | P: snapshot → count → recount → submit → approve → post; idempotent per line | D: the posted adjustment is physical − live, not the approved variance (D-INV-05; probe S1: approved variance 0, posted +2, a sale is undone). Items counted with no ledger row are silently skipped (D-INV-06; probe S2) | invalid-qty, uncounted-lines, unresolved-recounts, inactive warehouse | `stocktaking-store.test.ts` "lifecycle…post", "applies shortage, surplus, and zero variance idempotently"; `stocktaking-cross-module.test.ts` Scenarios A-H | `stocktaking-store.ts:1119-1340`; `stocktaking-reconcile.ts` | No warehouse freeze during counting; "periodic" is only a label (no schedule) | AMB (count-timing semantics not in annex) | IMPLEMENTED BUT DEFECTIVE |
| TA-05-09 | §5 (l.198) | Surprise stocktaking | Stocktaking | Y (kind=surprise) | Same engine as TA-05-08. Surprise differs only by label (no blind count, no unannounced lock) | D (same defects as TA-05-08) | same | `stocktaking-store.test.ts` "creates periodic and surprise sessions with ledger snapshots" | `stocktaking-store.ts:78, 535`; `types/stocktaking.ts:3` | Annex does not say what makes a surprise count different | AMB | IMPLEMENTED BUT DEFECTIVE |
| TA-05-10 | §5 (l.199) | Track item movement | Stock movements + item inventory panel | Y (`/stock-movements?itemId=`) | D: rows are listed correctly, but the running balance (balanceAfter / balanceBefore) is wrong for seeded balances (probe P4: −5 shown, real 75) and after any adjustment (P5) | P | filters | `inventory-reports.test.ts` "filters stock movement report by itemId…"; `inventory-operations.test.ts` "withBalanceBefore derives prior qty…" | `inventory-reports.ts:709-734`; `inventory-operations.ts:279-289` | Ledger is browser-local and not an audit trail | — | IMPLEMENTED BUT DEFECTIVE |
| TA-05-11 | §5 (l.200) | Current balance for each warehouse | Inventory / warehouse details / item on-hand | Y | P: reads the stored balance row (`getStockQty`). The stored balance can disagree with the ledger (seed rows have no movements) | P | — | `inventory-stock-store.test.ts` "shared on-hand helpers stay consistent across modules", "persisted balances rehydrate consistently" | `inventory-stock-store.ts:227-245`; `item-on-hand.ts:50-84` | D-INV-02; reserved qty not tracked (always 0) | — | PARTIALLY IMPLEMENTED |
| TA-05-12 | §5 تقارير (l.206) | Quantity of each item | Reports/Inventory "qty-per-item" | Y | Y: from balances, per warehouse and consolidated | P: includes seeded rows that have no ledger origin | — | `inventory-reports.test.ts` "builds qty-per-item from ledger only with warehouse isolation" | `inventory-reports.ts:146-270` | D-INV-02 | — | PARTIALLY IMPLEMENTED |
| TA-05-13 | §5 تقارير (l.207) | Current inventory value | Reports/Inventory "inventory-value" | Y (with disclaimer) | P: qty × *current* catalog costUsd / costEgp. USD and EGP are summed separately with no FX conversion. Labelled as an estimate | Valuation basis not decided | cost>0 else unpriced | `inventory-reports.test.ts` "values inventory as ledger qty × catalog cost with honest basis" | `inventory-reports.ts:275-360` | Not WAC/FIFO/landed. Dashboard KPI misuses the partial EGP total (D-INV-07) | **DEC-TA2-COST-01 OPEN** | BLOCKED BY CLIENT DECISION |
| TA-05-14 | §5 تقارير (l.208) | Shortage (low-stock) items | `/low-stock`, reports, dashboard | Y | D: there are two incompatible rules. Item company total vs minStock (dashboard KPI, low-stock table, smart alerts, warehouses KPI) and per-warehouse row vs the same item minStock (`/low-stock`, reports, donut, warehouses list). Probe P6: total 20 = min 20 → KPI 0, `/low-stock` 2 rows, donut 2 "low" | D | min>0; strictly `<` (comment says "at or below") | `inventory-reports.test.ts` "builds warehouse-scoped low-stock with deficit", "company low-stock includes items with no warehouse balance rows" | `inventory-low-stock.ts:25-34`; `inventory-overview.ts:137-152`; `inventory-operations.ts:356-375`; `inventory-reports.ts:365-420` | Annex does not say whether minStock is per item or per warehouse | AMB | IMPLEMENTED BUT DEFECTIVE |
| TA-05-15 | §5 تقارير (l.209) | Slow-moving / stagnant items | Reports "slow-moving" | Y (inactivity days input) | P: classed "slow" if days since last movement ≥ N. **N defaults to 30, which is invented** (annex gives no threshold). Rows with zero qty are listed as slow (probe P8). Seeded rows show "no_history" | P | days>0 | `inventory-reports.test.ts` "classifies slow-moving from movement history" | `inventory-reports.ts:459-555`; `inventory-reports-workspace.tsx:153,257-260` | Threshold not set by the client | AMB (threshold) | PARTIALLY IMPLEMENTED |
| TA-05-16 | §5 تقارير (l.210) | Best-selling items | Reports "best-selling" | Y | P: posted SI qty − posted SR qty. Includes ~2,017 demo-seeded posted units that never issued stock, so it is inconsistent with fast-moving (D-INV-10) | P | — | `sales-inventory.test.ts` "best-selling uses net sold after returns, not stock issues" (stale test name in `inventory-reports.test.ts` "marks best-selling as blocked…") | `inventory-reports.ts:52-104`; `sales-returns-store.ts` `netSoldQuantityByItem` | Ranking by qty only (no value option) | — | PARTIALLY IMPLEMENTED |
| TA-05-17 | §5 تقارير (l.211) | Fast-moving items | Reports "fast-moving" | Y | P: ranked by issue qty (or all outbound) in a period. The **definition is invented**. Issues from later-cancelled SIs are not netted (cancel posts a receipt) | P | — | `inventory-reports.test.ts` "ranks fast-moving by issue qty and separates transfers" | `inventory-reports.ts:567-695` | Annex gives no metric or threshold | AMB | PARTIALLY IMPLEMENTED |
| TA-05-18 | §5 تقارير (l.212) | Stock movement report | Reports "stock-movements" + `/stock-movements` | Y | D: balanceAfter is wrong (D-INV-03, D-INV-04) | P | — | `inventory-reports.test.ts` "builds movement report with signed deltas and transfer pairing" | `inventory-reports.ts:703-810` | — | — | IMPLEMENTED BUT DEFECTIVE |
| TA-05-19 | §5 تقارير (l.213) | Transfers between warehouses | Reports "transfers" + `/stock-transfers` list | Y | Y: out/in pairs matched; complete/incomplete flag | Y | — | `inventory-operations.test.ts` "transfer ops KPIs and listTransfersForOps"; `inventory-reports.test.ts` transfer pairing | `inventory-reports.ts:816-915`; `inventory-operations.ts:291-320` | localStorage only | — | FULLY IMPLEMENTED |
| TA-02-02-01 | §2.2 (l.59) | Warehouse manager adds items | Items | Y (`items-directory` create) | Y (`createItem`); catalog depth audited by another workstream | P | item validation | `items-store.test.ts` (not run in WS2) | `components/items/items-directory.tsx`; `lib/items-store.ts` | Not tied to a role | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-02 | §2.2 (l.60) | Edit item data **per permissions** | Items | Y (edit, open to everyone) | Permission part absent: `canMutateInventory` is never called by mutations (`config/permissions.ts:6-7`) | N | — | none for permission | `config/permissions.ts:1-45` | Nav hiding is not authorization | **CR-AUTH-01** | BLOCKED BY CHANGE REQUEST |
| TA-02-02-03 | §2.2 (l.61) | Receive goods | GR | Y | Y (see TA-05-04) | P (role not enforced) | — | see TA-05-04 | see TA-05-04 | Any user can post | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-04 | §2.2 (l.62) | Add stock | Stock | Y | see TA-05-03 | P | — | see TA-05-03 | see TA-05-03 | role not enforced | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-05 | §2.2 (l.63) | Issue stock | Stock | Y | see TA-05-05 | P | — | see TA-05-05 | see TA-05-05 | role not enforced; D-INV-09 | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-06 | §2.2 (l.64) | Transfer goods between warehouses | Transfers | Y | see TA-05-06 | P | — | see TA-05-06 | see TA-05-06 | role not enforced | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-02-07 | §2.2 (l.65) | Perform stocktaking | Stocktaking | Y | D (D-INV-05/06) | D | — | see TA-05-08 | see TA-05-08 | — | CR-AUTH-01; AMB | IMPLEMENTED BUT DEFECTIVE |
| TA-02-02-08 | §2.2 (l.66) | Monitor stock balances | Inventory / warehouses / item details | Y | P (stored balances, seed divergence) | P | — | see TA-05-11 | see TA-05-11 | — | — | PARTIALLY IMPLEMENTED |
| TA-02-02-09 | §2.2 (l.67) | Monitor shortage and stagnant items | `/low-stock`, reports | Y | D (shortage rules disagree, D-INV-08); stagnant threshold invented | D | — | see TA-05-14/15 | see TA-05-14/15 | — | AMB | IMPLEMENTED BUT DEFECTIVE |
| TA-02-02-10 | §2.2 (l.68) | Monitor stock movement | `/stock-movements` | Y | D (running balance wrong) | P | — | see TA-05-10 | see TA-05-10 | — | — | IMPLEMENTED BUT DEFECTIVE |
| TA-03-01-11 | §3.1 (l.130) | Minimum stock (item attribute) | Items | Y (field) | P: one company-wide minStock per item, compared against per-warehouse rows in some views and the company total in others (D-INV-08) | P | min ≥0 | `inventory-operations.test.ts` "inventory status slices use min stock bands" | `types/catalog.ts` minStock; consumers listed in TA-05-14 | Per-warehouse minimums not supported | AMB | PARTIALLY IMPLEMENTED |
| AUD-INV-11-01 | §11 تقارير المخزون (l.421) | Current inventory value (reports section) | Reports | Y | as TA-05-13 | — | — | as TA-05-13 | as TA-05-13 | — | DEC-TA2-COST-01 | BLOCKED BY CLIENT DECISION |
| AUD-INV-11-02 | §11 (l.422) | Shortage items | Reports | Y | as TA-05-14 | D | — | as TA-05-14 | as TA-05-14 | — | AMB | IMPLEMENTED BUT DEFECTIVE |
| AUD-INV-11-03 | §11 (l.423) | Stagnant items | Reports | Y | as TA-05-15 | P | — | as TA-05-15 | as TA-05-15 | — | AMB | PARTIALLY IMPLEMENTED |
| AUD-INV-11-04 | §11 (l.424) | Fast-moving items | Reports | Y | as TA-05-17 | P | — | as TA-05-17 | as TA-05-17 | — | AMB | PARTIALLY IMPLEMENTED |
| AUD-INV-11-05 | §11 (l.425) | Stock movement | Reports | Y | as TA-05-18 | D | — | as TA-05-18 | as TA-05-18 | — | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-INV-11-06 | §11 (l.426) | Warehouse balances (أرصدة المخازن) | Reports qty-per-item (warehouse filter) + `/warehouses` | Y | P (stored balances; seed rows have no ledger origin) | P | — | `inventory-reports.test.ts` qty-per-item warehouse isolation | `inventory-reports.ts:146-270`; `lib/warehouses/warehouse-details.ts` | No dedicated "warehouse balances" summary report (value by warehouse is only in the value report filter) | — | PARTIALLY IMPLEMENTED |
| TA-12-03 | Dashboard (l.444) | Inventory value KPI | Dashboard | Y | D: takes the EGP total, which only covers items with costEgp, whenever that total is >0, and drops USD-only items. Demo seed: KPI 263,729 EGP excludes $99,500 of engines (probe S5) | D | — | none | `dashboard-metrics.ts:241-254` | — | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-12-09 | Dashboard (l.450) | Shortage items widget | Dashboard | Y (live; the traceability note "Mock" is outdated) | D: KPI/table use the company-total rule while the donut beside them uses the per-warehouse rule (probe P6) | D | — | `inventory-operations.test.ts` status slices (single rule only) | `dashboard-metrics.ts:295`; `components/dashboard/inventory-status-card.tsx:23`; `low-stock-table.tsx:65` | — | AMB | IMPLEMENTED BUT DEFECTIVE |
| TA-09-03-02 | §9.3 (l.346) | Return items to inventory according to approved condition | Sales returns | Y (condition: sellable / damaged / quarantine) | P: only sellable is restocked. Damaged and quarantine goods are **not recorded in any warehouse** (no damaged / used-parts movement; probe S3 shows 0 movements for the damaged return) | P | eligible qty, duplicate line, warehouse active | `sales-inventory.test.ts` "damaged return does not restock ledger qty" | `sales-returns-store.ts:357-393` | Annex does not define how damaged returns are handled | AMB (damaged-goods handling) | PARTIALLY IMPLEMENTED |
| TA-09-03-03 | §9.3 (l.347) | Update stock quantity on return | Sales returns | Y | Y for the return itself (idempotent, eligible qty enforced) | D in combination: cancelling the parent invoice afterwards re-adds the full invoiced qty (D-INV-01) | as above | `sales-return-domain.test.ts` "partial then another partial; duplicate post is idempotent" | `sales-returns-store.ts:357-393`; `sales-invoices-store.ts:570-640` | — | — | PARTIALLY IMPLEMENTED |


| Final status | Rows |
|---|---|
| FULLY IMPLEMENTED | 3 (TA-05-02, TA-05-04, TA-05-19) |
| PARTIALLY IMPLEMENTED | 21 |
| IMPLEMENTED BUT DEFECTIVE | 13 |
| BLOCKED BY CLIENT DECISION | 2 (TA-05-13, AUD-INV-11-01) |
| BLOCKED BY CHANGE REQUEST | 1 (TA-02-02-02) |
| NOT IMPLEMENTED / OUT OF SCOPE / NOT TESTED / N/A | 0 |

---

## WS3 — Purchasing & import (§2.5, §6), Landed cost methods (§33), Suppliers (§7), Supplier accounts (§10.4)

_Rows: 61 · PARTIALLY IMPLEMENTED: 34 · IMPLEMENTED BUT DEFECTIVE: 11 · FULLY IMPLEMENTED: 15 · NOT IMPLEMENTED: 1_

Legend: FE = UI present; BL = business logic; BP = end-to-end business process.

### 1.1 §2.5 Purchasing & Import role capabilities

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-02-05-01 | 2.5 | Create purchase orders | Purchasing | Legacy PO archive. Employee creation is via direct PI, which auto-creates a commitment PO | `createPurchaseOrder`, `createDirectInvoiceCommitmentOrder` work | PO→GR→PI→Pay chain works (probe A) | Active supplier, lines, qty>0, price≥0, duplicate line | `purchase-orders-store.test.ts` "creates PO with lines and correct total"; `purchasing-management-acceptance.test.ts` A–E | `src/lib/purchase-orders-store.ts:217-298, 305-377` | No role restriction; anyone can do it | CR-PURCHASE-INVOICE-01/02, CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-05-02 | 2.5 | Manage suppliers | Suppliers | Directory, wizard, details tabs | CRUD + deactivate-if-history | Works | Name/phone/email/code | `suppliers-store.test.ts` (12 tests) | `src/lib/suppliers-store.ts:274-360, 504-556` | No RBAC; supplier scalars defective (D-SUP-02/03) | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-05-03 | 2.5 | Record import operations | Import | `/import-shipments` create dialog | `createImportShipment` | Create only. No edit UI (`updateImportShipment` is never called from components). Store is auto-seeded with 11 demo shipments | Supplier/PO match, duplicate item | `import-shipment-stock.test.ts`, `bp-bl-ui-closure.test.ts` "stores ship date…" | `src/lib/import-shipments-store.ts:302-350, 154-163`; `src/components/import/import-shipments-directory.tsx:124-133` | Demo seed contamination (D-IMP-01); lines not validated vs PO (D-IMP-05) | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-05-04 | 2.5 | Track shipments | Import | Directory + details + `/containers` | Status workflow + history | Partial GR → arrived only on full receipt | Transition table | `container-ops.test.ts` "blocks invalid status transitions"; `import-shipment-partial-arrival.test.ts` | `src/lib/import-shipment-status-workflow.ts:5-29`; `import-shipments-store.ts:425-469, 625-667` | Demo shipments mixed with real ones | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-02-05-05 | 2.5 | Record container data | Import | Container fields in create dialog; shown on details | Stored in `container` meta | Not editable after create | None (free text) | none specific to container fields | `src/types/import-shipment.ts:27-37`; `import-shipments-store.ts:352-423` (store-only update) | No edit path in UI | — | PARTIALLY IMPLEMENTED |
| TA-02-05-06 | 2.5 | Record freight/insurance/customs/expenses | Import Costs | `/import-costs` worksheet: four fixed inputs | `upsertImportCost` | Works, but no admin-expense kind, one amount per kind, no currency | amount>0 | `import-landed-cost.test.ts` | `src/types/import-cost.ts:1-5`; `src/components/import/import-costs-directory.tsx:56-61` | See AUD-IMP-01..06 | — | PARTIALLY IMPLEMENTED |
| TA-02-05-07 | 2.5 | Allocate import costs to items | Import Costs | Preview + "Approve to catalog" | `previewImportCostAllocation`, `approveImportCostAllocation` | Works for simple cases. Defective for manual/mixed methods, currency, demo shipments | See §33 rows | `import-landed-cost.test.ts` (3 tests) | `src/lib/import-costs-store.ts:268-503` | D-IMP-01/02/03/04 | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-05-08 | 2.5 | Track shipment status | Import | Status buttons on details | Transitions + append-only history | Works | Invalid transition rejected | `container-ops.test.ts`; `bp-bl-ui-closure.test.ts` | `import-shipments-store.ts:425-469` | Demo seed | CR-AUTH-01 | PARTIALLY IMPLEMENTED |

### 1.2 §6.1 Purchase order fields

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-06-01-01 | 6.1 | PO number | Purchasing | Shown in archive/details | `allocateDocumentNumber("purchase_order")` with fallback | OK | Unique via numbering store | `purchase-orders-store.test.ts` "creates PO…" | `purchase-orders-store.ts:229-238` | — | CR-PI-02 | FULLY IMPLEMENTED |
| TA-06-01-02 | 6.1 | Supplier | Purchasing | Select | Unknown/inactive rejected | OK | Yes | "rejects missing supplier", "rejects inactive supplier" | `purchase-orders-store.ts:221-225` | `updatePurchaseOrder` does not re-check active status (`:405-406`) | — | FULLY IMPLEMENTED |
| TA-06-01-03 | 6.1 | Purchase date | Purchasing | Date field | `orderDate`, default today | OK | Defaulted | acceptance tests A–E | `purchase-orders-store.ts:228, 86` | — | — | FULLY IMPLEMENTED |
| TA-06-01-04 | 6.1 | Currency | Purchasing | USD/EGP select | Stored + FX snapshot | Not enforced downstream: a matched PI on a USD PO can be EGP (probe A) | USD/EGP only | "E — FX snapshot preserved when live rate changes" | `purchase-orders-store.ts:84, 256`; `purchase-invoices-store.ts:456` | D-PUR-01; no cross-currency settlement | CR-FX-MULTI-01 (EUR/GBP only) | PARTIALLY IMPLEMENTED |
| TA-06-01-05 | 6.1 | Items | Purchasing | Line editor | Item existence, duplicate-line block | OK | Yes | "rejects duplicate line items" | `purchase-orders-store.ts:192-215` | — | — | FULLY IMPLEMENTED |
| TA-06-01-06 | 6.1 | Quantities | Purchasing | Ordered/received/outstanding | Over-receipt blocked at GR and PO level | Partial receipt → `partially_received` (probe A) | qty>0 | `goods-receipts-store.test.ts` "rejects over-receipt", "partial then remaining…" | `goods-receipts-store.ts` (createGoodsReceipt over-receipt check); `purchase-orders-store.ts:534-537` | — | — | FULLY IMPLEMENTED |
| TA-06-01-07 | 6.1 | Purchase prices | Purchasing | Unit price per line | Stored; GR snapshots `unitCost` | PI price can differ from PO with no control (25 vs 20 accepted, probe A). Purchase price never updates item cost (costUsd stays 10) | price≥0 (PO), >0 (PI) | `purchase-invoice-matching.test.ts` "surfaces invoice unit price variance" (display only) | `purchase-invoices-store.ts:398-419` | D-PUR-01 | DEC-TA2-COST-01 | PARTIALLY IMPLEMENTED |
| TA-06-01-08 | 6.1 | PO total | Purchasing | Total shown | `purchaseOrderTotal` = Σ qty×price | OK | — | "creates PO with lines and correct total" | `purchase-orders-store.ts:180-182` | Direct-PI draft edits do not refresh commitment PO prices | — | FULLY IMPLEMENTED |
| TA-06-01-09 | 6.1 | PO status | Purchasing | Status badges, Submit/Approve/Cancel | Transition table + GR-driven status | Store allows approved→received with zero receipts (probe B). Commitment PO of a posted PI can be cancelled from the archive, which orphans the AP (probe K) | Transition table | "transitions draft → submitted → approved", "cancelled PO cannot receive" | `purchase-orders-store.ts:485-492, 494-519`; `src/components/purchasing/purchase-orders-directory.tsx:754-758` | D-PUR-02, D-PUR-03 | — | IMPLEMENTED BUT DEFECTIVE |

### 1.3 §6.2 Shipment tracking fields

All fields are captured only in the create dialog (`src/components/import/import-shipments-directory.tsx:245-420`) and displayed read-only on details. There is no edit UI. The store is auto-seeded with 11 fabricated shipments (`import-shipments-store.ts:158-161`, D-IMP-01).

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-06-02-01 | 6.2 | Container number | Import | Create field + details | Stored | Create-only | None | none (field) | `types/import-shipment.ts:28` | No edit; demo seed | — | PARTIALLY IMPLEMENTED |
| TA-06-02-02 | 6.2 | Shipping company | Import | Create field + details | Stored | Create-only | None | `bp-bl-ui-closure.test.ts` (fixture only) | `types/import-shipment.ts:33` | No edit | — | PARTIALLY IMPLEMENTED |
| TA-06-02-03 | 6.2 | Loading port | Import | Same | Stored | Create-only | None | same | `:35` | No edit | — | PARTIALLY IMPLEMENTED |
| TA-06-02-04 | 6.2 | Arrival port | Import | Same | Stored | Create-only | None | same | `:37` | No edit | — | PARTIALLY IMPLEMENTED |
| TA-06-02-05 | 6.2 | Ship date | Import | Date field | Stored | Create-only | None (can be after ETA) | `bp-bl-ui-closure.test.ts` "stores ship date and status transitions…" | `types/import-shipment.ts:61`; directory `:288-295` | No ship≤ETA check | — | PARTIALLY IMPLEMENTED |
| TA-06-02-06 | 6.2 | Expected arrival | Import | Date field | Stored; delayed list | Create-only | None | `container-ops.test.ts` "lists delayed in-transit shipments…" | `types/import-shipment.ts:62` | No edit | — | PARTIALLY IMPLEMENTED |
| TA-06-02-07 | 6.2 | Shipment status | Import | Status actions on details | draft→in_transit→arrived→cleared→closed / cancelled + history | Auto-arrive on full PO receipt | Invalid transitions rejected | `container-ops.test.ts` "blocks invalid status transitions"; `import-shipment-partial-arrival.test.ts` | `import-shipment-status-workflow.ts:5-29` | 11 demo shipments appear as real; `arrived→cancelled` allowed even after stock posted | — | PARTIALLY IMPLEMENTED |

### 1.4 §6.3 Import cost recording & allocation

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AUD-IMP-01 (TA-06-03-01) | 6.3 | Goods value | Import | Shipment line "Unit cost" | Basis for value method | Typed by hand, default 0. Not tied to PO/PI price, qty or currency (probe H: qty 999 / cost 1 accepted against PO 10 @500) | ≥0 | none for PO consistency | `import-shipments-store.ts:246-269, 271-283` | D-IMP-02, D-IMP-05 | — | PARTIALLY IMPLEMENTED |
| AUD-IMP-02 (TA-06-03-01) | 6.3 | Freight | Import Costs | Input | `kind:"freight"` | Recorded; no currency (assumed USD) | amount>0 | `import-landed-cost.test.ts` | `types/import-cost.ts:1-5` | D-IMP-02 | — | PARTIALLY IMPLEMENTED |
| AUD-IMP-03 (TA-06-03-01) | 6.3 | Insurance | Import Costs | Input | `kind:"insurance"` | Same | Same | Same | Same | D-IMP-02 | — | PARTIALLY IMPLEMENTED |
| AUD-IMP-04 (TA-06-03-01) | 6.3 | Customs | Import Costs | Input | `kind:"customs"` | Same. Customs is normally paid in EGP but is stored as if USD | Same | Same | Same | D-IMP-02 | — | PARTIALLY IMPLEMENTED |
| AUD-IMP-05 (TA-06-03-01) | 6.3 | Administrative expenses | Import Costs | Absent | No `admin` kind | Only workaround is "Other" | — | none | `types/import-cost.ts:1-5`; `import-costs-directory.tsx:56-61` | D-IMP-09 | — | NOT IMPLEMENTED |
| AUD-IMP-06 (TA-06-03-01) | 6.3 | Other import-related expenses | Import Costs | One "Other" input | `kind:"other"` | Only one amount per kind in UI; multiple other expenses cannot be itemized | amount>0 | Same | `import-costs-directory.tsx:328-340` | D-IMP-09 | — | PARTIALLY IMPLEMENTED |
| TA-06-03-02 | 6.3 | Allocate costs to items to reach final item cost | Import Costs / Items | Preview + approve | Allocation math correct for value/qty/weight | Final cost: EGP values written as USD; demo shipments overwrite real items; inventory valuation ignores result; manual/mixed broken | See §33 | `import-landed-cost.test.ts` "approve updates landed cost…" | `import-costs-store.ts:449-503`; `items-store.ts:697-747` | D-IMP-01/02/03/04/10 | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |

### 1.5 §33 Allocation methods and workflow

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-33-01 | 33 | Multiple allocation methods | Import Costs | 4 methods in select | value/qty/weight correct; manual broken when mixed | — | — | `import-landed-cost.test.ts` "allocates by value / quantity / weight…" | `import-costs-store.ts:268-385` | D-IMP-03 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-33-02 | 33 | By value | Import Costs | Yes | share = qty×unitCost / Σ × charge. Probe F: 3×33.333… sum = 100 (FP 99.99999999999999) | OK | zero-basis rejected | same test | `import-costs-store.ts:268-277, 336-353` | No penny rounding/residual policy (D-IMP-07). Basis currency issue (D-IMP-02) | — | FULLY IMPLEMENTED |
| TA-33-03 | 33 | By quantity | Import Costs | Yes | share by qty (probe F) | OK | zero-basis | same test | `:271` | — | — | FULLY IMPLEMENTED |
| TA-33-04 | 33 | By weight when weight exists | Import Costs | Yes | weight×qty; any line with weight 0 → `missing-weight` for the whole charge (probe F) | All-or-nothing | missing-weight | same test | `:272-276` | UI label "Weight (kg)" does not say per unit, but code multiplies by qty (ambiguity A-5) | — | PARTIALLY IMPLEMENTED |
| TA-33-05 | 33 | Manual by authorized user | Import Costs | Manual share inputs only when document method = manual | Sum must match within ±0.01. Probe F: 99.995 vs 100 accepted, 50 vs 100 rejected. Manual shares discarded when any charge has another method | — | unbalanced-manual | "rejects unbalanced manual allocation…" | `import-costs-store.ts:297-332` | D-IMP-03, D-IMP-07; no authorization | CR-AUTH-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-33-06 | 33 | Choose method per additional cost | Import Costs | Per-charge method select offers value/qty/weight/manual | Per-charge "manual" is silently replaced by "value" (probe F: 90 customs intended all to item A → 30/30/30) | — | none | per-charge mix value+qty tested (`import-landed-cost.test.ts:146-160`); manual per-charge untested | `import-costs-store.ts:336-343`; `import-costs-directory.tsx:182-193, 640-656` | D-IMP-03 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-33-07 | 33 | Show cost value before allocation | Import Costs | Preview total charges | `previewImportCostAllocation` (no mutation) | OK | — | "…preview does not mutate catalog" | `import-costs-store.ts:284-385`; directory `:752-805` | — | — | FULLY IMPLEMENTED |
| AUD-IMP-07 (TA-33-07) | 33 | Show cost to be loaded per item | Import Costs | Preview table: share + allocated unit cost | Correct | OK | — | same | same | — | — | FULLY IMPLEMENTED |
| AUD-IMP-08 (TA-33-08) | 33 | Review before approval | Import Costs | Preview button exists | Approve does save, re-preview, allocate and catalog-apply in one click. No preview or review state required | Review step can be skipped | — | none | `import-costs-directory.tsx:390-405` | D-IMP-08 | — | PARTIALLY IMPLEMENTED |
| AUD-IMP-09 (TA-33-08) | 33 | Approve allocation | Import Costs | "Approve to catalog" | Idempotent (probe G: second approve = same timestamps); locks charges (`already-allocated`) | No approver id/name on the cost record; no un-approve/reversal; no authority check | — | "approve updates landed cost…" | `import-costs-store.ts:449-454, 220-223` | D-IMP-08 | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| AUD-IMP-10 (TA-33-08) | 33 | Update final item cost | Items | Item landed fields + price history | Writes `lastLandedCostUsd` only. `costUsd` unchanged; inventory valuation uses `costUsd`; later shipment overwrites (no weighting); EGP stored as USD; demo shipment can overwrite a real item (probe C) | Retroactively changes historical profit (no cost snapshot on sales lines) | — | same | `items-store.ts:697-747`; `inventory-reports.ts:296-304`; `profit-reports.ts:80-96`; `types/sales.ts:12-20` | D-IMP-01/02/04/10 | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |
| AUD-IMP-11 (TA-33-08) | 33 | Keep allocation record/history | Import Costs | Worksheet list: allocatedAt, totals | Keeps allocatedAt, totals (2dp), per-line `allocatedUnitCost`, item priceHistory entry, activity log | Per-charge→per-line breakdown not persisted; method per charge kept; no approver on record | — | none for history content | `import-costs-store.ts:408-447, 476-500`; `items-store.ts:709-733` | Price history capped at 50 entries per item | — | PARTIALLY IMPLEMENTED |

### 1.6 §7 Supplier data

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AUD-SUP-01 (TA-07-02) | 7 بيانات المورد | Name | Suppliers | Wizard/form | EN required; AR falls back to EN | OK | Required | `supplier-validation.test.ts` "requires supplier name…" | `suppliers-store.ts:191-192` | — | — | FULLY IMPLEMENTED |
| AUD-SUP-02 (TA-07-02) | same | Country | Suppliers | Country select | `countryCode` | OK | Select list | `supplier-validation.test.ts` "accepts a valid supplier payload" | `suppliers-store.ts:193` | — | — | FULLY IMPLEMENTED |
| AUD-SUP-03 (TA-07-02) | same | Phone | Suppliers | Field | Required + regex | OK | Yes | "rejects missing phone", "rejects invalid phone" | `supplier-validation.ts:~70-74` | — | — | FULLY IMPLEMENTED |
| AUD-SUP-04 (TA-07-02) | same | Email | Suppliers | Field | Required + regex | OK | Yes | "rejects invalid email" | `supplier-validation.ts:~75-78` | — | — | FULLY IMPLEMENTED |
| AUD-SUP-05 (TA-07-02) | same | WhatsApp | Suppliers | Field | Stored; defaults to phone | OK | No format validation | `supplier-persist.test.ts` (persist only) | `suppliers-store.ts:197` | No validation | — | PARTIALLY IMPLEMENTED |
| AUD-SUP-06 (TA-07-02) | same | Bank account | Suppliers | Bank tab: bank name, account name, IBAN, SWIFT | Stored | Bank currency hard-coded "USD" on every save | None ("does not require banking fields") | "does not require banking fields" | `suppliers-store.ts:203-209` | No IBAN validation; currency forced USD | — | PARTIALLY IMPLEMENTED |
| AUD-SUP-07 (TA-07-02) | same | Other basic data | Suppliers | Tax id, contact, address, terms, category, notes, code | Stored; code uniqueness | OK | Code format/duplicate | "rejects invalid supplier codes", "flags duplicate supplier codes" | `suppliers-store.ts:175-222` | `paymentTerms` is free text, not used for due dates | — | PARTIALLY IMPLEMENTED |

### 1.7 §7 Supplier record

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-07-03 | 7 سجل المورد | Purchase orders | Suppliers | Orders tab (live PO store) | Live POs incl. commitment POs | OK | — | none for tab | `supplier-details-view.tsx:667-686`; `config/mock-supplier-analytics.ts:195-203` | Open-PO value sums USD+EGP and is formatted as USD (`supplier-overview-panel.tsx:286`) | — | PARTIALLY IMPLEMENTED |
| TA-07-04 | same | Purchases | Suppliers | Purchases tab + overview charts | `listLiveSupplierPurchases` includes drafts and maps **void → "received"** | Overview monthly chart sums draft+void+EGP+USD (probe K: 8,100 shown vs 100 USD posted) | — | none | `src/lib/suppliers/supplier-live-ledger.ts:39-56`; `config/mock-supplier-analytics.ts:154-158, 173-184` | D-SUP-04 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-07-05 | same | Payments | Suppliers | Payments tab | Live vouchers (posted+draft labelled pending) | OK | — | none for tab | `supplier-live-ledger.ts:58-79` | Mixed-currency monthly chart | — | PARTIALLY IMPLEMENTED |
| TA-07-06 | same | Current balance | Suppliers | KPI per currency | AP = aging outstanding (FIFO) | Supplier credit from over-payment disappears (probe D). Master scalar sums currencies and corrupts after rollback (probes C, E). No opening balance | — | `purchase-invoices-ap.test.ts`, `accounting-e2e-scenarios.test.ts` D/E | `finance-balances.ts:216-275`; `accounts-payable.ts:72-158`; `suppliers-store.ts:361-466` | D-SUP-01/02/03 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-07-07 | same | Account statement | Suppliers | Statement tab, USD/EGP toggle, CSV | Posted PI (debit) − posted payments (credit), running balance from 0 | No opening balance or period. Closing −900 while AP shows 0 (probe D) | — | `supplier-statement.test.ts` (filters/CSV); `accounting-e2e-scenarios.test.ts` D/E | `accounts-payable.ts:181-224`; `supplier-details-view.tsx:1251-1282` | No opening/period. Does not reconcile with AP when credit exists | — | PARTIALLY IMPLEMENTED |
| TA-07-08 | same | Transaction log | Suppliers | History tab (same ledger without running balance) + Activity tab | Same data as statement + activity feed | OK | — | `supplier-activity.test.ts` | `supplier-details-view.tsx:646-651` | History duplicates the statement | — | PARTIALLY IMPLEMENTED |


| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-10-04-01 (balances) | 10.4 | Supplier balances | AP | `/supplier-balances` | Per-currency outstanding correct for normal flows | Over-payment credit invisible. "PO approved" column sums currencies but labels USD (probe C: 5,100 "USD"). `balance` field = USD only | — | `purchase-invoices-ap.test.ts` | `finance-balances.ts:216-275`; `supplier-balances-directory.tsx:177` | D-SUP-01, D-SUP-03 | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-SUP-08 (TA-10-04-01) | 10.4 | Payments | AP / Treasury | Pay dialog from PI; receipts-payments | Same-currency only; cashbox/bank debit; insufficient funds blocked (probe D) | No cross-currency payment (USD PI from EGP cash rejected) | overpayment (linked), currency, funds | `accounting-e2e-scenarios.test.ts` D/E, "negative — bank-funded payment…" | `receipts-payments-store.ts:264-283, 502-680` | Unlinked payments uncapped (D-SUP-01) | A-1 | PARTIALLY IMPLEMENTED |
| AUD-SUP-09 (TA-10-04-01) | 10.4 | Amounts due | AP | Outstanding + breakdown | Two outstanding values. PI "linked outstanding" ignores unlinked payments, so the PI can be paid again (probe D: linked stays 100 after 1,000 unlinked) | Double-payment possible | linked overpayment only | `accounts-payable-breakdown.test.ts` | `accounts-payable.ts:233-310`; `supplier-payment-dialog.tsx:64-73, 129-170` | D-SUP-01 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-10-04-02 | 10.4 | Debt aging | AP | Aging on supplier balances / reports | As-of reconstruction, linked then FIFO; buckets correct (probe I: 0→not_due, 30→1-30, 31→31-60, 90→61-90, 91→90+) | OK | — | `accounting-e2e-scenarios.test.ts` "H — AR/AP aging as-of…" | `accounts-payable.ts:56-66, 72-158` | Excess payments silently dropped from aging (D-SUP-01) | — | FULLY IMPLEMENTED |
| TA-10-04-03 | 10.4 | Statements | AP | Supplier statement + `/reports/financial` | Derived lines | No opening balance / period close | — | as TA-07-07 | `accounts-payable.ts:181-224` | As TA-07-07 | — | PARTIALLY IMPLEMENTED |


| Final status | Count |
|---|---|
| FULLY IMPLEMENTED | 15 |
| PARTIALLY IMPLEMENTED | 34 |
| IMPLEMENTED BUT DEFECTIVE | 11 |
| NOT IMPLEMENTED | 1 |
| BLOCKED BY CLIENT DECISION / CHANGE REQUEST, OUT OF SCOPE, NOT TESTED, NOT APPLICABLE | 0 (RBAC limits recorded per row under CR-AUTH-01; costing basis under DEC-TA2-COST-01) |

---

## WS4 — Customers (§8), Sales (§9), Cashbox/Banks/Customer accounts (§10.1–10.3), §2.3/§2.4

_Rows: 61 · PARTIALLY IMPLEMENTED: 27 · IMPLEMENTED BUT DEFECTIVE: 19 · NOT TESTED: 2 · FULLY IMPLEMENTED: 10 · NOT IMPLEMENTED: 1 · BLOCKED BY CHANGE REQUEST: 2_

Columns: FE = UI present; BL = business logic; BP = end-to-end business process.

| Requirement ID | Annex ref | Requirement | Module | FE status | Business-logic status | Business-process status | Validation | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-02-03-01 | §2.3 | Sales: manage customers | Customers | Directory + modal create/edit, activate/deactivate | Works | Works, browser-local | Code unique, nameEn/nameAr required | customers-store.test.ts "creates a customer", "rejects duplicate customer code", "deactivates and reactivates…" | customers-store.ts:227-292, customers-directory.tsx | Not role-scoped; directory balance column wrong (D-CUS-01) | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-02 | §2.3 | Sales: create quotations | Quotations | Yes | Duplicate numbers after delete; duplicate-item lines accepted | Conversion can dead-end | qty/price/discount checked | quotations-store.test.ts (8 tests) | quotations-store.ts:246-290, 383 | D-SAL-05, D-SAL-06 | TA-RBAC-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-03-03 | §2.3 | Sales: issue sales invoices | Sales invoices | Yes | Posting correct; cancel logic wrong | Cancel corrupts stock/AR | qty>0, price>0, no duplicate items, stock check | sales-inventory.test.ts | sales-invoices-store.ts:440-646 | D-SAL-01, D-SAL-02/03, D-FIN-01, D-SAL-04 | TA-RBAC-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-03-04 | §2.3 | Sales: record sales returns | Sales returns | Yes | Eligibility enforced | Interacts badly with invoice cancel and seeded invoices | qty ≤ eligible, item on invoice, active warehouse | sales-return-domain.test.ts (9) | sales-returns-store.ts:236-430 | D-SAL-01, D-SAL-03 | TA-RBAC-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-03-05 | §2.3 | Sales: follow sales operations | Sales | Lists + filters + customer tabs | n/a | No sales-ops pipeline view | — | none | sales-invoices-directory.tsx | Lists only | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-03-06 | §2.3 | Sales: follow customer balances | AR | `/customer-balances`, customer KPIs | Per-currency OK in balances page; mixed sum in directory | Aging ≠ balance | — | customer-ar.test.ts | finance-balances.ts:148-200; customers-directory.tsx:134-137,274 | D-CUS-01, D-FIN-02 | TA-RBAC-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-03-07 | §2.3 | Sales: search items & prices | Catalog | Topbar global search shows on-hand + sellUsd | Works | n/a | — | global-product-search.test.ts (not run by WS4) | global-product-search.ts:17-40; topbar/global-search.tsx:390 | REQUIREMENTS_TRACEABILITY still says NOT_IMPLEMENTED (out of date) | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-04-01 | §2.4 | Accounts: record receipts | Receipts | Yes | Overpayment / currency / funding checks correct | Receipts linked to a later-cancelled invoice drop out of AR | amount>0, linked ≤ outstanding, currency match | receipts-payments-store.test.ts; sales-settlement-ar.test.ts | receipts-payments-store.ts:286-313, 502-679 | D-FIN-01 (via invoice cancel) | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-04-02 | §2.4 | Accounts: record payments | Payments | Yes (supplier only in UI) | Insufficient funds blocked | Supplier side not audited in depth here | treasury shortfall preflight | receipts-payments-store.test.ts "picks funded EGP cashbox and blocks shortfall…"; probe-ws4b [12] | receipts-payments-store.ts:435-455 | Customer refund impossible in UI (see §9.3) | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-04-03 | §2.4 | Accounts: manage cashbox | Cashboxes | Create + list + statement | No edit/deactivate/close API | Daily close / cash count absent | code unique, names required | none (no cashboxes-store.test.ts) | cashboxes-store.ts:217-310 (only create + internal movement) | History capped at 500 (D-FIN-04) | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-04-04 | §2.4 | Accounts: manage bank accounts | Banks | Create + transfer + statement | No edit/deactivate API | — | code unique, same-currency transfer | bank-accounts-store.test.ts (2) | bank-accounts-store.ts:222-393 | D-FIN-04 | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-04-05 | §2.4 | Accounts: follow customer balances | AR | Yes | See TA-10-03-01a | — | — | customer-ar.test.ts | finance-balances.ts:148-200 | D-CUS-01, D-FIN-01, D-FIN-02, D-SAL-02 | TA-RBAC-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-02-04-06 | §2.4 | Accounts: follow supplier balances | AP | Yes | Not audited by WS4 | — | — | accounts-payable-breakdown.test.ts (not run) | finance-balances.ts:202-255 | AP workstream | — | NOT TESTED |
| TA-02-04-07 | §2.4 | Accounts: issue account statements | Statements | Customer statement tab + CSV in reports | Lines correct | No opening/closing/running balance | — | customer-ar.test.ts "builds chronological statement…" | customer-ar.ts:164-233; finance-reports.ts:144-160 | see TA-08-05a | TA-RBAC-01 | PARTIALLY IMPLEMENTED |
| TA-02-04-08 | §2.4 | Accounts: follow debt aging | Aging | Yes | Inconsistent with balance; no due date | — | — | customer-ar.test.ts (3 aging tests) | customer-ar.ts:259-362 | D-FIN-02, D-FIN-03 | AMB credit terms | IMPLEMENTED BUT DEFECTIVE |
| TA-02-04-09 | §2.4 | Accounts: extract financial reports | Reports | `/reports/financial` | Not audited by WS4 | — | — | finance-reports.test.ts (1 test) | finance-reports.ts | Reports workstream | CR-GL-01 | NOT TESTED |
| TA-08-01 | §8 | Integrated profile per customer | Customers | `/customers/[id]` tabs overview/invoices/returns/receipts/statement/activity | Partly | Missing last transaction, item purchase history | — | none (UI) | customer-details-view.tsx:39-47 | see sub-rows | — | PARTIALLY IMPLEMENTED |
| TA-08-02.a | §8 data | Name | Customers | Yes (EN+AR) | Required | — | required both | customers-store.test.ts "creates a customer" | customers-store.ts:232-234 | browser-local | — | FULLY IMPLEMENTED |
| TA-08-02.b | §8 data | Phone | Customers | Yes | Stored | — | no format check (annex silent) | customers-store.test.ts "creates a customer" | types/customer.ts:23 | Optional, unvalidated | — | FULLY IMPLEMENTED |
| TA-08-02.c | §8 data | Address | Customers | Yes (EN/AR) | Stored | — | none | same | types/customer.ts:27-28 | — | — | FULLY IMPLEMENTED |
| TA-08-02.d | §8 data | Tax number — optional | Customers | Yes | Optional | — | none | same | types/customer.ts:26 | — | — | FULLY IMPLEMENTED |
| TA-08-02.e | §8 data | Other basic data | Customers | email, WhatsApp, country, notes, status, code | Stored | — | code uniqueness | customers-store.test.ts | types/customer.ts:17-38 | Seed scalars totalSales/totalReceipts (12,500/8,000) not backed by transactions; not displayed | — | FULLY IMPLEMENTED |
| TA-08-03.a | §8 record | Purchases (what the customer bought) | Customers | Only an invoices tab (number/date/total) | No item-level purchase history | — | — | none | customer-details-view.tsx:332-368 | No items/qty view per customer | AMB: "purchases" = items vs invoices | PARTIALLY IMPLEMENTED |
| TA-08-03.b | §8 record | Invoices | Customers | Posted invoices tab | Posted only | Drafts/cancelled hidden | — | customer-ar.test.ts "ignores draft invoices…" | customer-details-view.tsx:76-84 | useMemo deps `[customer]` → may go stale until remount (suspected S-05) | — | PARTIALLY IMPLEMENTED |
| TA-08-03.c | §8 record | Payments | Customers | Receipts tab | Tab includes receipts tied to cancelled invoices; summary/statement exclude them | Inconsistent | — | none | customer-details-view.tsx:93-105 vs customer-ar.ts:113-123 | D-CUS-02, D-FIN-01 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-08-03.d | §8 record | Returns | Customers | Returns tab (posted) | Credit = unit net × qty | OK | — | customer-ar.test.ts "computes outstanding…" | customer-details-view.tsx:86-92; customer-ar.ts:55-79 | — | — | FULLY IMPLEMENTED |
| TA-08-04.a | §8 record | Amount due | Customers/AR | KPI per currency on detail; mixed sum on directory | max(0, inv − ret − rct) per currency | Seed AR not backed by stock | — | customer-ar.test.ts "computes outstanding…" | customer-ar.ts:103-162 | D-CUS-01, D-SAL-02, D-FIN-01 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-08-04.b | §8 record | Last transaction | Customers | **Absent** | none | none | — | none | grep "last transaction/آخر تعامل" → only supplier types | — | — | NOT IMPLEMENTED |
| TA-08-05.a | §8 record | Account statement | Customers/AR | Statement tab (date, op, debit, credit) | Lines correct; sums reconcile when no surplus (probe [9]) | No opening balance, running balance, closing balance, period filter, print on detail page; USD+EGP lines mixed in one table | — | customer-ar.test.ts "builds chronological statement…" | customer-ar.ts:164-233; customer-details-view.tsx:440-491 | CSV only in `/reports/financial` | — | PARTIALLY IMPLEMENTED |
| TA-08-05.b | §8 record | Operations log | Customers | Activity tab | Shows only `entityType === "customer"` (master edits) | Customer's invoices/receipts/returns are not in its log | — | client-activity-store.test.ts (not customer specific) | customer-details-view.tsx:113-121 | Client-local log | — | PARTIALLY IMPLEMENTED |
| TA-09-00 | §9 | Full sales cycle | Sales | Yes | quote→invoice→stock→receipt→return wired | Cancel paths corrupt stock/AR | — | full-process-journey-e2e.test.ts (not run) | see rows | D-SAL-01, D-FIN-01, D-SAL-03 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-01-01 | §9.1 | Create quotation | Quotations | Yes | Number reuse after draft delete | — | customer exists, lines ≥1 | quotations-store.test.ts "creates draft quotation with line totals" | quotations-store.ts:246-251, 293-328, 383-400 | D-SAL-05 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-01-02.a | §9.1 | Add items, quantities, prices | Quotations | Yes | Duplicate item lines accepted (invoice rejects them) | Accepted quote with duplicate lines cannot convert | qty>0, price>0, discount≥0 | quotations-store.test.ts "rejects zero unit price…", "updates draft quotation lines" | quotations-store.ts:253-283 (no `seen` set) vs sales-invoices-store.ts:217-223 | D-SAL-06 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-01-02.b | §9.1 | Calculate totals | Quotations | Yes | Σ max(0, qty×price − discount), unrounded floats; discount absolute only; no tax | — | — | quotations-store.test.ts "creates draft quotation with line totals" | quotations-store.ts:169-175 | D-SAL-08 (float); tax/settings absent | AMB "per system settings" | PARTIALLY IMPLEMENTED |
| TA-09-01-03 | §9.1 | Generate PDF | Quotations | "PDF" button | Downloads a **.html** print layout; user must "Save as PDF" in the browser. Real PDF builder `quotation-pdf.ts` used only by tests | Indirect | — | annex-six-cycles-acceptance.test.ts uses `downloadQuotationPdf` (not wired in UI) | document-print.ts:36-58; document-export-menu.tsx:183; i18n/document-export.ts:34 | Hint text is honest | — | PARTIALLY IMPLEMENTED |
| TA-09-01-04 | §9.1 | Send quotation via WhatsApp | Quotations | Button opens "needs server gateway — not available" dialog; "Mark sent" is a separate status action | No send | — | — | none | quotations-directory.tsx:430-445, 838-860; i18n/quotations.ts:82-83 | UI honest (no fake success) | CR-MSG-01 | BLOCKED BY CHANGE REQUEST |
| TA-09-01-05 | §9.1 | Send quotation via email | Quotations | Same as above | No send | — | — | none | same | UI honest | CR-MSG-01 | BLOCKED BY CHANGE REQUEST |
| TA-09-02-01 | §9.2 | Cash sale | Sales invoices | Yes | Post issues stock and auto-posts a settlement receipt to the cashbox (probe [3]: +100) | Funding fallback to a cashbox in a different currency leaves orphan draft receipt and generic error | stock, active warehouse, funding | sales-inventory.test.ts "cash post creates settlement receipt…" | sales-invoices-store.ts:317-395 | D-SAL-04; cancel defects | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-02-02 | §9.2 | Credit sale | Sales invoices | Yes | AR created (probe [3]: 300) | Cancel with linked receipts loses receipts from AR; cancel after return double-restocks | — | sales-inventory.test.ts "credit post does not create settlement receipt" | sales-invoices-store.ts:570-646 | D-FIN-01, D-SAL-01 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-02-03 | §9.2 | Bank transfer sale | Sales invoices | Yes (method only) | Auto-picks first active bank in currency, else **any** bank (probe [3]: +200) | User cannot choose the receiving account | — | none specific | sales-invoices-store.ts:329-333 | D-SAL-04 (same fallback, code-verified for bank) | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-02-04 | §9.2 | Invoice contains customer, items, qty, prices, totals per system settings | Sales invoices | Yes, plus print/PDF/Excel export | Line = max(0, qty×price − discount); fractional qty allowed for "pcs" (probe [1]); no tax; no settings governing invoice | — | see above | sales-draft-validation.test.ts; duplicate-line-integrity.test.ts | sales-invoices-store.ts:191-249 | Discount > gross silently clamped to 0; float totals | AMB tax / "system settings" | PARTIALLY IMPLEMENTED |
| TA-09-03-01 | §9.3 | Register return | Sales returns | Yes | Eligibility vs posted returns; idempotent post | Returns against seeded posted invoices restock goods never issued; posted return cannot be reversed | qty ≤ eligible, item on invoice | sales-return-domain.test.ts "rejects return greater than eligible…", "partial then another partial…" | sales-returns-store.ts:192-430 | D-SAL-03, D-SAL-01 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-03-02 | §9.3 | Return items to stock per approved condition | Returns/Inventory | sellable / damaged / quarantine | sellable → +stock in chosen warehouse; damaged/quarantine → **no stock record anywhere** (probe [8]: 0), yet full AR credit | No damaged/quarantine location; no approval step beyond draft→post | — | sales-inventory.test.ts "damaged return does not restock ledger qty" | sales-returns-store.ts:374-386 | Damaged goods untracked | AMB "approved condition" | PARTIALLY IMPLEMENTED |
| TA-09-03-03 | §9.3 | Update stock quantity | Returns/Inventory | Yes | Correct on its own (probe [5]: 6→8) | Later invoice cancel re-receives full qty (probe [5]: 12 instead of 10) | — | sales-return-domain.test.ts "multi-item return restocks…" | sales-returns-store.ts:372-393; sales-invoices-store.ts:601-614 | D-SAL-01 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-09-03-04 | §9.3 | Update customer account | Returns/AR | Yes | Return credit reduces outstanding; cash-invoice return → "credit surplus" (probe [7]: 50) | No way to refund or apply the surplus; credit vanishes if invoice later cancelled | — | customer-ar.test.ts "computes outstanding…" | customer-ar.ts:55-101; finance-balances.ts:167-172 | — | DEC (refund policy) | PARTIALLY IMPLEMENTED |
| TA-09-03-05 | §9.3 | Record financial effect of return | Returns/Finance | Credit column on returns list | `financialCreditAmount` snapshot = unit net × qty, rounded 2dp | No credit note document, no cash/bank refund, no GL | — | none asserting `financialCreditAmount` (sales-return-domain checks stock) | sales-returns-store.ts:105-125, 395-404 | Code comment treats cash refund as "OUT_OF_SCOPE §10.3", which is the code's own reading, not the annex's | CR-GL-01; DEC refund | PARTIALLY IMPLEMENTED |
| TA-10-01-01 | §10.1 | Daily cash movement | Cashboxes | Movement list per cashbox with date-range filter | Movement `at` = posting time, not voucher date (probe [3]) | No daily open/close totals; history capped at 500 | — | none | cashboxes-store.ts:274-310; cashboxes-directory.tsx:124-190 | D-FIN-04, D-FIN-05 | — | PARTIALLY IMPLEMENTED |
| TA-10-01-02.a | §10.1 | Cash receipts | Cashboxes | Via receipts | Party first, then treasury, with compensating rollback | OK | currency match, funding required | receipts-payments-store.test.ts "updates cashbox and customer totalReceipts on post" | receipts-payments-store.ts:502-679 | Browser-local, not ACID | — | FULLY IMPLEMENTED |
| TA-10-01-02.b | §10.1 | Cash payments | Cashboxes | Via payments | Negative balance blocked (probe-ws4b [12]) | OK | insufficient-funds preflight | receipts-payments-store.test.ts "picks funded EGP cashbox and blocks shortfall…" | cashboxes-store.ts:286-289; receipts-payments-store.ts:452-454 | — | — | FULLY IMPLEMENTED |
| TA-10-01-03.a | §10.1 | Current balance | Cashboxes | Yes | Scalar maintained by each movement; cannot go negative | OK | — | receipts-payments-store.test.ts | cashboxes-store.ts:286-306 | Opening balance at create = "adjustment" | — | FULLY IMPLEMENTED |
| TA-10-01-03.b | §10.1 | Cashbox statement | Cashboxes | Expandable movements with balanceAfter; CSV in reports | Keeps only the latest 500 movements (probe-ws4c: 520 posted, 500 kept, opening line lost) | No opening balance for a period | — | finance-reports.test.ts (bank only) | cashboxes-store.ts:303 | D-FIN-04, D-FIN-05 | — | PARTIALLY IMPLEMENTED |
| TA-10-02-01 | §10.2 | Manage bank accounts | Banks | Create, list | No edit/deactivate/close functions | — | code unique | none for create | bank-accounts-store.ts:222-280 | — | — | PARTIALLY IMPLEMENTED |
| TA-10-02-02.a | §10.2 | Record bank movements | Banks | Via vouchers/transfers | Only receipt/payment/transfer; no manual bank charges/interest entry | — | — | sales-settlement-ar.test.ts | bank-accounts-store.ts:282-322 | D-FIN-04, D-FIN-05 | — | PARTIALLY IMPLEMENTED |
| TA-10-02-02.b | §10.2 | Track balances | Banks | Yes | Correct; negative blocked | OK | — | bank-accounts-store.test.ts "transfers same-currency balances…" | bank-accounts-store.ts:294-297 | — | — | FULLY IMPLEMENTED |
| TA-10-02-03.a | §10.2 | Bank transfers | Banks | Transfer modal | Both sides posted with shared xfer id; same currency only (probe [12]) | No cash↔bank deposit/withdrawal, no reversal, no document date (always now) | amount>0, different accounts, same currency, funds | bank-accounts-store.test.ts (2) | bank-accounts-store.ts:324-393 | — | AMB scope of "التحويلات البنكية" | PARTIALLY IMPLEMENTED |
| TA-10-02-03.b | §10.2 | Bank statements | Banks | Expandable movements + reports | Same 500 cap | — | — | finance-reports.test.ts "lists bank transfer movements…" | bank-accounts-store.ts:311 | D-FIN-04 | — | PARTIALLY IMPLEMENTED |
| TA-10-03-01.a | §10.3 | Customer balances | AR | `/customer-balances` (per currency + surplus) | Correct per currency on that page; directory mixes currencies | — | — | customer-ar.test.ts | finance-balances.ts:148-200 | D-CUS-01, D-SAL-02 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-10-03-01.b | §10.3 | Payments (customer) | AR | Receipts with optional invoice link | Linked receipt cannot exceed outstanding (probe [11]); unallocated receipt > due becomes surplus | No refund / surplus application | — | receipts-payments-store.test.ts "rejects overpayment…" | receipts-payments-store.ts:286-313 | D-FIN-01 | DEC refund | PARTIALLY IMPLEMENTED |
| TA-10-03-01.c | §10.3 | Amounts due | AR | Yes | Aging total ≠ outstanding (probe [9]: 100 vs 50) | — | — | customer-ar.test.ts | customer-ar.ts:259-362 | D-FIN-02 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-10-03-02 | §10.3 | Debt aging | AR | Aging panel + reports CSV | Credit invoices only; due date = invoice date | Invoice dated yesterday is already "1–30 days overdue" (probe [9]) | — | customer-ar.test.ts "ages credit invoices after return credits", "applies unallocated receipts FIFO…", "applies invoice-linked receipts before FIFO" | customer-ar.ts:247-259, 358; accounts-payable.ts:54-64 | D-FIN-02, D-FIN-03 | AMB credit terms | IMPLEMENTED BUT DEFECTIVE |
| TA-10-03-03 | §10.3 | Customer statements | AR | Detail tab + reports CSV | See TA-08-05.a | — | — | customer-ar.test.ts | customer-ar.ts:164-233 | No running balance / opening / closing | — | PARTIALLY IMPLEMENTED |


| Final status | Rows |
|---|---|
| FULLY IMPLEMENTED | 10 (TA-08-02.a–e, TA-08-03.d, TA-10-01-02.a, TA-10-01-02.b, TA-10-01-03.a, TA-10-02-02.b) |
| PARTIALLY IMPLEMENTED | 27 |
| IMPLEMENTED BUT DEFECTIVE | 19 |
| NOT IMPLEMENTED | 1 (TA-08-04.b last transaction) |
| BLOCKED BY CHANGE REQUEST | 2 (TA-09-01-04, -05; CR-MSG-01) |
| NOT TESTED | 2 (TA-02-04-06, TA-02-04-09; other workstreams) |
| BLOCKED BY CLIENT DECISION / OUT OF SCOPE / NOT APPLICABLE | 0 |

"FULLY IMPLEMENTED" here still carries the global caveat that data is browser-local with no central database.

### Ambiguities recorded (annex silent or unclear; nothing invented)

- **AMB-WS4-01 Tax/VAT and "per system settings" (§9.2):** the code applies no tax and has no invoice settings. The annex does not specify tax, so the absence is not a defect, but the phrase "وفق إعدادات النظام" has no implementation behind it.
- **AMB-WS4-02 Credit terms / due date (§10.3 aging):** sales invoices have no due date or terms, and aging uses the invoice date. A client decision is needed.
- **AMB-WS4-03 "Approved condition" for returns (§9.3):** does damaged/quarantine stock go to a damaged-goods warehouse or bin, or get written off? Currently it is written off silently (no record).
- **AMB-WS4-04 Refunds on returns of cash/bank sales (§9.3 "financial effect"):** the code shows a credit surplus only. Classing refunds as out of scope is the code's own interpretation; this should be a DEC.
- **AMB-WS4-05 "Purchases" in the customer record (§8):** does it mean an item-level purchase history or just the invoice list?
- **AMB-WS4-06 Bank transfers (§10.2):** do they include cash↔bank deposits/withdrawals and cross-currency transfers?

---

## WS5 — Pricing & FX (§27–31), Reports (§11), Dashboard (§12), Audit log (§34), Hardware/Backup/Languages, QA, Acceptance, Deliverables, §35–36

_Rows: 233 · PARTIALLY IMPLEMENTED: 92 · IMPLEMENTED BUT DEFECTIVE: 64 · NOT IMPLEMENTED: 10 · BLOCKED BY CHANGE REQUEST: 26 · BLOCKED BY CLIENT DECISION: 1 · NOT TESTED: 36 · NOT APPLICABLE: 4_

Legend: FE = UI present; BL = business logic; BP = end-to-end process; Val = validation and error handling; Test = meaningful automated test evidence.
Final status vocabulary is the one in the brief. **FULLY IMPLEMENTED needs all of** UI, function, correct rules, complete process, error handling and meaningful tests.

### 1.1 §27 Multi-currency pricing per item

| Req ID | Annex ref | Requirement | Module | FE | BL | BP | Val | Test evidence | Source evidence | Known limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-27-01 | §27 | Multi-currency USD/EGP item pricing | Items / Price lists | Yes | Partial | Partial | Partial | none for currency rules | `src/types/catalog.ts:155-177`; `price-lists-store.ts` | Item EGP price is stored but is not FX-bound. The item form defaults FX to the hard-coded 48.50 (`item-create-drawer.tsx:175`, `items-store.ts:314`), not the approved rate. | DEC-TA2-COST-01 | PARTIALLY IMPLEMENTED |
| TA-27-02 | §27 data | Purchase cost USD | Items | Yes | Yes | Yes | Yes (numeric parse) | items-store tests (CRUD) | `catalog.ts:156` `costUsd` | — | — | PARTIALLY IMPLEMENTED (localStorage only; no FX-specific test) |
| TA-27-03 | §27 data | Purchase cost local currency when needed | Items | Yes | Defective downstream | Partial | Optional | none | `catalog.ts:157` `costEgp: number\|null` | When `costEgp` is null, the EGP margin rule uses the USD cost as EGP (D-PRC-02), and the dashboard EGP inventory total drops the item (D-DSH-02). | — | IMPLEMENTED BUT DEFECTIVE |
| TA-27-04 | §27 data | Sell price USD | Items | Yes | Yes | Yes | Yes | CRUD tests | `catalog.ts:166` | — | — | PARTIALLY IMPLEMENTED |
| TA-27-05 | §27 data | Target margin % | Items | Yes | Stored only | No | numeric | none | `catalog.ts:169` | Never read by any pricing calculation. The auto rule uses `rule.marginPct` (`automatic-repricing-store.ts:239-247`). | — | PARTIALLY IMPLEMENTED |
| TA-27-06 | §27 data | Sell price EGP | Items | Yes | Manual entry | Partial | numeric | `item-details-tabs.test.ts:121` asserts sellEgp ≠ sellUsd×FX (manual allowed) | `catalog.ts:168`; `items-store.ts:312` | Not computed in the form | — | PARTIALLY IMPLEMENTED |
| TA-27-07 | §27 data | FX used in price calculation | Items | Yes | Free-typed field | Partial | numeric | none | `items-store.ts:314` (fallback 48.5) | The item FX is not linked to the FX store, so a user can type any number. | — | PARTIALLY IMPLEMENTED |
| TA-27-08 | §27 data | Last price update date | Items | Yes | Date only | Yes | — | none | `items-store.ts:309,391` `todayIso()` = YYYY-MM-DD | No time component (probe p2 G2 `"at":"2026-12-11"`) | — | PARTIALLY IMPLEMENTED |
| TA-27-09 | §27 data | FX source/type | Items | Yes | Mislabelled | Partial | enum | none | `items-store.ts:775,789,802` | An automatic FX sync stamps `exchangeRateSource: "manual"` (probe p2 H1) | — | IMPLEMENTED BUT DEFECTIVE |
| TA-27-10 | §27 calc | EGP = USD × approved FX (automatic) | Items / Auto reprice | Partial | Yes in sync paths | Partial | FX>0 | none for sync | `items-store.ts:754-823`; `automatic-repricing-store.ts:250-260` | Applies only via FX-update confirmation or a fx_linked rule, never in the item form. Catalog and price list can diverge (D-PRC-05). | — | IMPLEMENTED BUT DEFECTIVE |
| TA-27-11 | §27 calc | Price from margin % per item/category settings | Auto reprice | Yes (rule) | Rule-level only | Partial | none | dry-run test only | `automatic-repricing-store.ts:239-247` | Uses one rule-wide margin, not the item or category margin. EGP variant is defective (D-PRC-02). | DEC (margin basis) | IMPLEMENTED BUT DEFECTIVE |
| TA-27-12 | §27 calc | Keep FX used at last pricing (trace reason/date) | Items / Price history | Partial | Defective | Partial | — | none | `price-history-store.ts:119-138` | "Old FX" is always the current FX (D-PRC-01). Item history has no user and no time. | — | IMPLEMENTED BUT DEFECTIVE |

### 1.2 §28 FX management screen

| Req ID | Annex ref | Requirement | Module | FE | BL | BP | Val | Test | Source | Limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-28-01 | §28 | Dedicated FX screen | Exchange rates | Yes | — | Yes | — | none UI | `src/components/pricing/exchange-rates-directory.tsx` | — | — | PARTIALLY IMPLEMENTED (no tests) |
| TA-28-02 | §28 | Show current approved USD rate | Exchange rates | Yes (table + "USD 100 → EGP") | Yes `getRateAsOf(today)` | Yes | — | none | `exchange-rates-store.ts:159-170` | The table and dashboard card sort by effectiveDate, so a future-dated rate is shown on top as if current while conversions still use today's rate. There is no "approval" concept. | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-28-03 | §28 | Update USD rate | Exchange rates | Yes | Yes | Yes | rate>0 only; any effective date accepted (past/future, duplicates) | none | `exchange-rates-store.ts:191-243` | Backdating retroactively restates historical reports (D-RPT-05) | CR-AUTH-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-28-04 | §28 | Record update date/time & user | Exchange rates | Yes | Yes (session actor, ISO) | Yes | — | none | `exchange-rates-store.ts:200-214` | The actor is the demo session user, not an authenticated user | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-28-05 | §28 | Keep previous FX history | Exchange rates | Yes | Yes (append-only in UI) | Yes | — | none | `exchange-rates-store.ts:215` | localStorage, so it can be edited or cleared | CR-BK-01 | PARTIALLY IMPLEMENTED |
| TA-28-06 | §28 | Know rate used at each repricing | Price history | Yes (columns) | Defective | Partial | — | none | `price-history-store.ts:119-138` | Old FX = new FX = current FX. Price-list rows store no rate (D-PRC-01). | — | IMPLEMENTED BUT DEFECTIVE |
| TA-28-07 | §28 | Approved FX is basis for auto pricing | Auto reprice | Yes | Inconsistent | Partial | — | none | `exchange-rates-directory.tsx:58-84` | Catalog sync uses the newly entered rate (`pendingRate`) even when it is not yet effective, while price lists use today's rate (D-PRC-05) | — | IMPLEMENTED BUT DEFECTIVE |

### 1.3 §29 Automatic repricing

| Req ID | Annex ref | Requirement | Module | FE | BL | BP | Val | Test | Source | Limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-29-01 | §29 | Reprice on FX update | FX → Auto reprice | Yes (confirm dialog after save) | Partial | Partial | try/catch toast | none | `exchange-rates-directory.tsx:41-84` | The FX-save path applies **all** active fx_linked rules and syncs **all** catalog items. It has no preview and no item selection. | — | IMPLEMENTED BUT DEFECTIVE |
| TA-29-02 | §29 | Recalculate EGP sell prices | Auto reprice | Yes | Yes for fx_linked | Partial | FX missing → skip | dry-run test | `automatic-repricing-store.ts:250-260`, `items-store.ts:771` | Divergence between catalog and price list (D-PRC-05) | — | PARTIALLY IMPLEMENTED |
| TA-29-03 | §29 | Keep USD sell when needed | Auto reprice | Implicit | Yes (USD untouched by EGP rule) | Yes | — | none | `automatic-repricing-store.ts:261-265` | — | — | PARTIALLY IMPLEMENTED |
| TA-29-04 | §29 | Keep item's defined margin | Auto reprice | No item-level | No | No | — | none | `automatic-repricing-store.ts:239-247` (rule.marginPct) | Item `targetMarginPct` is ignored | — | NOT IMPLEMENTED |
| TA-29-05 | §29 | Select items to reprice | Auto reprice page | Yes (checkbox per preview line) | Yes `itemIds` filter | Yes on the rule page; **No** on the FX-save path | — | none | `automatic-repricing-directory.tsx:60-95`; `automatic-repricing-store.ts:277-282` | — | — | PARTIALLY IMPLEMENTED |
| TA-29-06 | §29 | Preview before commit | Auto reprice page | Yes | Yes (dry-run recomputed at apply) | Partial | — | `pricing-store.test.ts:98` (dry-run does not mutate) | `automatic-repricing-store.ts:268-300` | No preview on the FX-save path | — | PARTIALLY IMPLEMENTED |
| TA-29-07 | §29 | Commit only after confirmation by authorized user | Auto reprice | Confirm dialog (rule page; FX page) | No authorization | — | — | none | no permission check in `src/components/pricing/*` | Any session can apply | CR-AUTH-01 | BLOCKED BY CHANGE REQUEST |
| AUD-PRC-01 | §29 / §35 | Re-applying the same repricing must not duplicate effects or history | Auto reprice | — | Price idempotent, history not | — | — | none | `price-lists-store.ts:315-345` (no unchanged-skip) | Every re-apply writes no-op history rows 910→910 (probe p2 D2) | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-PRC-02 | §30 exclusions applied to §29 | Auto reprice honours "protected from auto update" | Auto reprice | — | Only fx_linked checks `excludeFromFxReprice` | — | — | none | `automatic-repricing-store.ts:284` | A margin_on_cost rule reprices protected items | — | IMPLEMENTED BUT DEFECTIVE |

### 1.4 §30 Bulk price updates

| Req ID | Annex ref | Requirement | Module | FE | BL | BP | Val | Test | Source | Limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-30-01 | §30 | Bulk price update tools | Bulk | Yes | Partial | Partial | — | `pricing-store.test.ts:78` | `bulk-price-updates-store.ts` | Operates on **price-list rows only**. Catalog item sellUsd/sellEgp are never bulk-updated. | — | PARTIALLY IMPLEMENTED |
| TA-30-02 | §30 | Raise prices by % | Bulk | Yes | Yes (round 2dp) | Defective (stale) | none on value | test (+% happy path) | `bulk-price-updates-store.ts:118-125, 184-211` | Stale preview (D-PRC-03) | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-PRC-03 | §30 | Lower prices by % | Bulk | Yes (negative value) | Yes, clamps ≥0 | Defective (stale) | no bound (−150% → 0) | none | `bulk-price-updates-store.ts:157` | Same stale-preview defect | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-PRC-04 | §30 | Specify required % | Bulk | Yes | Yes | Yes | `Number(value) \|\| 0`, so blank or invalid silently becomes 0 % | none | `bulk-price-updates-directory.tsx:121-125` | — | — | PARTIALLY IMPLEMENTED |
| AUD-PRC-05 | §30 | Preview old vs new before approval | Bulk | Yes | Yes | Defective | — | test | store `previewLines` | The preview is frozen. Apply writes the frozen `newPrice` regardless of the current price (probe p2 F4: manual 10 → 1048.95). | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-PRC-06 | §30 | Approve change collectively | Bulk | "Apply" button | Yes, `already-applied` guard per job | Partial | — | test | `bulk-price-updates-directory.tsx:134-142, 282-289` | **No confirmation dialog** and no authorization. Two jobs from the same base both apply (D-PRC-03). | CR-AUTH-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-30-03 | §30 category | Update by category | Bulk | Yes (mainCategory filter) | Defective | Partial | — | none | `bulk-price-updates-directory.tsx:103-126`; store `:144` | A filter that matches no items sends `itemIds: []`, and the store then targets the **whole list** (probe p2 F1) | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-PRC-07 | §30 category | Update a selected set of items | Bulk | No item picker | `itemIds` supported in store only | No | — | none | `bulk-price-updates-directory.tsx` (no picker) | — | — | NOT IMPLEMENTED |
| AUD-PRC-08 | §30 category | Update by product type | Bulk | No | No | No | — | none | no `itemType` filter in bulk UI/store | — | — | NOT IMPLEMENTED |
| TA-30-04 | §30 brand | Update by brand / manufacturer | Bulk | Yes (manufacturer filter) | Same empty-filter defect | Partial | — | none | `bulk-price-updates-directory.tsx:107-112` | Brand master (`brands-store`) is not used, only the free-text `manufacturer` | — | IMPLEMENTED BUT DEFECTIVE |
| TA-30-05 | §30 exclusions | Manually excluded items | Items / Bulk | Single checkbox `excludeFromFxReprice` | Conflated | Partial | — | none | `item-create-drawer.tsx:990`; store `:150` | One flag stands for three annex exclusion types | — | PARTIALLY IMPLEMENTED |
| TA-30-06 | §30 exclusions | Items protected from automatic update | Items / Auto | Same flag | Not honoured by margin_on_cost | — | — | none | `automatic-repricing-store.ts:284` | — | — | IMPLEMENTED BUT DEFECTIVE |
| TA-30-07 | §30 exclusions | Items unaffected by FX change | Items | Same flag | Honoured by fx_linked and catalog sync; also (wrongly) blocks non-FX % bulk updates | Partial | — | none | `items-store.ts:768`; bulk store `:150` | A non-FX % bulk update skips FX-insensitive items, and the annex does not say they should be skipped | — | PARTIALLY IMPLEMENTED |

### 1.5 §31 Price & FX history

| Req ID | Annex ref | Requirement | Module | FE | BL | BP | Val | Test | Source | Limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-31-01 | §31 | Complete historical log of pricing changes | Price history | Yes `/price-history` | Split, truncated | Partial | — | `pricing-store.test.ts:65` | `price-history-store.ts`; `items-store.ts:390,728,804` (`slice(0,50)`) | Catalog item price changes go only to per-item history, which is capped at 50 rows (older rows deleted) and is not on `/price-history` | — | IMPLEMENTED BUT DEFECTIVE |
| TA-31-02a | §31 | Old price | Price history | Yes | Yes (price lists); not stored for item history | Partial | — | test | `price-lists-store.ts:312`; `ItemPriceHistoryEntry` has only new values | — | — | PARTIALLY IMPLEMENTED |
| TA-31-02b | §31 | New price | Price history | Yes | Yes | Yes | — | test | — | — | — | PARTIALLY IMPLEMENTED |
| TA-31-02c | §31 | % change | Price history | Computed in UI | Yes | Yes | — | none | `price-history-directory.tsx:174-203` | Not stored | — | PARTIALLY IMPLEMENTED |
| TA-31-02d | §31 | Old FX | Price history | Column | **Wrong**, always the current FX | — | — | none | `price-history-store.ts:119,133-136`; no caller passes it (grep) | probe p2 D1: oldFx 52 for a 48.5→52 change | — | IMPLEMENTED BUT DEFECTIVE |
| TA-31-02e | §31 | New FX | Price history | Column | The current FX at write time, which is right for fx_linked and meaningless for USD lists | Partial | — | none | same | — | — | PARTIALLY IMPLEMENTED |
| TA-31-03a | §31 | Date & time | Price history | Yes (ISO ms) | Yes; item history is date-only | Partial | — | none | `price-history-store.ts:125`; `items-store.ts:379` | — | — | PARTIALLY IMPLEMENTED |
| TA-31-03b | §31 | User | Price history | Yes | Yes (session actor); item history has no user | Partial | — | none | `price-history-store.ts:118,145-147` | Not authenticated | CR-AUTH-01 | PARTIALLY IMPLEMENTED |
| TA-31-03c | §31 | Reason when recorded | Price history | Summary text only | No reason input on manual edits | Partial | — | none | `summaryEn/Ar`; item `reasonEn: "Manual price update"` hard-coded (`items-store.ts:387`) | — | — | PARTIALLY IMPLEMENTED |
| TA-31-03d | §31 | Affected items | Price history | One row per item | Yes | Yes | — | test | `sourceRef` = job/rule id | — | — | PARTIALLY IMPLEMENTED |
| TA-31-04a | §31 | Change type | Price history | `source` | Yes | Yes | — | test | `types/pricing.ts:30-33` | No separate type (raise/lower/FX/margin) | — | PARTIALLY IMPLEMENTED |
| TA-31-04b | §31 | Source manual / auto / bulk | Price history | Yes | Price lists: yes. Catalog item edits and FX sync are **not** in the global log. | Partial | — | test (bulk/manual) | `price-lists-store.ts:337-351` | — | — | PARTIALLY IMPLEMENTED |
| AUD-PRC-09 | §31 | Exchange-rate history (§36 "Exchange Rate History") | FX | Yes | Yes | Yes | — | none | exchange-rates-store | localStorage | CR-BK-01 | PARTIALLY IMPLEMENTED |

### 1.6 §11 Reports

| Req ID | Annex ref | Requirement | Module | FE | BL | BP | Val | Test | Source | Limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-11-01a | §11 sales | Daily | Sales reports | Yes (auto granularity ≤21 days, override) | Yes (EGP) | Partial | — | `sales-reports-analytics.test.ts:53` | `sales-reports-analytics.ts:93-100,198-232` | Returns are not netted. Missing FX makes USD count as EGP (D-RPT-03). | — | IMPLEMENTED BUT DEFECTIVE |
| TA-11-01b | §11 sales | Weekly | Sales reports | Yes | Yes | Partial | — | same | same | same | — | IMPLEMENTED BUT DEFECTIVE |
| TA-11-01c | §11 sales | Monthly | Sales reports | Yes | Yes | Partial | — | test:68 | same | same | — | IMPLEMENTED BUT DEFECTIVE |
| TA-11-01d | §11 sales | Yearly | Sales reports | No yearly bucket (only a 1-year range total) | Partial | Partial | — | none | `SalesTrendGranularity = daily\|weekly\|monthly` (`:12`) | — | — | PARTIALLY IMPLEMENTED |
| TA-11-02a | §11 sales | By customer | Sales reports | Yes | **Mixed currency** | Partial | — | none | `sales-reports-workspace.tsx:178-212, 993-1000, 382-391` | A mixed-currency customer shows a raw USD+EGP sum, and CSV export writes it (D-RPT-02) | — | IMPLEMENTED BUT DEFECTIVE |
| TA-11-02b | §11 sales | By item | Sales/Profit reports | Yes (net-sold qty; profit-by-item revenue) | Revenue mixed currency | Partial | — | none | `profit-reports.ts:283` | D-RPT-01 | — | IMPLEMENTED BUT DEFECTIVE |
| AUD-RPT-01 | §11 sales | Invoice summary by status | Sales reports | Yes | **Sums USD and EGP, labelled USD** | — | — | none | `sales-reports-workspace.tsx:160-176, 959` | D-RPT-02 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-11-03a | §11 profit | Total sales | Profit report | Yes (USD) | Yes, USD-normalized at doc date | Yes | — | `profit-reports.test.ts:12` | `profit-reports.ts:36-45,108-187` | — | — | PARTIALLY IMPLEMENTED |
| TA-11-03b | §11 profit | Total COGS | Profit report | Yes | Estimate: last landed cost, else **current** catalog cost, not cost at the time of sale | Partial | flags `costIncomplete` | test | `profitability-math.ts` `resolveUnitCostEstimate` | A later cost edit retroactively changes past COGS | DEC-TA2-COST-01 | BLOCKED BY CLIENT DECISION |
| TA-11-03c | §11 profit | Gross profit | Profit report | Yes | Totals correct. **By item / by customer / by supplier sum EGP revenue as USD.** | Partial | — | test (math only) | `profit-reports.ts:283,360,384,562` | probe p3 B1: revenue 4950 "USD" from 100 USD + 4850 EGP, margin 99.5 % | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-11-03d | §11 profit | Net profit per recorded data | Profit report | Shown as unavailable (`netProfitAvailable:false`) | Not computed even though expense-like records exist (import costs, cash payments) | No | — | `profit-reports.test.ts:50` | `profit-reports.ts:76-77` | Honestly labelled, not mislabelled | — | NOT IMPLEMENTED |
| TA-11-04a | §11 inventory | Current inventory value | Inventory reports | Yes | Catalog-cost estimate. The EGP total omits items without `costEgp`. | Partial | — | inventory-reports tests | `inventory-reports.ts:275-350` | Feeds D-DSH-02 | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-11-04b | §11 inventory | Shortage items | Inventory reports | Yes | Yes | Yes | — | tests | `inventory-reports.ts:365` | Seed stock (D-DSH-01) | — | PARTIALLY IMPLEMENTED |
| TA-11-04c | §11 inventory | Slow-moving | Inventory reports | Yes | Yes | — | — | tests | `:459` | Not re-verified in WS5 | — | NOT TESTED |
| TA-11-04d | §11 inventory | Fast-moving | Inventory reports | Yes | Yes | — | — | tests | `:567` | Not re-verified in WS5 | — | NOT TESTED |
| TA-11-04e | §11 inventory | Stock movement | Inventory reports | Yes | Yes | Seed balances have no movements, so the ledger does not reconcile | — | tests | `inventory-stock-store.ts:155-160` | D-DSH-01 | — | IMPLEMENTED BUT DEFECTIVE |
| TA-11-04f | §11 inventory | Warehouse balances | Inventory reports | Yes | Yes | Partial | — | tests | `buildQtyPerItemReport` | Seed stock | — | PARTIALLY IMPLEMENTED |
| TA-11-05a | §11 financial | Customer statement | Finance reports | Yes | Per currency | Partial | — | customer-ar tests | `customer-ar.ts:164`; `finance-reports.ts:144` | Includes 36 fabricated posted demo invoices (D-DSH-01) | — | IMPLEMENTED BUT DEFECTIVE |
| TA-11-05b | §11 financial | Supplier statement | Finance reports | Yes | Per currency | Partial | — | tests | `finance-reports.ts:162` | Not re-verified in depth | — | PARTIALLY IMPLEMENTED |
| TA-11-05c | §11 financial | Cash movement | Finance reports | Yes | Per cashbox currency | Partial | — | finance-reports tests | `finance-reports.ts:46` | Seed opening 50k USD / 500k EGP per box, not labelled demo | — | PARTIALLY IMPLEMENTED |
| TA-11-05d | §11 financial | Bank movement | Finance reports | Yes | Per account currency | Partial | — | tests | `finance-reports.ts:66` | Seed openings | — | PARTIALLY IMPLEMENTED |
| TA-11-05e | §11 financial | Aging | Finance reports | Yes | By currency (a deprecated mixed-sum helper remains) | Partial | — | tests | `finance-reports.ts:183-217` | AR aging includes demo invoices | — | PARTIALLY IMPLEMENTED |

### 1.7 §12 Dashboard

| Req ID | Annex ref | Requirement | Module | FE | BL | BP | Val | Test | Source | Limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TA-12-00 | §12 | Main dashboard of KPIs per user permissions | Dashboard | Yes | Store-derived but **stores auto-seeded with fabricated posted docs** | — | — | **No test calls `buildDashboardKpis`** | `dashboard-home.tsx`; `mock-dashboard-ops.ts` | D-DSH-01 | CR-AUTH-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-12-01 | §12 | Total sales | Dashboard KPI | Yes | Posted invoices minus returns, EGP at doc-date FX; responds to range | Partial | null when FX missing | none | `dashboard-metrics.ts:123-173` | Not reconcilable with `/reports/sales` (which does not net returns), even though the KPI links there. Figures come from demo invoices on a fresh install. | — | IMPLEMENTED BUT DEFECTIVE |
| TA-12-02 | §12 | Total purchases | Dashboard | **No KPI.** Purchases are not plotted either; they only enter the "Profit" line as a deduction. | — | — | — | none | `dashboard-metrics.ts:27-33` (6 KPIs, none purchases) | — | — | NOT IMPLEMENTED |
| TA-12-03 | §12 | Stock value | Dashboard KPI | Yes | **Omits items without costEgp** | — | — | none | `dashboard-metrics.ts:241-254` | probe p1/p3: shows 263,729 EGP; full value is 104,937 USD ≈ 5.09 M EGP (D-DSH-02) | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-12-04 | §12 | Customer balances | Dashboard | **No widget** | — | — | — | none | dashboard-home composition | — | — | NOT IMPLEMENTED |
| TA-12-05 | §12 | Supplier balances | Dashboard | **No widget** | — | — | — | none | same | — | — | NOT IMPLEMENTED |
| TA-12-06 | §12 | Cash movement | Dashboard | "Liquidity" KPI = cash + bank **balances** (not movement), current FX, not period-aware | Partial | — | — | none | `dashboard-metrics.ts:256-267` | Seed opening balances; USD silently dropped when FX missing and EGP > 0 | — | PARTIALLY IMPLEMENTED |
| TA-12-07 | §12 | Bank movement | Dashboard | Merged into Liquidity | Partial | — | — | none | same | — | — | PARTIALLY IMPLEMENTED |
| TA-12-08 | §12 | Profits | Dashboard KPI + trend line | Yes | KPI = gross-profit estimate (correctly labelled). The **trend "Profit (EGP)" line = sales − purchases.** | — | — | `dashboard-sales-trend.test.ts` (does not challenge the label) | `dashboard-sales-trend.ts:120`; `sales-trend-chart.tsx:241` | D-DSH-03 | DEC-TA2-COST-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-12-09 | §12 | Shortage items | Dashboard KPI (count) | Yes | Real ledger vs minStock | — | — | none | `dashboard-metrics.ts:295` | Count from seeded ledger (13 on a fresh install) | — | PARTIALLY IMPLEMENTED |
| TA-12-10 | §12 | Best sellers | Dashboard | `best-sellers-card.tsx` exists but is **not mounted** (grep: no `<BestSellersCard`) | — | — | — | none | `dashboard-home.tsx` | — | — | NOT IMPLEMENTED |
| TA-12-11 | §12 | Recent operations | Dashboard card | Yes (top 5 sales and purchase invoices, range-filtered) | Store-derived | Partial | null EGP when FX missing | none | `recent-operations-card.tsx:95-139` | Excludes receipts, payments, stock ops, returns. Rows on a fresh install are demo invoices. | — | PARTIALLY IMPLEMENTED |
| TA-12-12 | §12 | Show by user permission | Dashboard | No filtering at all (not even FE persona) | — | — | — | none | grep `permission\|persona` in `src/components/dashboard` returns nothing | — | CR-AUTH-01 | NOT IMPLEMENTED |
| TA-12-13 | §12 | Period filter recomputes metrics | Dashboard | Yes | Total sales, gross profit, category donut and recent ops recompute. Sales trend uses only the period **end**. Liquidity, inventory, shipments, shortages and FX are point-in-time and say so only in tooltips. | Partial | — | none | `dashboard-home.tsx:29-62`; `sales-trend-chart.tsx:53-65` | The registry note "does not recompute (CF-10)" is outdated, since recompute now works for 4 widgets | — | PARTIALLY IMPLEMENTED |

### 1.8 §34 Audit log

Events: each annex bullet was checked for a `logClientActivity` call that lands in `client-activity-store`, which is what `/audit-log` reads (`audit-log-directory.tsx:26`).

| Req ID | Annex ref | Requirement | FE | Writes to /audit-log? | Old/new captured? | Source evidence | Final status |
|---|---|---|---|---|---|---|---|
| TA-34-01 | §34 | Audit log of sensitive ops | `/audit-log` with filters | Partial | Rarely | `client-activity-store.ts`; cap `:114` `slice(0, 500)` (older events silently deleted) | IMPLEMENTED BUT DEFECTIVE |
| TA-34-02.01 | §34 | Add record | — | Most create paths yes (items, customers, suppliers, invoices, receipts, users, FX, rules) | No | grep list of 35 lib files | PARTIALLY IMPLEMENTED |
| TA-34-02.02 | §34 | Edit record | — | Customers, sales invoices, users, company settings: yes. **Items: no** (`items-store.ts` logs only create:483 and delete:604). **Suppliers: no** (update goes to the separate `supplier-audit` store, `suppliers-store.ts:323`). | No | as cited | IMPLEMENTED BUT DEFECTIVE |
| TA-34-02.03 | §34 | Delete record | — | Items delete, price list delete: yes. Supplier delete goes to supplier-audit only. | No | `items-store.ts:604`; `suppliers-store.ts:551` | PARTIALLY IMPLEMENTED |
| TA-34-02.04 | §34 | Add/edit item | — | Add yes, **edit no** | No | probe p2 G1: 0 events after an item price edit | IMPLEMENTED BUT DEFECTIVE |
| TA-34-02.05 | §34 | Edit item price | — | Price-list price: yes (`stampActivity`). **Catalog item price: no.** | No (summary only) | `price-lists-store.ts:200-214,352-357` | IMPLEMENTED BUT DEFECTIVE |
| TA-34-02.06 | §34 | Change FX rate | — | Yes | **Yes** (detailBefore/After) | `exchange-rates-store.ts:218-241` | PARTIALLY IMPLEMENTED (no tests) |
| TA-34-02.07 | §34 | Reprice items | — | Yes (1 summary event per apply). The FX-save catalog sync logs nothing globally. | No (per-row detail in price history) | `automatic-repricing-store.ts:342-351`; `items-store.ts:754-823` | PARTIALLY IMPLEMENTED |
| TA-34-02.08 | §34 | Bulk price update | — | Yes (apply). Preview jobs are not logged. | No | `bulk-price-updates-store.ts:216-226` | PARTIALLY IMPLEMENTED |
| TA-34-02.09 | §34 | Issue stock | — | Yes | No | `inventory-stock-store.ts:485` | PARTIALLY IMPLEMENTED |
| TA-34-02.10 | §34 | Add stock | — | Yes (receive and opening balance via receive) | No | `:421`, `:525-545` | PARTIALLY IMPLEMENTED |
| TA-34-02.11 | §34 | Transfer stock | — | Yes | No | `:628,724` | PARTIALLY IMPLEMENTED |
| TA-34-02.12 | §34 | Adjust stock quantities | — | Via stocktaking events | No | `stocktaking-store.ts:362-375` | PARTIALLY IMPLEMENTED |
| TA-34-02.13 | §34 | Create invoice | — | Sales and purchase: yes | No | sales-invoices-store, purchase-invoices-store | PARTIALLY IMPLEMENTED |
| TA-34-02.14 | §34 | Edit invoice | — | Sales: yes. Purchase-invoice edit: not found. | No | grep (purchase-invoices-store actions: create, convert, post) | PARTIALLY IMPLEMENTED |
| TA-34-02.15 | §34 | Cancel invoice | — | Sales cancel: yes. PI void: not logged in store action list. | No | sales-invoices-store `cancel` | PARTIALLY IMPLEMENTED |
| TA-34-02.16 | §34 | Record payment | — | Receipts/payments create/post/void: yes | No | receipts-payments-store | PARTIALLY IMPLEMENTED |
| TA-34-02.17 | §34 | Edit customer data | — | Yes | No | customers-store `update` | PARTIALLY IMPLEMENTED |
| TA-34-02.18 | §34 | Edit supplier data | — | **No** (supplier-local audit only) | field names only | `suppliers-store.ts:310-331` | IMPLEMENTED BUT DEFECTIVE |
| TA-34-02.19 | §34 | Change permissions | — | Demo persona switch not logged. No real permission model. | No | `demo-persona-store.ts:168` | BLOCKED BY CHANGE REQUEST (CR-AUTH-01) |
| TA-34-02.20 | §34 | Change system settings | — | Company, numbering, hardware settings: yes | No | settings stores | PARTIALLY IMPLEMENTED |
| TA-34-03.1 | §34 data | User | Session actor (id, bilingual name, role) | — | — | `client-activity-store.ts` | PARTIALLY IMPLEMENTED (unauthenticated; CR-AUTH-01) |
| TA-34-03.2 | §34 data | Operation type | `action` | — | — | — | PARTIALLY IMPLEMENTED |
| TA-34-03.3 | §34 data | Module | `entityType` (inconsistent: `stock`, `price_list`, `supplier`, `browser_backup`…) | — | — | — | PARTIALLY IMPLEMENTED |
| TA-34-03.4 | §34 data | Affected record | `entityId` (stock events use itemId only, not movement id) | — | — | `inventory-stock-store.ts:360-366` | PARTIALLY IMPLEMENTED |
| TA-34-03.5 | §34 data | Old value | Field exists; populated in 2 places (FX, import-shipment status) | — | — | grep `detailBefore` | IMPLEMENTED BUT DEFECTIVE |
| TA-34-03.6 | §34 data | New value | same | — | — | same | IMPLEMENTED BUT DEFECTIVE |
| TA-34-03.7 | §34 data | Date & time | ISO with ms | — | — | `activityTimestampIso` | PARTIALLY IMPLEMENTED |
| TA-34-03.8 | §34 data | IP when available | Always `null`, documented as browser-only and not displayed. Honest. | — | — | `client-activity-store.ts` IP comment | BLOCKED BY CHANGE REQUEST (needs backend, CR-AUTH-01) |
| TA-34-03.9 | §34 data | Details | summaryEn/Ar | — | — | — | PARTIALLY IMPLEMENTED |
| TA-34-04 | §34 | Management review who/when/what | Filters (module, action, range) | Partial | — | The 500-row cap and localStorage tampering defeat the purpose | IMPLEMENTED BUT DEFECTIVE |

### 1.9 Hardware / Backup / Languages

| Req ID | Annex ref | Requirement | FE | BL/BP | Source | Limitations | CR/DEC | Final status |
|---|---|---|---|---|---|---|---|---|
| TA-HW-01 | Hardware | Barcode scanner | Settings field "scanner model" only | No device API (no WebHID/Serial/USB); keyboard-wedge input works implicitly in text fields | `hardware-settings-workspace.tsx:22-55` | — | CR-HW-01 | BLOCKED BY CHANGE REQUEST |
| TA-HW-02 | Hardware | Invoice printer | Browser `window.print` / HTML export | No printer integration | `document-print.ts:64` | — | CR-HW-01 | BLOCKED BY CHANGE REQUEST |
| TA-HW-03 | Hardware | Barcode printer | Code128 SVG embedded in documents | No label-printer integration | `barcode-code128.ts`, `document-html.ts` | — | CR-HW-01 | BLOCKED BY CHANGE REQUEST |
| TA-BK-01 | Backup | Automatic daily backups | None | None | — | — | CR-BK-01 | BLOCKED BY CHANGE REQUEST |
| TA-BK-02 | Backup | Suitable storage | Downloaded CSV file only | — | `browser-backup.ts` | — | CR-BK-01 | BLOCKED BY CHANGE REQUEST |
| TA-BK-03 | Backup | Restore capability | Manual CSV/JSON import of localStorage keys | Shape-only validation; non-atomic; merge not replace; IndexedDB blobs excluded; in-memory stores not reloaded; disclaimer text not rendered | `browser-backup.ts:90-204`; `backup-restore-workspace.tsx:68-91` | D-BK-01..03 | CR-BK-01 | IMPLEMENTED BUT DEFECTIVE |
| TA-BK-04 | Backup | Backup protection | None (plain-text CSV with all business data) | — | — | — | CR-BK-01 | BLOCKED BY CHANGE REQUEST |
| TA-BK-05 | Backup | Hosting fees clause | n/a | — | — | Commercial clause | — | NOT APPLICABLE |
| TA-LANG-01 | Languages | Arabic | Yes | i18n dictionaries | `src/i18n/*` | Some literal `locale === "ar" ? … : …` strings inline; not exhaustively verified | — | PARTIALLY IMPLEMENTED |
| TA-LANG-02 | Languages | English | Yes | same | same | — | — | PARTIALLY IMPLEMENTED |
| TA-LANG-03 | Languages | RTL/LTR direction | Yes (prefs boot script) | — | preferences.ts | The dashboard forces `dir="ltr"` on KPI and grids (reference order), by design | — | PARTIALLY IMPLEMENTED (no automated RTL test) |
| TA-LANG-04 | Languages | Languages settings page | Page with notes + topbar LanguageSelector | — | `languages-settings-workspace.tsx` | — | — | PARTIALLY IMPLEMENTED |

### 1.10 Testing & QA (14 test types + fix obligation)

Repo evidence: 116 `*.test.ts` files (node:test via tsx, unit/integration level on store logic), plus ad-hoc Chrome scripts in `scripts/*.mjs`. Playwright is a dependency, but there is no `*.spec.ts` and no config.

| Req ID | Test type | Evidence | Final status |
|---|---|---|---|
| TA-QA-01 | Functional | Unit tests on stores; none on the defects in §4 | PARTIALLY IMPLEMENTED |
| TA-QA-02 | User flow | `full-process-journey-e2e.test.ts` (store-level, not UI); `scripts/full-process-chrome-walk.mjs` (ad-hoc) | PARTIALLY IMPLEMENTED |
| TA-QA-03 | Inventory | Many inventory suites | PARTIALLY IMPLEMENTED |
| TA-QA-04 | Sales | sales-inventory, sales-return-domain, sales-settlement-ar tests | PARTIALLY IMPLEMENTED |
| TA-QA-05 | Purchase | purchase-orders/invoices tests | PARTIALLY IMPLEMENTED |
| TA-QA-06 | Import cost | import-landed-cost, import-costs-store tests | PARTIALLY IMPLEMENTED |
| TA-QA-07 | Customer | customers-store, customer-ar tests | PARTIALLY IMPLEMENTED |
| TA-QA-08 | Supplier | supplier suites | PARTIALLY IMPLEMENTED |
| TA-QA-09 | Accounting | accounting-* suites (FE only) | PARTIALLY IMPLEMENTED |
| TA-QA-10 | Reports | profit/sales/inventory/finance report tests exist but **miss mixed-currency and FX-missing cases** (D-RPT-01..03 pass undetected) | IMPLEMENTED BUT DEFECTIVE |
| TA-QA-11 | Permissions | None (no RBAC) | BLOCKED BY CHANGE REQUEST (CR-AUTH-01) |
| TA-QA-12 | API | APIs return 501 | BLOCKED BY CHANGE REQUEST |
| TA-QA-13 | Backup & restore | `browser-backup.test.ts`: 3 cases (CSV round trip, legacy JSON, reject empty). No restore-integrity, partial-failure or reload tests. | PARTIALLY IMPLEMENTED |
| TA-QA-14 | Device integration | None | BLOCKED BY CHANGE REQUEST (CR-HW-01) |
| TA-QA-15 | Fix in-scope defects before delivery | Open P0/P1 defects in §4 | NOT IMPLEMENTED |

### 1.11 Acceptance Criteria (basic) — WS5 view

Items outside WS5's verification scope are **NOT TESTED** here; other workstreams cover them.

| Req ID | Criterion | WS5 finding | Final status |
|---|---|---|---|
| TA-AC-01 | Login | No authentication | BLOCKED BY CHANGE REQUEST (CR-AUTH-01) |
| TA-AC-02 | Users & permissions mgmt | Users settings store is local; no enforcement | BLOCKED BY CHANGE REQUEST (CR-AUTH-01) |
| TA-AC-03 | Item management | Item edit not audited; price fields not FX-bound | PARTIALLY IMPLEMENTED |
| TA-AC-04 | Item search | — | NOT TESTED |
| TA-AC-05 | Marine engines | — | NOT TESTED |
| TA-AC-06 | Link spares to engines | — | NOT TESTED |
| TA-AC-07 | Warehouses | — | NOT TESTED |
| TA-AC-08 | Stock in/out/transfer | Logged to audit; seed balances without movements on a fresh install | PARTIALLY IMPLEMENTED |
| TA-AC-09 | Stocktaking | — | NOT TESTED |
| TA-AC-10 | Purchase orders | `/purchase-orders/[id]` still imports `PURCHASE_ORDERS` from `config/mock-dashboard` (noted only) | NOT TESTED |
| TA-AC-11 | Suppliers | Supplier edits missing from the global audit | NOT TESTED (functional) |
| TA-AC-12 | Shipment data | Seeded with 11 demo shipments on a fresh install | NOT TESTED (functional) |
| TA-AC-13 | Import cost allocation | — | NOT TESTED |
| TA-AC-14 | Customers | — | NOT TESTED |
| TA-AC-15 | Quotations | — | NOT TESTED |
| TA-AC-16 | Sales invoices | 36 fabricated posted invoices injected on a fresh install | NOT TESTED (functional); see D-DSH-01 |
| TA-AC-17 | Returns | — | NOT TESTED |
| TA-AC-18 | Cashbox | Seed opening balances unlabelled | NOT TESTED |
| TA-AC-19 | Bank accounts | Seed opening balances unlabelled | NOT TESTED |
| TA-AC-20 | Customer & supplier balances | AR inflated by demo invoices (46,777 USD on a fresh install, probe p1) | IMPLEMENTED BUT DEFECTIVE |
| TA-AC-21 | Basic reports | Mixed-currency misstatements D-RPT-01/02 | IMPLEMENTED BUT DEFECTIVE |
| TA-AC-22 | Permissions operating | None | BLOCKED BY CHANGE REQUEST (CR-AUTH-01) |
| TA-AC-23 | Backup operating | Manual browser export only | BLOCKED BY CHANGE REQUEST (CR-BK-01) |
| TA-AC-24 | AR/EN support | Present | PARTIALLY IMPLEMENTED |
| TA-AC-25 | Device integrations | None | BLOCKED BY CHANGE REQUEST (CR-HW-01) |

### 1.12 Deliverables — WS5 view

| Req ID | Deliverable | Finding | Final status |
|---|---|---|---|
| TA-DEL-SYS | Company system | FE-only app | PARTIALLY IMPLEMENTED |
| TA-DEL-DASH | Dashboard | Fabricated seed data, 5 of 11 annex KPIs missing | IMPLEMENTED BUT DEFECTIVE |
| TA-DEL-USER | User management | Local only | BLOCKED BY CHANGE REQUEST (CR-AUTH-01) |
| TA-DEL-ROLE | Roles & permissions | — | BLOCKED BY CHANGE REQUEST (CR-AUTH-01) |
| TA-DEL-INV | Inventory | — | NOT TESTED |
| TA-DEL-WH | Warehouse | — | NOT TESTED |
| TA-DEL-PARTS | Spare parts | — | NOT TESTED |
| TA-DEL-ENG | Marine engines | — | NOT TESTED |
| TA-DEL-PUR | Purchasing | — | NOT TESTED |
| TA-DEL-IMP | Import | — | NOT TESTED |
| TA-DEL-SUP | Suppliers | — | NOT TESTED |
| TA-DEL-CUS | Customers | — | NOT TESTED |
| TA-DEL-SAL | Sales | — | NOT TESTED |
| TA-DEL-FIN | Basic accounting | — | NOT TESTED |
| TA-DEL-REP | Reports & dashboard | D-RPT-*, D-DSH-* | IMPLEMENTED BUT DEFECTIVE |
| TA-DEL-BC | Barcode integration | — | BLOCKED BY CHANGE REQUEST (CR-HW-01) |
| TA-DEL-IPR | Invoice printer integration | Browser print only | BLOCKED BY CHANGE REQUEST (CR-HW-01) |
| TA-DEL-BPR | Barcode printer integration | — | BLOCKED BY CHANGE REQUEST (CR-HW-01) |
| TA-DEL-DB | Database | localStorage | BLOCKED BY CHANGE REQUEST |
| TA-DEL-BE | Backend | API 501 | BLOCKED BY CHANGE REQUEST |
| TA-DEL-API | APIs | 501 | BLOCKED BY CHANGE REQUEST |
| TA-DEL-BK | Backup system | Manual browser export | BLOCKED BY CHANGE REQUEST (CR-BK-01) |
| TA-DEL-I18N | AR/EN interface | Present | PARTIALLY IMPLEMENTED |
| TA-DEL-DOC | Basic documentation | docs/ contains many unverified self-reports (e.g. registry says FE dashboard "Mock"/"does not recompute", which is stale) | PARTIALLY IMPLEMENTED |
| TA-DEL-TRN | User training | Delivery phase | NOT APPLICABLE (not yet due) |
| TA-DEL-WALK | Operational walkthrough | Delivery phase | NOT APPLICABLE (not yet due) |
| TA-DEL-SRC | Source code after payment | Repo exists | NOT APPLICABLE (commercial) |

### 1.13 §35 Additional acceptance criteria

| Req ID | Criterion | Finding | Final status |
|---|---|---|---|
| TA-35-01 | Record item cost USD | Yes (`costUsd`) | PARTIALLY IMPLEMENTED (no FX tests; local only) |
| TA-35-02 | Record sell USD | Yes | PARTIALLY IMPLEMENTED |
| TA-35-03 | Set margin % | Stored, never applied | PARTIALLY IMPLEMENTED |
| TA-35-04 | EGP sell via approved FX | Only via sync/rules; divergence D-PRC-05 | IMPLEMENTED BUT DEFECTIVE |
| TA-35-05 | Edit USD rate on dedicated screen | Yes | PARTIALLY IMPLEMENTED |
| TA-35-06 | FX history persisted | Yes (localStorage) | PARTIALLY IMPLEMENTED |
| TA-35-07 | Reprice from new FX | Yes, with defects D-PRC-01/02/05 | IMPLEMENTED BUT DEFECTIVE |
| TA-35-08 | Raise/lower group by % | Yes, stale-preview D-PRC-03 | IMPLEMENTED BUT DEFECTIVE |
| TA-35-09 | Update by category | Empty-filter defect D-PRC-04 | IMPLEMENTED BUT DEFECTIVE |
| TA-35-10 | Update by brand | Same | IMPLEMENTED BUT DEFECTIVE |
| TA-35-11 | Exclude items from repricing | Single flag; not honoured by margin rule | IMPLEMENTED BUT DEFECTIVE |
| TA-35-12 | Full price-change history | Split, truncated at 50, wrong old FX | IMPLEMENTED BUT DEFECTIVE |
| TA-35-13 | Cross reference | outside WS5 | NOT TESTED |
| TA-35-14 | Alternative parts | outside WS5 | NOT TESTED |
| TA-35-15 | Import cost by value | outside WS5 | NOT TESTED |
| TA-35-16 | by quantity | outside WS5 | NOT TESTED |
| TA-35-17 | by weight | outside WS5 | NOT TESTED |
| TA-35-18 | manual | outside WS5 | NOT TESTED |
| TA-35-19 | Audit log for sensitive ops | Gaps (item/supplier edit), 500 cap | IMPLEMENTED BUT DEFECTIVE |

### 1.14 §36 In-scope confirmation

§36 is a scope clause. Status mirrors the feature status above.

| Req ID | Item | Final status |
|---|---|---|
| TA-36-01 | Multi-currency pricing | PARTIALLY IMPLEMENTED |
| TA-36-02 | USD/EGP pricing | PARTIALLY IMPLEMENTED |
| TA-36-03 | FX management | IMPLEMENTED BUT DEFECTIVE |
| TA-36-04 | Automatic repricing | IMPLEMENTED BUT DEFECTIVE |
| TA-36-05 | Bulk price updates | IMPLEMENTED BUT DEFECTIVE |
| TA-36-06 | Category-based updates | IMPLEMENTED BUT DEFECTIVE |
| TA-36-07 | Brand-based updates | IMPLEMENTED BUT DEFECTIVE |
| TA-36-08 | Price exclusions | IMPLEMENTED BUT DEFECTIVE |
| TA-36-09 | Price history | IMPLEMENTED BUT DEFECTIVE |
| TA-36-10 | FX history | PARTIALLY IMPLEMENTED |
| TA-36-11 | Cross reference | NOT TESTED (outside WS5) |
| TA-36-12 | Alternative parts | NOT TESTED (outside WS5) |
| TA-36-13 | Import cost methods | NOT TESTED (outside WS5) |
| TA-36-14 | Audit log | IMPLEMENTED BUT DEFECTIVE |


| Final status | Count |
|---|---|
| FULLY IMPLEMENTED | 0 |
| PARTIALLY IMPLEMENTED | 92 |
| IMPLEMENTED BUT DEFECTIVE | 64 |
| NOT IMPLEMENTED | 10 |
| BLOCKED BY CHANGE REQUEST | 26 |
| BLOCKED BY CLIENT DECISION | 1 |
| NOT TESTED | 36 |
| NOT APPLICABLE | 4 |
| OUT OF SCOPE | 0 |

---
