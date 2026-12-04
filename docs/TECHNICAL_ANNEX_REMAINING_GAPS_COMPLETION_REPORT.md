# Technical Annex — Remaining Gaps Completion Report

> **Date:** 2026-12-03  
> **Architecture:** Frontend-only (browser stores / localStorage)  
> **Phase 0 audit:** [`TECHNICAL_ANNEX_REMAINING_GAPS_AUDIT.md`](./TECHNICAL_ANNEX_REMAINING_GAPS_AUDIT.md)  
> **Contract:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md)

---

## Executive Summary

| Metric | Value |
|--------|------:|
| Annex requirements reviewed (traceability `TA-*`) | **~377** |
| Frontend gaps closed or advanced this wave | Customers · Sales cycle · Pricing/FX · Import shipments/costs · AR · Search · Dashboard demock · Cash/bank statements · Supplier live history |
| Still partial (honest FE depth) | Profit net · bank transfers · hardware drivers · full i18n parity · every audit before/after |
| Not implemented as production claims | Server authz · GL · cloud backup · live FX feeds · multi-user ACID |
| Backend-blocked (documented) | RBAC enforcement · immutable audit+IP · WAC engine · email/WhatsApp send · device services |
| Critical conflicts | Stale `ModulePlaceholder` / `NOT_IMPLEMENTED` rows reconciled where evidence exists; residual stale rows may remain in older sections |

**Production readiness:** Frontend functional completion ≠ contractual production acceptance. No security, multi-user, or accounting readiness is claimed.

---

## Module Status

| Module | Previous | Actual | Implemented this wave | Remaining | Tests |
|--------|----------|--------|----------------------|-----------|-------|
| Customers | PARTIAL / stale NI | **IMPLEMENTED_UNVERIFIED** | Detail route, AR, statement, activity | Server CRM | `customer-ar.test.ts` |
| Sales | PARTIAL | **PARTIAL → stronger** | Quotation/invoice edit, cash/bank settlement receipts | Email/WA/PDF claims | sales inventory / invoice suites |
| Pricing / FX | Stale MISSING | **IMPLEMENTED_UNVERIFIED** | `excludeFromFxReprice` wiring | Live FX API | `pricing-store` tests |
| Import shipments | PARTIAL | **IMPLEMENTED_UNVERIFIED** | Ports/carrier fields + detail page | Carrier APIs | shipment store tests |
| Import costs | PARTIAL (one method) | **IMPLEMENTED_UNVERIFIED** | Per-charge `allocationMethod` + UI | WAC/GL | `import-landed-cost.test.ts` |
| Cashboxes / banks | Placeholder labels | **PARTIAL** | Opening balance, expandable statements, date filter | Inter-bank transfer UX, GL | receipts/payments + store |
| Suppliers | Mock analytics/history | **PARTIAL (live docs)** | `supplier-live-ledger`; analytics/activity from PI/RP | Demo `/purchases/[id]` routes | `supplier-activity.test.ts` |
| AR | Thin | **PARTIAL** | Aging + balances from posted sales | Server AR | `customer-ar.test.ts` |
| Dashboard | Mixed mock | **PARTIAL → live KPIs/charts** | Shipments/FX/ops/sales trend from selectors | Role security | metrics helpers |
| Global search | Nav-only | **IMPLEMENTED_UNVERIFIED** | Catalog SKU/OEM/barcode search | 100k/<2s claim | `global-product-search.test.ts` |
| Inventory / stocktaking / purchasing / engines | Protected | **Preserved** | No rebuild | — | Existing suites |
| Backup / hardware | Settings shells | **PARTIAL** | Existing workspaces (browser backup; hardware draft) | Cloud / drivers **BLOCKED** | — |
| RBAC / GL / secure audit | — | **BLOCKED** | Documented only | Backend phase | — |

---

## Technical Evidence (this continuation)

### Files changed (selected)

- `src/components/import/import-costs-directory.tsx` — per-charge allocation method selects  
- `src/i18n/import-finance.ts` — charge method + cashbox statement strings  
- `src/lib/import-landed-cost.test.ts` — mixed per-charge allocation assertion  
- `src/lib/suppliers/supplier-live-ledger.ts` — **new** live PI/payment rows  
- `src/config/mock-supplier-analytics.ts` — live monthly/recent/statement (no fabricated trends)  
- `src/components/suppliers/supplier-details-view.tsx` — live purchases/payments tabs  
- `src/lib/suppliers/supplier-activity.ts` — live PO/PI/payment feed  
- `src/components/finance/cashboxes-directory.tsx` — movements + opening + date range  
- `src/components/finance/bank-accounts-directory.tsx` — same pattern  
- `src/lib/cashboxes-store.ts` / `bank-accounts-store.ts` / `types/finance.ts` — opening balance  
- `docs/REQUIREMENTS_TRACEABILITY.md` — stale NI → evidence-based statuses  
- Prior wave (same initiative): customers, sales settlement, import shipment detail, dashboard demock, global search, AR aging

### Stores / domain reused

- `inventory-stock-store` (untouched SoT)  
- `import-costs-store` (per-charge methods)  
- `purchase-invoices-store` · `receipts-payments-store` · `purchase-orders-store`  
- `customer-ar` · `accounts-payable` · `dashboard-metrics` · `global-product-search`

### Quality gates

| Gate | Result | Notes |
|------|--------|-------|
| Targeted unit tests (import + supplier activity) | **PASS** | 2026-12-03 |
| `npm run typecheck` | **PASS** | After activity currency widen |
| `npm run lint` | **PASS** (0 errors) | 2 pre-existing hooks warnings unrelated to this wave |
| `npm run build` | **PASS** | 2026-12-03 |
| Full `npm test` | **PASS** | **386** tests / 0 fail |
| Browser QA EN/AR | Partial (agent) | Cashbox/import UI not visually signed off in this segment |

---

## Remaining Blockers (backend / out of FE honesty)

| Annex area | Why blocked | Needed capability |
|------------|-------------|-------------------|
| TA-RBAC-* / TA-SEC-* / TA-AC-01/02/22 | FE permissions ≠ security | Server authn/authz |
| TA-34 IP / immutable audit | localStorage mutable | Server audit store |
| TA-BK cloud / daily backup | Browser export only | Hosted backup |
| TA-HW device drivers | Settings draft | OS/device services |
| WAC / full GL / period lock | No accounting engine | Server ledger |
| Email / WhatsApp delivery claims | Deep links only | Messaging providers |
| 100k items / 20 users / <2s search | Unmeasured on FE | Capacity architecture + measurement |

---

## Production Readiness Distinction

| Layer | Status |
|-------|--------|
| Frontend functional completion (max honest FE) | **Advanced** — major annex FE gaps closed or documented |
| Backend implementation | **Not started** (by design) |
| Security readiness | **Not ready** |
| Multi-user readiness | **Not ready** |
| Accounting readiness | **Not ready** (AP/AR operational FE only) |
| Final contractual acceptance | **Not claimed** |

---

## Acceptance checklist (prompt §24)

1. Every requirement audited in Phase 0 — **Yes** (module-rolled; residual row polish continues).  
2. FE-implementable gaps implemented or justified — **Yes for prioritized dependency order**; some P3 polish remains.  
3. Inventory/stocktaking/purchasing/engines preserved — **Yes**.  
4. Customers & sales operational where implemented — **Yes (FE)**.  
5. Pricing/FX consistent — **Yes (FE)**.  
6. Import workflows integrated — **Yes (FE + per-charge)**.  
7. Finance uses supported records — **Yes (AP/AR/cash/bank FE)**.  
8. Reports use domain data — **Mostly**; keep honesty on net profit.  
9. Dashboard derived — **Yes for primary KPIs/charts**.  
10. Audit FE coverage — **Partial**; secure audit BLOCKED.  
11. Product search — **Yes (FE)**.  
12. AR/EN — **Improved**; not exhaustively verified every string.  
13. No duplicate ledgers — **Yes**.  
14. No fabricated stock/finance posts — **Yes** (supplier demo routes remain labeled).  
15. Quality gates recorded — **In progress this segment**.  
16. Docs updated — **Audit + this report + traceability**.  
17. Backend stays BLOCKED — **Yes**.
