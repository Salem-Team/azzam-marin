# Inventory Stocktaking & Physical Count — Implementation Report

> **Date:** 2026-12-03  
> **Contract:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) § عمليات المخزون (الجرد الدوري / الجرد المفاجئ / تسوية المخزون)  
> **Prior baseline:** [`INVENTORY_STOCKTAKING_PHASE2.md`](./INVENTORY_STOCKTAKING_PHASE2.md)  
> **Scope:** Extend the existing FE stocktaking module — do not replace the inventory ledger.

---

## 1. Executive Summary

Stocktaking was already a working Phase 2 FE MVP. This pass **extended** that engine rather than rebuilding inventory architecture.

**Delivered (frontend-local):**

- Periodic + surprise sessions with ledger snapshots
- Draft → In Progress → Counting Completed → Under Review → Approved → Posted lifecycle
- Scope filters (warehouse ledger / selected items + category / manufacturer)
- Frozen snapshot quantities + movement-ID reconciliation before posting
- Physical counting workspace with filters, pagination, variance %, estimated USD variance
- Recount preserving original count; review accept / recount request
- Idempotent posting via existing `receiveStock` / `issueStock`
- Session + variance CSV export; session activity tab (client activity feed)
- Unit tests, lint, typecheck, build green

**Classification:** **PARTIAL** for production acceptance (TA-AC-09) — workflow is complete in-browser; no server RBAC, no multi-user locks, no ACID multi-line transaction.

---

## 2. Technical Annex Requirements

| Annex text | Mapping |
|------------|---------|
| الجرد الدوري | `kind: "periodic"` |
| الجرد المفاجئ | `kind: "surprise"` |
| تسوية المخزون | Post → ledger `type: "adjustment"`, `referenceType: "stocktaking"` |
| إجراء الجرد (مدير المخازن) | FE session lifecycle; role not server-enforced |
| تنفيذ عمليات الجرد (AC) | FE path works; production AC remains PARTIAL |

Annex does **not** specify dual-control approval hierarchy or ACID apply. Those remain documented FE limitations.

---

## 3. Existing Implementation Audit

Already present before this pass:

- `src/types/stocktaking.ts`, `src/lib/stocktaking-store.ts`
- Routes `/stocktaking`, `/stocktaking/[id]`
- Directory + create wizard + session count UI
- Ledger snapshot (`baselineSource: ledger | unavailable`)
- Submit → approve → apply via stock store
- Per-line `operationId` idempotency
- Nav + i18n + Phase 2 unit suite

---

## 4. Actual Gaps Found (and addressed)

| Gap | Resolution |
|-----|------------|
| No Counting Completed status | Added `counting_completed` + `completeStocktakingCounting` |
| Draft unused | `startCounting: false` → draft; `startStocktakingSession` |
| No recount history | `originalPhysicalQty` / `recountQty` / request + complete APIs |
| Thin variance review | Review tab + line filters + accept line |
| Stale snapshot blocked all post-snapshot moves | Reconcile via `snapshotMovementIds`; adj = physical − live |
| Cancel / count updates missing activity | Activity logging expanded; Activity tab |
| Reports thin | Session CSV enriched + variance CSV export |
| Category/manufacturer scope | Create filters + store scope fields |
| Empty field treated carefully | Empty physical input does not auto-save as 0 |

---

## 5. Files Changed

| Path | Change |
|------|--------|
| `src/types/stocktaking.ts` | Lifecycle, line count status, recount, snapshot movement IDs |
| `src/lib/stocktaking-store.ts` | Lifecycle, recount, reconciled apply, activity |
| `src/lib/stocktaking-reconcile.ts` | **New** — movement sign + reconcile helpers |
| `src/lib/stocktaking-csv.ts` | Session summary + variance CSV |
| `src/lib/stocktaking-store.test.ts` | Expanded domain/integration coverage |
| `src/i18n/stocktaking.ts` | EN/AR labels for new statuses/actions |
| `src/components/stocktaking/*` | Directory, create, session UI |
| `docs/INVENTORY_STOCKTAKING_IMPLEMENTATION_REPORT.md` | This report |
| `docs/REQUIREMENTS_TRACEABILITY.md` | TA-05-08/09, TA-02-02-07, TA-AC-09, module map |

**Reused unchanged as SoT:** `inventory-stock-store` (receive/issue/getStockQty/findMovementByOperationId), warehouses, items, `logClientActivity`.

---

## 6. Store and Domain Logic Reused

- **Ledger SoT:** `receiveStock` / `issueStock` only — no second stock engine
- **Balances:** `getStockQty` / `listStockBalances`
- **Idempotency:** `operationId = stk:{sessionId}:line:{lineId}`
- **Activity:** `logClientActivity` + `client-activity-store`
- **Catalog:** `getItemById` for UoM / cost estimate (estimate only)

---

## 7. Stocktaking Lifecycle

```
draft → in_progress → counting_completed → submitted (Under review)
  → approved → applying → applied (Posted)
```

Also: `cancelled` (before posted), `failed` (partial post — resume without replaying successes).

Default create starts counting (`in_progress`). Optional `startCounting: false` keeps `draft`.

UI labels: `submitted` = Under review; `applied` = Posted.

---

## 8. Snapshot and Variance Rules

- Snapshot at create: ledger qty only; never catalog-demo
- `systemQty` frozen; never silently overwritten
- `snapshotMovementIds` captured for post-snapshot movement detection
- Display variance = effectivePhysical − systemQty  
  (effective = recountQty if set, else physicalQty)
- Variance % = null when system qty is 0 and physical ≠ 0
- Estimated USD variance = variance × `costUsd` (labeled estimate — not accounting)

Empty physical field ≠ 0. Zero is an explicit count.

---

## 9. Adjustment Posting Rules

1. Create / count / complete / review / approve do **not** change stock  
2. Only **Post** (`applyStocktakingSession`) mutates the ledger  
3. For each line: reconcile live = snapshot + signed new movements  
4. If irreconcilable → line fails with reason (no silent wrong adj)  
5. `adjustmentQty = effectivePhysical − liveQty`  
6. Zero adjustment → skipped (no movement)  
7. Duplicate post prevented by `operationId` + terminal `applied` status  

---

## 10. Ledger Integration

Posted movements:

- `type: "adjustment"`
- `referenceType: "stocktaking"`
- `referenceId: session.id`
- Appear in warehouse balances, item movement history, inventory movement reports, stock adjustments heuristics (`diff=±N`)

Does not reverse GR or sales; treats intervening transfers/receipts/issues as legitimate when signed qty is knowable.

---

## 11. Test Results

```bash
npx tsx --test src/lib/stocktaking-store.test.ts src/lib/inventory-stock-store.test.ts
# → 36 pass / 0 fail

npm run lint      # pass
npm run typecheck # pass
npm run build     # pass (Next 16.4.5)
```

Coverage highlights: draft/start, category filter, recount history, unresolved-recount gate, reconciled post-snapshot receipt, shortage/surplus/zero idempotent apply, cancel immutability, variance helpers.

---

## 12. Browser QA

Automated browser EN/AR/RTL/dark pass was **not** re-run in this session after UI expansion. Manual smoke recommended:

- `/stocktaking` create periodic + surprise; category filter
- Count → Complete → Submit → Approve → Post
- Recount path from Under review
- Variance CSV export
- Activity tab timestamps (`formatDateTime`, 12-hour)
- Refresh detail route mid-count

---

## 13. Performance Evidence

- Line table paginated (40 rows)
- Create stores item references + snapshot fields only (not full catalog copy)
- Search filters in-session lines only
- **No measured proof** of annex 100k-item / &lt;2s search target for stocktaking

---

## 14. Known Limitations

- Browser `localStorage` only — not multi-user durable ledger
- Approval is demo-session stamp — not server RBAC
- Post is line-by-line resumable — **not** DB ACID; partial → `failed`
- Ambiguous unsigned adjustments can block reconcile (`irreconcilable-movement`)
- Import counts remain honest unavailable
- No dedicated `/reports/inventory` stocktaking tab (exports live on stocktaking module)
- Setting stock to counted physical after post-snapshot receipts can reverse legitimate receipts by design of `physical − live` — reviewers should recount when stock moved during the count

---

## 15. PASS / PARTIAL / BLOCKED Classification

| ID | Status |
|----|--------|
| TA-05-08 Periodic | **IMPLEMENTED** (FE) / production **PARTIAL** |
| TA-05-09 Surprise | **IMPLEMENTED** (FE) / production **PARTIAL** |
| TA-05-07 Adjustment (via post) | **IMPLEMENTED** (FE) |
| TA-02-02-07 Perform stocktaking | **IMPLEMENTED** (FE) |
| TA-AC-09 Acceptance | **PARTIAL** — FE complete; server authz/ACID open |
| Overall module | **PARTIAL** |

**Not BLOCKED** for frontend annex ops. Backend/RBAC remain open Change Request / next phase items per warehouse contracts.
