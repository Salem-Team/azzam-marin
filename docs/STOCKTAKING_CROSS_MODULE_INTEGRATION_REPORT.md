# Stocktaking Cross-Module Integration Report

> **Date:** 2026-12-03  
> **Depends on:** [`INVENTORY_STOCKTAKING_IMPLEMENTATION_REPORT.md`](./INVENTORY_STOCKTAKING_IMPLEMENTATION_REPORT.md)  
> **Contract:** Technical Annex § عمليات المخزون / تقارير المخزون / Acceptance (تنفيذ عمليات الجرد)  
> **Architecture:** Frontend-only — inventory ledger remains the single source of truth.

---

## 1. Integration Architecture

```
Stocktaking Session
  → Count Lines (frozen snapshot + physical)
  → Variance Review / Recount
  → Approved Post
  → inventory-stock-store receiveStock/issueStock
  → Warehouse Balance + Item Movement History
  → Inventory Reports / Ops KPIs / Cross-module nav
```

Posting never invents a second ledger. Adjustments use:

- `referenceType: "stocktaking"`
- `referenceId: session.id`
- `referenceLineId: line.id`
- `operationId: stk:{sessionId}:line:{lineId}`
- reason includes `line=` + signed `diff=`

---

## 2. Existing Stores Reused

| Store | Role |
|-------|------|
| `inventory-stock-store` | Balances + movements SoT; receive/issue/transfer |
| `stocktaking-store` | Sessions, counts, approve, post |
| `goods-receipts-store` | Legitimate stock-in after snapshot |
| `purchase-orders-store` | PO lifecycle feeding GR |
| `sales-invoices-store` | Sales issues |
| `sales-returns-store` | Sellable restock |
| `items-store` / `warehouses-store` | Identity |
| `client-activity-store` | Frontend activity feed |
| `suppliers-store` / `customers-store` | Identity only — **no financial side-effects** |

---

## 3. Domain Functions Reused

- `receiveStock` / `issueStock` / `transferStock` / `getStockQty` / `listStockMovements` / `findMovementByOperationId`
- `createGoodsReceipt` / `postSalesInvoice` / `postSalesReturn`
- `reconcileSnapshotToLive` / `movementSignedQtyForWarehouse`
- New: `src/lib/stocktaking-integration.ts` selectors (item/warehouse/ops KPIs, document links, reconciliation breakdown)

---

## 4. Modules Integrated

| Module | Integration |
|--------|-------------|
| Inventory ledger / movements | Source labels + deep-link to stocktaking session |
| Stocktaking session | Reconciliation panel (snapshot / post-snapshot / expected / physical / final adj) |
| Warehouse details | Real stocktaking tab: KPIs + session list (not deep-link only) |
| Item details | Inventory panel: last count / physical / variance / history |
| Stocktaking directory | Ops KPIs (active, posted, under review, unresolved, posted adj) |
| Goods receipts / PO | Recognized as `receipt` + `goods-receipt` reference in reconcile |
| Sales / returns | Recognized as issue/receipt with sales references |
| Transfers | Both `transfer_out` / `transfer_in` sides |
| Spare parts / engines | Count by catalog `itemId` only (one stock qty, not per-engine) |
| Finance / AP-AR | **Explicitly not mutated** by stocktaking |
| GL journals | **BLOCKED** — no frontend GL architecture |

---

## 5. Data Relationships

| From | To | Key |
|------|----|-----|
| Movement | Session | `referenceType=stocktaking`, `referenceId` |
| Movement | Line | `referenceLineId` + `operationId` |
| Line | Movement | `applyMovementId` |
| Session | Warehouse | `warehouseId` → warehouse details tab |
| Line | Item | `itemId` → item details |
| Post-snapshot movement | GR/SI/SR/xfer | `referenceType` + `referenceId` → existing list deep-links |

Invalid/missing refs render without broken forced navigation (`href: null`).

---

## 6. Ledger Integration

Every posted stocktaking adjustment:

1. Goes through existing receive/issue APIs  
2. Updates warehouse balance via ledger  
3. Appears in item movement history  
4. Appears in `/stock-movements` with session link  
5. Is idempotent via `operationId`  

Draft/count/review stages never mutate stock.

---

## 7. Reconciliation Algorithm

```
Expected Current = Snapshot Qty + Σ signed(post-snapshot movements for item+warehouse)
Final Adjustment = Approved Physical − Live Qty
```

(Equivalent when live reconciles to expected.)

Movement identity uses `snapshotMovementIds` (IDs present at create), not fragile same-ms timestamps.

Signed types:

- receipt / transfer_in → +
- issue / transfer_out → −
- adjustment via adjust-up/down or stocktaking `diff=`
- opaque adjustment → block (`irreconcilable-movement`)

UI shows breakdown before/during review/post for variance lines.

---

## 8. Duplicate Prevention

- Create: optional `operationId`
- Post: per-line `operationId`; already-applied/skipped lines skipped on retry
- Terminal `applied` session: re-apply is no-op
- Scenario H test verifies movement count unchanged after retry

**Not claimed:** server ACID multi-line transaction. Partial failure → `failed` + resume.

---

## 9. End-to-End Test Results

File: `src/lib/stocktaking-cross-module.test.ts`

| Scenario | Result |
|----------|--------|
| A Purchase receipt | PASS — expected 110; physical 110 → 0 stocktaking adj |
| B Sales issue | PASS — expected 90; no duplicate shortage |
| C Sales return | PASS — return +5 included |
| D Transfer both sides | PASS — src 40 / dst 30; no extra adj |
| E Multi movement | PASS — net −3; physical 95 → adj −2 only |
| F Item history + nav | PASS — summary + movement→session |
| G Warehouse/ops KPIs | PASS — real session aggregates |
| H Duplicate post | PASS — no extra movement |
| Finance isolation | PASS — no SI/PO financial refs created |

Also green: `stocktaking-store.test.ts` (16) + `inventory-stock-store.test.ts` → **45** related tests pass.

```bash
npx tsx --test src/lib/stocktaking-store.test.ts \
  src/lib/stocktaking-cross-module.test.ts \
  src/lib/inventory-stock-store.test.ts
# → 45 pass / 0 fail

npm run typecheck  # pass
npm run build      # pass
```

Changed-file eslint: clean. Repo-wide lint still reports a pre-existing `topbar-date.tsx` setState-in-effect issue unrelated to this work.

---

## 10. Browser QA

Automated EN/AR browser pass was **not** re-executed in this session after UI wiring. Manual smoke recommended:

- Warehouse → Stocktaking tab lists sessions
- Item → Inventory shows stocktaking history after post
- Session reconciliation shows GR/sales/transfer links
- Movement detail → Open stocktaking session
- Directory ops KPIs update with sessions

---

## 11. Remaining Limitations

| Topic | Status |
|-------|--------|
| Server RBAC / multi-user locks | Not in FE architecture |
| ACID multi-line post | Line-by-line resume only |
| Dedicated `/reports/inventory` stocktaking tab | **PASS** (FE) — closed 2026-12-03; see `STOCKTAKING_DASHBOARD_REPORTS_COMPLETION.md` |
| Main dashboard KPI tile | **PASS** (FE) — closed 2026-12-03; `StocktakingOpsCard` on main dashboard |
| GR/SI/xfer detail pages | List deep-links only (existing route conventions) |
| GL / cash / AP / AR from stocktaking | BLOCKED / intentionally out of scope |
| Opaque mid-count adjustments | Block post (safe) |
| Physical − live after mid-count receipts | Can reverse receipt if physical ignores it — reviewer must use recon panel |

---

## 12. PASS / PARTIAL / BLOCKED

| Area | Classification |
|------|----------------|
| Ledger SoT posting + idempotency | **PASS** (FE) |
| GR / sales / return / transfer reconciliation | **PASS** (FE, unit evidence A–E) |
| Item + warehouse surfaces | **PASS** (FE) |
| Cross-module navigation by real IDs | **PASS** (FE; list deep-links where no detail route) |
| Finance isolation | **PASS** |
| Inventory report pack stocktaking tab | **PASS** (FE) |
| Main dashboard stocktaking KPI | **PASS** (FE) |
| Server audit / RBAC / ACID | **BLOCKED** until backend |
| GL accounting posting | **BLOCKED** |

**Overall complementary integration:** **PASS** for frontend operational + dashboard/reports surfaces; production/server/GL still **BLOCKED**.

Gap-closure detail: [`STOCKTAKING_DASHBOARD_REPORTS_COMPLETION.md`](./STOCKTAKING_DASHBOARD_REPORTS_COMPLETION.md).
