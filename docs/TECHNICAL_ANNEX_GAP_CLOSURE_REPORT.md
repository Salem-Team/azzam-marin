# Technical Annex Gap Closure & Compliance Audit Report

**Date:** 2026-12-02  
**Authority:** `docs/TECHNICAL_ANNEX.md`  
**Traceability:** `docs/REQUIREMENTS_TRACEABILITY.md`  
**Architecture:** Frontend-only (browser localStorage) — no server RBAC, server audit, GL, or durable DMS.

## 1. Executive Summary

This pass audited annex-linked gaps across Audit Log, Import Cost Allocation, Multi-Currency Pricing / FX, Bulk & Auto Reprice, Price/FX History, Cross Reference, Supplier AP traceability, and Dashboard KPIs — then closed the highest-leverage **frontend-honest** gaps without inventing backend, WAC, or GL.

| Workstream | Verdict |
| --- | --- |
| F — Audit Log filters + before/after | **PASS** (FE-local; not server audit) |
| A — Import cost methods/preview/UI | **PASS** (engine was already PASS; UI was thin) |
| B — Multi-currency + FX logging | **PARTIAL** → improved (FX create now audited) |
| C — Bulk price filters + FX exclusions | **PARTIAL** → improved |
| D — Price / FX history | **PARTIAL** (dual systems remain; no invented history) |
| E — Cross Reference & alternatives | **PASS** as separate SoT from engine compat |
| G — Supplier statement from posted PI/payments | **PASS** for derived USD statement |
| H — Dashboard receivables | **PASS** (now from `buildCustomerBalanceRows`) |
| Server GL / WAC / durable attachments / RBAC | **BLOCKED** |

---

## 2–10. Requirement matrix

### Workstream F — Audit Log (TA-34, §34–36)

| Field | Content |
| --- | --- |
| Annex | Sensitive operations log with user, action, module, record, datetime; before/after when available |
| Existing | `client-activity-store` + `/audit-log` text search only; no structured diffs |
| Gap | Filters + optional before/after; FX create not logged |
| Changed | `client-activity-store.ts`, `log-client-activity.ts`, `audit-log-directory.tsx`, `exchange-rates-store.ts` |
| Details | Optional `detailBefore`/`detailAfter`; filters Module / Action / DateRange; unknown-actor label; FX create logs previous→new rate |
| Status | **PASS** as frontend activity/audit — **BLOCKED** for tamper-proof server audit |
| Evidence | Code + lint/typecheck; honest UI copy |

### Workstream A — Import cost allocation (TA-06-03, TA-33, §6.3/33)

| Field | Content |
| --- | --- |
| Annex | Value/qty/weight/manual allocation → final item cost; preview; no duplicate approve; no stock from cost alone |
| Existing | Store methods + `approveImportCostAllocation` → `lastLandedCost*`; tests PASS; UI hardcoded value/freight |
| Gap | UI method picker, multi-charge, manual shares, preview table |
| Changed | `import-costs-directory.tsx`, `import-finance.ts` i18n |
| Details | Methods + freight/customs/insurance/other; preview lines; approve to catalog; stock still via GR / shipment receipt |
| Status | **PASS** for FE allocation + landed fields. `costUsd` / PO unit price preserved. Not WAC. |
| Evidence | Existing `import-landed-cost.test.ts` + UI wiring |

**Field meanings (honest):**

| Field | Meaning |
| --- | --- |
| PO `unitPrice` | Purchase commitment price — never overwritten by import allocation |
| Shipment `allocatedUnitCost` | Import charges share per unit after allocation |
| Catalog `costUsd` | Master purchase/cost basis — not rewritten by landed approve |
| `lastLandedCostUsd` | Last approved import landed unit cost + shipment/cost ids |
| Pricing / sell | Separate sell + margin fields; landed is historical landed signal |

### Workstream B — Multi-currency & FX (TA-27–29)

| Field | Content |
| --- | --- |
| Existing | Item USD/EGP fields; `/exchange-rates`; auto-reprice dry-run/apply |
| Gap closed | FX rate create now writes audit with before/after |
| Remaining | Per-item `exchangeRate` not auto-synced from FX store; no item form toggle for `excludeFromFxReprice` yet (field exists) |
| Status | **PARTIAL** |

### Workstream C — Bulk updates (TA-30)

| Field | Content |
| --- | --- |
| Existing | Preview/apply jobs; percent/absolute; history source `bulk_update` |
| Gap closed | Manufacturer + category filters → `itemIds`; skip `excludeFromFxReprice` |
| Remaining | Per-item protect UI toggle; absolute selected-item multi-select picker |
| Status | **PARTIAL** |

### Workstream D — Histories (TA-31)

| Field | Content |
| --- | --- |
| Existing | `/price-history` + item `priceHistory`; FX chronological list |
| Gap | Landed updates not in module price-history store; no invented backfill |
| Status | **PARTIAL** — intentional (no fabricated history) |

### Workstream E — Cross Reference (TA-32)

| Field | Content |
| --- | --- |
| Existing | Spare alternative links + `/cross-reference`; engine compatibility separate evidence store |
| Gap | Not a single graph — by design |
| Status | **PASS** for annex FE deliverable; engine compat remains separate |

### Workstream G — Supplier AP chain (TA-06, TA-07, TA-10.4)

| Field | Content |
| --- | --- |
| Existing | Live PO→GR→PI→Payment→balances/aging |
| Gap closed | Supplier Statement/History tabs now use `buildSupplierDerivedStatement` (posted PI + payments, USD) |
| Remaining | Overview analytics still partly mock; EGP statement tab not dual-currency running balance |
| Status | **PARTIAL** → statement **PASS** for derived USD |

### Workstream H — Dashboard / reports (TA-11/12)

| Field | Content |
| --- | --- |
| Gap closed | Receivables KPI from `buildCustomerBalanceRows` (posted SI − receipts) |
| Remaining | Some charts still mock; inventory value = qty × catalog cost (labeled estimate) |
| Status | **PARTIAL** |

---

## 11. Remaining risks

- Browser-local stores can be cleared/tampered by the user — not contractual server audit.
- Dual price-history systems (item-local vs price-lists module) can confuse operators.
- Supplier overview KPIs may still show seed `balance`/`totalPurchases` alongside derived AP.

## 12. Architecture limitations / BLOCKED

Requires approved scope/architecture change:

- Server RBAC / multi-user sync  
- Tamper-proof central audit + IP capture  
- Durable document/attachment storage  
- Integrated General Ledger  
- Weighted Average Cost / full inventory valuation engine  
- Hardware / barcode device integration  
- Server backup & restore  

## 13. Not contractual gaps (from PO details PARTIAL notes)

- PO attachments / discounts / tax / payment terms / print — not annex PO field requirements as confirmed gaps.  
- WAC engine — not required as a standalone annex deliverable beyond import cost allocation to final item cost.  

---

## Quality gates

```text
Relevant unit suites (purchasing / import / AP / format / matching) — see session runs
npm run lint
npm run typecheck
npm run build
```

## Files changed (this closure pass)

- `src/lib/client-activity-store.ts`, `src/lib/log-client-activity.ts`
- `src/components/audit/audit-log-directory.tsx`
- `src/lib/exchange-rates-store.ts`
- `src/components/import/import-costs-directory.tsx`, `src/i18n/import-finance.ts`
- `src/types/catalog.ts`, `src/lib/items/item-persist.ts`
- `src/lib/bulk-price-updates-store.ts`, `src/components/pricing/bulk-price-updates-directory.tsx`
- `src/lib/automatic-repricing-store.ts`
- `src/lib/dashboard-metrics.ts`
- `src/components/suppliers/supplier-details-view.tsx`
- `docs/REQUIREMENTS_TRACEABILITY.md` (updated)
- `docs/TECHNICAL_ANNEX_GAP_CLOSURE_REPORT.md` (this file)
