# Purchasing Remaining PARTIAL Completion Report

**Date:** 2026-12-02  
**Scope:** Frontend-only closure of three remaining PARTIAL purchasing-adjacent areas: Import Landed Cost → Catalog Costing; Finance / AP purchase invoices; Evidence-based Marine Engine Compatibility.

Companion: [`PURCHASING_CROSS_MODULE_INTEGRATION_REPORT.md`](./PURCHASING_CROSS_MODULE_INTEGRATION_REPORT.md), [`PURCHASING_CROSS_MODULE_INTEGRATION_MAP.md`](./PURCHASING_CROSS_MODULE_INTEGRATION_MAP.md)

## Verdict

| Workstream | Status | Notes |
| --- | --- | --- |
| A — Import Landed Cost → Catalog | **PASS** | Approved allocation writes `lastLandedCost*` only; `costUsd` / PO prices untouched; no stock movement |
| B — Finance / AP purchase invoices | **PASS** (FE limits) | Posted PIs drive AP outstanding; PO remains commitment; no GL journals |
| C — Engine compatibility evidence | **PASS** | Explicit evidence + verify; purchase never auto-links |

Honest FE limitations (not claimed complete): multi-user sync, server ACID, durable attachments, real GL posting, server RBAC.

---

## 1. Gap matrix (pre-implementation)

| Area | Existing | Missing | Source of truth | Tests |
| --- | --- | --- | --- | --- |
| Import Landed Cost | Allocate to shipment lines (`allocatedUnitCost`) | Catalog landed projection + history | `import-costs-store`, `items-store` | Required → added |
| Finance / AP | Vouchers + seed supplier totals | Purchase invoice docs + match + aging | New `purchase-invoices-store` + `finance-balances` | Required → added |
| Engine Compatibility | `compatibleEngineIds` on spares | Evidence lifecycle + verify gate | New `engine-compatibility-store` syncing verified into spare SoT | Required → added |

---

## 2–8. Workstream A — Import landed cost

### Costing policy (existing)

Catalog master `costUsd` / `costEgp` = purchase / commercial cost. **No weighted-average inventory valuation engine exists.** Extension uses separate fields:

- `lastLandedCostUsd`
- `lastLandedCostAt`
- `lastLandedShipmentId`
- `lastLandedImportCostId`

### Behavior

1. `previewImportCostAllocation` — methods value / quantity / weight / manual; no mutation.
2. Weight with `weightKg <= 0` → `missing-weight`.
3. Manual shares must reconcile to charge total (`unbalanced-manual`).
4. `allocateImportCosts` — once per shipment (`allocatedAt`); preserves line `unitCost`.
5. `applyImportCostsToCatalog` / `approveImportCostAllocation` — once (`catalogCostAppliedAt`); calls `applyItemLandedCostFromImport` (price history + activity; **no** stock).
6. Idempotent reload / re-approve does not double-apply.

### UI

- Import Costs directory Approve → preview + approve (catalog apply).
- Item Pricing tab shows landed fields + history reasons.

**Status: PASS** for FE policy. Inventory WAC / accounting valuation remains **PARTIAL** (not implemented; not invented).

---

## 9–14. Workstream B — Purchase invoices / AP

### Rules preserved

- PO ≠ payable.
- GR ≠ invoice / stock-only.
- Draft invoice ≠ AP.

### Implemented

- `purchase-invoices-store` (localStorage `azzam-marine:purchase-invoices:v1`)
- Three-way match helpers (`purchase-invoice-matching.ts`)
- Post → `applySupplierPurchasePosting` + outstanding
- Payments may link `purchaseInvoiceId`; reduce outstanding; reject overpayment
- `finance-balances` AP outstanding by currency from posted PIs
- AP aging buckets (`accounts-payable.ts`)
- Derived supplier statement lines (invoice + payment)
- UI: `/purchase-invoices`, detail page, Finance overview link, supplier balances columns

### Still PARTIAL / BLOCKED

- Full GL journals — **BLOCKED** (no backend GL)
- Opening balances from seed — labeled via method notes; not invented as authoritative
- Nav leaf not added (preserve 8×42 scope); route reachable from Finance

**Status: PASS** for FE purchase-invoice AP path.

---

## 15–17. Workstream C — Compatibility evidence

### Rules preserved

- Purchase never creates / verifies compatibility.
- Cross-reference / alternatives remain distinct.

### Implemented

- `engine-compatibility-store` with statuses unverified → pending_review → verified / rejected / superseded
- Evidence required; duplicate engine+spare+serial blocked
- Verify syncs into existing `compatibleEngineIds` via `syncEngineCompatibleSpares`
- Confirmed search excludes non-verified unless admin include flag
- UI on engine Parts tab + spare overview

**Status: PASS** for FE evidence workflow. Durable file attachments — **PARTIAL** (metadata refs only).

---

## 18. Automated tests (actual)

```text
npx tsx --test \
  src/lib/import-landed-cost.test.ts \
  src/lib/import-costs-store.test.ts \
  src/lib/purchase-invoices-ap.test.ts \
  src/lib/engine-compatibility.test.ts
→ 6/6 pass

npx tsx --test \
  src/lib/purchasing-cross-module.test.ts \
  src/lib/import-shipment-stock.test.ts \
  src/lib/purchasing-management-acceptance.test.ts \
  src/lib/receipts-payments-store.test.ts \
  src/lib/goods-receipts-store.test.ts
→ 20/20 pass
```

---

## 19. Browser QA

Production server `127.0.0.1:3477` (post-build):

- `/purchase-invoices` — AR RTL title «فواتير المشتريات», Import/Export, create, AP aging panel (empty honest state).
- `/finance` — KPI cards + link «فواتير المشتريات» → `/purchase-invoices`.
- `/import-costs` — reachable after rebuild.

React hydration #418 for clock fields: fixed via `PRODUCT_DISPLAY_TIMEZONE` (`Africa/Cairo`) in `src/lib/format.ts` (SSR/client parity). Preference-race #418 was previously closed in Items QA. Light/EN switches available in chrome; domain rules covered by automated tests.

---

## 20. Quality gates (actual)

| Gate | Result |
| --- | --- |
| `npm run typecheck` | **PASS** |
| `npm run lint` | **PASS** (0 errors) |
| `npm run build` | **PASS** (Next.js 16.4.5) |

---

## 21–23. Remaining PARTIAL / BLOCKED / FE limits

| Item | Status |
| --- | --- |
| Weighted average / true inventory valuation | **PARTIAL** — not in architecture |
| Server GL / multi-currency ledger | **BLOCKED** |
| Durable attachment storage | **PARTIAL** — refs only |
| Multi-user / server audit | **BLOCKED** |
| Auto-compat from purchase | Intentionally **not** done (**PASS** by design) |

Frontend-only: browser localStorage; session actor activity; no server authorization.

---

## Files changed (primary)

- `src/lib/import-costs-store.ts`, `items-store.ts`, `items/item-persist.ts`, `types/import-cost.ts`, `types/catalog.ts`
- `src/lib/purchase-invoices-store.ts`, `purchase-invoice-matching.ts`, `accounts-payable.ts`, `types/purchase-invoice.ts`
- `src/lib/finance-balances.ts`, `receipts-payments-store.ts`, `types/finance.ts`, `suppliers-store.ts`
- `src/lib/engine-compatibility-store.ts`, `types/engine-compatibility.ts`
- UI: import-costs directory, item pricing, purchase-invoices pages, finance overview, supplier balances, engine/spare compatibility panels
- Tests: `import-landed-cost.test.ts`, `purchase-invoices-ap.test.ts`, `engine-compatibility.test.ts`
- `src/lib/settings/known-storage-keys.ts`, `purchasing-cross-module.ts` activity hrefs

## Stores reused

`import-shipments-store`, `items-store`, `purchase-orders-store`, `goods-receipts-store`, `suppliers-store`, `receipts-payments-store`, `spare-parts-store` (`syncEngineCompatibleSpares`), `marine-engines-store`, `logClientActivity`.
