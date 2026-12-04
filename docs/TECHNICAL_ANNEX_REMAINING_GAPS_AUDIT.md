# Technical Annex — Remaining Gaps Audit (Phase 0)

> **Audit date:** 2026-12-03  
> **Contract:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md)  
> **Rules:** [`PROJECT_COMPLIANCE_RULES.md`](./PROJECT_COMPLIANCE_RULES.md), [`AGENTS.md`](../AGENTS.md)  
> **Architecture:** Frontend-only (browser `localStorage` / domain stores). No Prisma, no production API, no server RBAC.  
> **Evidence priority:** Actual routes · stores · tests · latest completion reports **over** stale matrix/traceability rows.

---

## 0. Executive snapshot

| Metric | Value |
|--------|------:|
| Traceability rows (`TA-*` in REQUIREMENTS_TRACEABILITY) | **377** |
| Unit tests (`npm test`) | **376 pass / 0 fail** (2026-12-03) |
| ERP route pages under `src/app/(erp)` | **~41** leaf areas |
| Stale `NOT_IMPLEMENTED` labels still in traceability | **~184** (many contradicted by code) |
| Stale `ModulePlaceholder` mentions in traceability | **8** (component unused on live routes) |

### Classification counts (this audit — evidence-based, module-rolled)

| Status | Approx. annex coverage | Meaning |
|--------|----------------------:|---------|
| **VERIFIED** | Small set | FE + unit + documented completion (e.g. stocktaking cross-module A–H, inventory ledger post paths) |
| **IMPLEMENTED_UNVERIFIED** | Large | Working FE + unit tests; browser QA / annex depth incomplete |
| **PARTIALLY_IMPLEMENTED** | Large | Core workflow present; annex fields, detail pages, or finance wiring missing |
| **NOT_IMPLEMENTED** | Medium | Truly absent (e.g. global catalog search, quotation PDF/WhatsApp, device drivers) |
| **BLOCKED** | Explicit set | Requires backend: server authz, ACID multi-user, GL, tamper-proof audit, cloud backup, live FX feeds |
| **CONFLICT_DETECTED** | Docs | Traceability/matrix say Placeholder while code implements |

**Production readiness:** **0% claimed.** Frontend functional completion ≠ contractual production acceptance.

---

## 1. Stale compliance conflicts (must reconcile)

| Area | Stale record | Actual evidence | Action |
|------|--------------|-----------------|--------|
| Customers / Sales | TA-01-08/09, TA-08-*, TA-09-*, TA-AC-14…17 = `NOT_IMPLEMENTED` / Placeholder | `/customers`, `/quotations`, `/sales-invoices`, `/sales-returns` + stores + tests | Update to PARTIAL / IMPLEMENTED_UNVERIFIED |
| Pricing / FX | TA-35-* / matrix MISSING | `/price-lists`, `/exchange-rates`, `/bulk-price-updates`, `/automatic-repricing`, `/price-history` + `pricing-store.test.ts` | Update matrix |
| Finance | Placeholder | `/finance`, cashboxes, banks, receipts-payments, balances | Update |
| Purchasing / Import | Older MISSING rows | PO/GR/PI/import shipments/costs + large test suites | Prefer latest purchasing reports |
| Stocktaking / inventory reports | Older PARTIAL dashboard/reports | Closed 2026-12-03 — `STOCKTAKING_DASHBOARD_REPORTS_COMPLETION.md` | Mark PASS (FE) |
| Roadmap (2026-10-21) | “Most pages ModulePlaceholder” | Obsolete | Do not use as current state |

---

## 2. Protected completed work (do not rebuild)

| Domain | SoT / evidence | Preserve |
|--------|----------------|----------|
| Inventory ledger | `inventory-stock-store` | receive/issue/transfer/adjust; idempotent `operationId` |
| Stocktaking | `stocktaking-store`, `stocktaking-reconcile`, `stocktaking-integration`, `stocktaking-reports` | Snapshot IDs, post-snapshot recon, dash KPIs, report tab A–E |
| Purchasing | PO / GR / PI stores + matching | Commitment ≠ receipt ≠ AP |
| Import | `import-shipments-store`, `import-costs-store` | Allocation methods; catalog landed cost update |
| Engines / spares | engines + spare stores, compatibility | Never auto-verify from purchasing/stocktaking |
| Suppliers | deep CRUD + derived AP statement | Extend, don’t replace |
| PO Details hydration | Cairo TZ + Arabic digits | No regression |

Latest reports: `STOCKTAKING_*`, `PURCHASING_*`, `SPARE_PARTS_MARINE_ENGINES_*`, `WAREHOUSE_*`, `INVENTORY_*`.

---

## 3. Module-by-module audit

Status vocabulary: **VERIFIED** · **IMPLEMENTED_UNVERIFIED** · **PARTIALLY_IMPLEMENTED** · **NOT_IMPLEMENTED** · **BLOCKED** · **CONFLICT_DETECTED**.

Priority: **P0** (unblocks sales/finance) · **P1** (annex core) · **P2** (polish/reports) · **P3** (settings/hardware) · **BE** (backend phase).

### 3.1 Customers — TA-01-08, TA-08-01…05, TA-02-03-01, TA-AC-14

| Field | Value |
|-------|--------|
| Routes | `/customers` only — **no** `/customers/[id]` |
| Store | `customers-store.ts`, `types/customer.ts` |
| Tests | `customers-store.test.ts` (thin) |
| Works | Create/edit, search/filter/export, master fields |
| Gaps | Detail profile; sales/returns/receipts history; statement; activity; deactivate UI; delete; AR sync on invoice post |
| Status | **PARTIALLY_IMPLEMENTED** · Traceability **CONFLICT_DETECTED** |
| Class | **FRONTEND** for detail + statement + activity |
| Priority | **P0** |

### 3.2 Quotations — TA-09-01-*, TA-AC-15, AMB-02

| Field | Value |
|-------|--------|
| Routes | `/quotations` |
| Store | `quotations-store.ts` (lifecycle + convert to invoice) |
| Tests | `quotations-store.test.ts` |
| Works | Create, send/accept/reject, expiry, convert |
| Gaps | Edit draft UI; detail page; **PDF**; WhatsApp/email (deep-link only if added — never fake send) |
| Status | **PARTIALLY_IMPLEMENTED** |
| Class | FE: edit/detail/PDF client · BE/API: real email/WhatsApp gateways (**BLOCKED** claim of delivery) |
| Priority | **P0** |

### 3.3 Sales invoices — TA-09-02-*, TA-AC-16

| Field | Value |
|-------|--------|
| Routes | `/sales-invoices` |
| Store | `sales-invoices-store.ts` + `inventory-sales-integration` |
| Tests | `sales-inventory.test.ts` |
| Works | Draft create; cash/credit/bank **field**; post → `issueStock`; cancel reverse; idempotent |
| Gaps | Edit draft UI; detail/print; cashbox/bank auto-post on cash/bank sales; credit AR aging depth |
| Status | **PARTIALLY_IMPLEMENTED** (stock path **IMPLEMENTED_UNVERIFIED**) |
| Class | FE wiring to cashbox/bank/AR · BE: GL (**BLOCKED**) |
| Priority | **P0** |

### 3.4 Sales returns — TA-09-03-*, TA-AC-17

| Field | Value |
|-------|--------|
| Routes | `/sales-returns` |
| Store | `sales-returns-store.ts` |
| Tests | `sales-inventory.test.ts`, stocktaking scenario C |
| Works | Create vs posted invoice; post; sellable restock; damaged skip stock |
| Gaps | Customer account / AR impact; financial credit note; returns in `buildCustomerBalanceRows`; posted reverse |
| Status | **PARTIALLY_IMPLEMENTED** |
| Class | FE: AR projection · BE: controlled reversal (**BLOCKED** for multi-user) |
| Priority | **P0** |

### 3.5 Pricing / FX / history — TA-27…31, TA-35-01…12

| Field | Value |
|-------|--------|
| Routes | price-lists, exchange-rates, bulk-price-updates, automatic-repricing, price-history |
| Tests | `pricing-store.test.ts` |
| Works | Lists, FX add/history, bulk preview/apply, auto dry-run/apply, price history append |
| Gaps | List↔item catalog sync; FX columns on history; auto-reprice on FX add; `excludeFromFxReprice` UI; backup keys for pricing stores |
| Status | **PARTIALLY_IMPLEMENTED** · Traceability **CONFLICT_DETECTED** |
| Class | **FRONTEND** |
| Priority | **P1** |

### 3.6 Import shipments — TA-06-02-*, TA-AC-12

| Field | Value |
|-------|--------|
| Routes | `/import-shipments` (no detail route) |
| Store | `import-shipments-store.ts` |
| Works | Lifecycle, container/BOL/vessel/seal, PO links, stock path |
| Gaps | Shipping company, loading/arrival ports; detail page; dashboard still uses **mock** shipment KPIs |
| Status | **PARTIALLY_IMPLEMENTED** |
| Class | **FRONTEND** |
| Priority | **P1** |

### 3.7 Import costs — TA-06-03-*, TA-33-*, TA-35-15…18

| Field | Value |
|-------|--------|
| Routes | `/import-costs` |
| Store | `import-costs-store.ts` |
| Tests | `import-landed-cost.test.ts`, `import-costs-store.test.ts` |
| Works | Charges; qty/weight/value/manual; preview; approve → landed cost on items |
| Gaps | Per-charge method if annex requires (verify vs one-method-per-doc); no GL; no stock mutation (correct) |
| Status | **IMPLEMENTED_UNVERIFIED** |
| Class | FE polish · BE WAC/GL **BLOCKED** |
| Priority | **P1** |

### 3.8 Purchasing / AP — TA-06-01-*, TA-AC-10, AP acceptance

| Field | Value |
|-------|--------|
| Routes | PO list/detail, GR list, PI list/detail, supplier-balances |
| Tests | purchasing acceptance, matching, AP tests |
| Works | Full FE cycle PO→GR→PI→payment voucher; aging; supplier statement |
| Gaps | Server authz; print/comms; mock `/supplier-payments/[id]` vs receipts-payments duality |
| Status | **IMPLEMENTED_UNVERIFIED** (FE) |
| Class | FE: retire mock payment duality · BE **BLOCKED** |
| Priority | **P1** (duality) |

### 3.9 Suppliers — TA-07-*, TA-02-05-02

| Field | Value |
|-------|--------|
| Routes | `/suppliers`, `/suppliers/[id]` |
| Works | Deep CRUD, history tabs, derived AP statement |
| Gaps | Remove leftover mock analytics; ensure all tabs use posted records only |
| Status | **PARTIALLY_IMPLEMENTED** → near IMPLEMENTED_UNVERIFIED |
| Class | **FRONTEND** |
| Priority | **P1** |

### 3.10 Inventory / warehouses / stocktaking — TA-05-*, TA-AC-07…09

| Field | Value |
|-------|--------|
| Status | Stocktaking + ops + reports stocktaking tab: **VERIFIED** (FE unit + dash/reports completion) |
| Gaps | Server ACID multi-line post **BLOCKED**; opaque mid-count adjustments (safe block) |
| Class | Preserve; no rebuild |
| Priority | Protect |

### 3.11 Finance cash/bank/AR — TA-10-*, TA-AC-18…20

| Field | Value |
|-------|--------|
| Routes | finance, cashboxes, banks, receipts-payments, customer-balances |
| Tests | `receipts-payments-store.test.ts` |
| Works | Voucher post updates cash/bank; customer receipts; supplier→PI |
| Gaps | Cash/bank **movement UI**; AR aging; customer statement; currency-split AR; sales return in AR |
| Status | **PARTIALLY_IMPLEMENTED** |
| Class | FE statements/aging/movements · GL **BLOCKED** |
| Priority | **P1** |

### 3.12 Reports — TA-11-*, TA-AC-21

| Pack | Status | Gap |
|------|--------|-----|
| Inventory (+ stocktaking) | **IMPLEMENTED_UNVERIFIED** | Preserve |
| Sales | **PARTIALLY_IMPLEMENTED** | Daily/weekly/monthly/yearly packs may be thin |
| Purchasing/import | **IMPLEMENTED_UNVERIFIED** | — |
| Profit | **PARTIALLY_IMPLEMENTED** | No fake net if expenses missing |
| Financial | **PARTIALLY_IMPLEMENTED** | Movements, aging, statements incomplete |

Priority: **P2** after sales/AR.

### 3.13 Dashboard — TA-12-*

| Field | Value |
|-------|--------|
| Live | KPI row (finance/sales/inventory/shortages), StocktakingOpsCard, some recent ops |
| Mock | Product categories chart, sales trend, shipment status, FX card, some `changePct` |
| Status | **PARTIALLY_IMPLEMENTED** |
| Class | **FRONTEND** replace mocks |
| Priority | **P2** |

### 3.14 Audit log — TA-34-*, TA-35-19

| Field | Value |
|-------|--------|
| Route | `/audit-log` + `client-activity-store` |
| Works | Filterable FE feed; honest non-server copy |
| Gaps | Coverage holes on some CRUD; before/after incomplete; IP **NOT** invent |
| Status | **PARTIALLY_IMPLEMENTED** (FE) · Secure audit **BLOCKED** |
| Priority | **P2** |

### 3.15 Users / RBAC / Auth — TA-RBAC-*, TA-SEC-*, TA-AC-01/02/22

| Field | Value |
|-------|--------|
| Users UI | `/settings/users` — local CRUD |
| Login | **NOT_IMPLEMENTED** (API auth routes return 501) |
| Enforcement | `permissions.ts` mock-null; no route guards |
| Status | Users shell **PARTIAL** · Auth/RBAC **NOT_IMPLEMENTED** / **BLOCKED** |
| Priority | **P3** UI demo only · **BE** for real security |

### 3.16 Backup — TA-BK-*, TA-AC-23

| Field | Value |
|-------|--------|
| Works | Manual JSON export/import of known keys |
| Gaps | Pricing keys may be missing from registry; no daily cloud backup |
| Status | **PARTIALLY_IMPLEMENTED** · Cloud/auto **BLOCKED** |
| Priority | **P3** |

### 3.17 Hardware — TA-HW-*, TA-AC-25

| Field | Value |
|-------|--------|
| Works | Settings fields only |
| Gaps | No scanner/printer pipeline |
| Status | Settings **PARTIAL** · Integration **NOT_IMPLEMENTED** / **BLOCKED** (drivers) |
| Priority | **P3** — browser print + keyboard wedge only if FE-safe |

### 3.18 Global product search — TA-03-02-*, TA-AC-04, CF-11

| Field | Value |
|-------|--------|
| Module search | `catalog-query.ts` on items/spares/engines directories |
| Topbar | Nav labels only (`global-search.tsx`) |
| Status | Module: **IMPLEMENTED_UNVERIFIED** · Global: **NOT_IMPLEMENTED** |
| Class | **FRONTEND** extend topbar with catalog results + ledger qty/price |
| Scale claims | 100k / <2s / 20 users **BLOCKED** without measured evidence + backend |
| Priority | **P1** |

### 3.19 Catalog / engines / cross-ref — TA-03/04/32

| Field | Value |
|-------|--------|
| Status | **IMPLEMENTED_UNVERIFIED** / **PARTIAL** per spare/engines completion reports |
| Action | Preserve; fill only verified gaps |
| Priority | Protect + light P2 |

### 3.20 i18n — TA-LANG-*, TA-AC-24

| Field | Value |
|-------|--------|
| Status | Shell + major modules bilingual; residual hardcodes possible |
| Priority | **P2** continuous audit |

---

## 4. Backend-blocked register (do not fake)

| Capability | Annex themes | Required backend |
|------------|--------------|------------------|
| Login / session security | TA-AC-01, TA-SEC-* | Auth service, hashed credentials, sessions |
| Enforced RBAC | TA-RBAC-*, TA-AC-02/22 | Server authorization on every mutation |
| Tamper-proof audit + IP | TA-34, TA-AC | Append-only server audit |
| Multi-user ACID posting | Inventory/sales/AP | DB transactions, locking |
| General Ledger / journals | Finance | Chart of accounts, periods |
| Live FX feeds | TA-28 | External rate providers |
| Cloud/daily backup | TA-BK | Hosted backup |
| Device drivers | TA-HW | OS/browser bridges beyond print API |
| Real WhatsApp/email delivery | AMB-02, TA-09-01-04/05 | Messaging gateways |
| 100k SKU / <2s / 20 users | TA-PERF | Indexed search, horizontal scale |

Each remains **BLOCKED** with FE honest disclosure until architecture change is approved.

---

## 5. Duplicate / integrity risks

| Risk | Detail | Mitigation priority |
|------|--------|---------------------|
| Pricing SoT split | Item sell fields vs price lists | Unify on apply (P1) |
| Supplier payments duality | Mock `/supplier-payments/[id]` vs `receipts-payments` | Bridge or retire mock (P1) |
| Customer `totalSales` vs posted invoices | Master field may drift | Derive from posts (P0) |
| AR ignores sales returns | `finance-balances` | Include returns (P0) |
| Dashboard mocks | Charts/shipments/FX card | Replace with stores (P2) |
| Second inventory engine | None found — protect ledger | Preserve |

---

## 6. Implementation order (post-audit)

Matches master prompt dependency order:

| Step | Workstream | Priority | FE / BE |
|-----:|------------|----------|---------|
| 1 | **Customers** detail + history + statement + activity | P0 | FE |
| 2 | Quotations edit/detail + honest PDF/share | P0 | FE (+ AMB-02) |
| 3 | Sales invoice edit/detail + cash/bank/AR wiring | P0 | FE |
| 4 | Sales returns → AR + balance projection | P0 | FE |
| 5 | Pricing/FX gap closure | P1 | FE |
| 6 | Import shipment annex fields + detail | P1 | FE |
| 7 | Import cost allocation polish | P1 | FE |
| 8 | Supplier mock cleanup | P1 | FE |
| 9 | Cash/bank movement UI + AR aging/statements | P1 | FE |
| 10 | Remaining report packs | P2 | FE |
| 11 | Dashboard de-mock | P2 | FE |
| 12 | Audit coverage | P2 | FE |
| 13 | Global catalog search | P1 | FE |
| 14 | i18n sweep | P2 | FE |
| 15 | Backup keys + hardware browser print | P3 | FE |
| — | Auth/RBAC/GL/cloud backup/devices | BE | **BLOCKED** |

---

## 7. Quality baseline (pre-implementation)

```text
npm test        → 376 pass / 0 fail
npm run typecheck → (run at each milestone)
npm run lint      → (run at each milestone)
npm run build     → (run at milestones)
```

Do not claim VERIFIED without evidence. Do not rebuild protected modules.

---

## 8. Audit gate

**Phase 0 complete.** Implementation may proceed starting with **Customers (Step 1)** using existing `customers-store` — extend, do not replace.

Next deliverable after first workstream: update `REQUIREMENTS_TRACEABILITY.md` for touched IDs + workstream completion notes in `TECHNICAL_ANNEX_REMAINING_GAPS_COMPLETION_REPORT.md` (created when first FE gaps close).
