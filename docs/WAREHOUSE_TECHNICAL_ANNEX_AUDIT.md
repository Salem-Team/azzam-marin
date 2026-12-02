# Warehouse Module — Technical Annex Compliance & Correctness Audit

> **Audit date:** 2026-12-02  
> **Mode:** Audit-first, then targeted Critical/High corrections  
> **Contract:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) § إدارة المخازن والمخزون (+ related AC / role / reports)  
> **Prior baselines (not treated as proof):** [`INVENTORY_WAREHOUSE_AUDIT.md`](./INVENTORY_WAREHOUSE_AUDIT.md), [`INVENTORY_LEDGER_PHASE1.md`](./INVENTORY_LEDGER_PHASE1.md), [`INVENTORY_CROSS_MODULE_ACCEPTANCE_REPORT.md`](./INVENTORY_CROSS_MODULE_ACCEPTANCE_REPORT.md)  
> **Scope constraint:** Frontend-only browser `localStorage`. No Backend/Database/API authorization. Do not treat FE completion as production PASS.  
> **Superseding score (same 25 IDs):** baseline **46%** → gap closure **72%** → final **88%** — see [`WAREHOUSE_FINAL_COMPLIANCE_REPORT.md`](./WAREHOUSE_FINAL_COMPLIANCE_REPORT.md). Historical sections below preserve the original audit narrative.

---

## 1. Executive summary

The warehouse & inventory **frontend ledger** is real and largely coherent: multi-warehouse master CRUD, details, receive/issue/adjust/transfer against `inventory-stock-store`, shared on-hand SoT (`item-on-hand`), stocktaking MVP (periodic + surprise) with ledger apply + per-line idempotency, goods receipts posting stock with rollback snapshot, and cross-module acceptance coverage (16/16 historically).

It is **not** annex-complete for production. Formal inventory **reports** (`/reports/inventory` and TA-05-12…19 / TA-11-04) remain placeholders or absent. Permissions are **nav-visibility only** (`MOCK_USER_PERMISSIONS = null`). Stocktaking apply is **line-by-line**, not a single all-or-nothing transaction. Sales-linked issues and import/landed-cost stock paths are out of scope / missing.

**Confirmed High defect (Stage 1 → Stage 2 fixed):** `deleteWarehouse` previously deleted unconditionally despite JSDoc/UI guards. Store now throws `has-stock` when any ledger balance row exists; UI toasts map the error; regression test added. Weighted annex score unchanged (TA-05-01 / TA-AC-07 remain PARTIAL for FE-only / no server).

**Verdict:** Ready as a **frontend inventory workspace** with honest FE-local limits. **Not** ready for annex final acceptance or multi-user production claims.

---

## 2. Overall compliance percentage

### Method

Warehouse-scoped annex IDs audited (25):

- `TA-05-01` … `TA-05-19` (19)
- `TA-AC-07`, `TA-AC-08`, `TA-AC-09` (3)
- `TA-02-02-06`, `TA-02-02-07` (2)
- `TA-11-04` (1)

Scoring:

| Status | Weight |
|--------|--------|
| PASS | 1.0 |
| PARTIAL | 0.5 |
| FAIL / NOT FOUND | 0.0 |
| NOT TESTED | excluded from denominator |

$$
\text{compliance} = \frac{\sum weight}{n} \times 100
$$

where \(n\) = counted requirements (all 25 had a status; none excluded).

### Result

| Status | Count |
|--------|------:|
| PASS | 6 |
| PARTIAL | 11 |
| FAIL | 0* |
| NOT FOUND | 8 |
| NOT TESTED | 0 |

\*Functional defect on delete is scored inside **PARTIAL** for `TA-05-01` / `TA-AC-07` (store/UI mismatch), not as a separate FAIL requirement ID.

**Weighted score:** \(6 \times 1.0 + 11 \times 0.5 + 8 \times 0 = 11.5\)  
**Compliance:** \(11.5 / 25 = \mathbf{46\%}\)

> **Gap closure (same day):** After implementing ledger reports, receive/issue modes, GR activity fix, and stocktaking pre-flight, recalculated compliance is **72%** (12 PASS / 12 PARTIAL / 1 BLOCKED). See [`WAREHOUSE_ANNEX_GAP_CLOSURE_REPORT.md`](./WAREHOUSE_ANNEX_GAP_CLOSURE_REPORT.md). This section remains the historical audit baseline.

---

## 3. Technical Annex requirements matrix

| Requirement ID | Requirement | Implementation | Status | Evidence | Defect | Severity | Recommended action |
|----------------|-------------|----------------|--------|----------|--------|----------|--------------------|
| TA-05-01 | Multi-warehouse independent management | `warehouses-store`, `/warehouses`, `/warehouses/[id]` | PARTIAL | Unit `warehouses-store.test.ts` incl. `has-stock` delete guard; UI directory+details | FE-only / no multi-user (delete High defect fixed Stage 2) | Medium (remaining) | Keep FE persist honest; backend later |
| TA-05-02 | Warehouse type examples (main/new/used/engines) | `WarehouseKind` + seeds + form radios | PASS | Types + wizard + cards | Taxonomy only; no kind ops rules | Low | Keep; optional kind defaults later |
| TA-05-03 | Add stock | `receiveStock`; adjustments in; GR | PARTIAL | `inventory-stock-store`; adjust UI | No dedicated “Add stock” leaf | Medium | Optional dedicated receive UI |
| TA-05-04 | Goods receipt | `goods-receipts-store.createGoodsReceipt` | PARTIAL | Unit `goods-receipts-store.test.ts`; snapshot/restore | FE-only; browser E2E not re-run this audit | Medium | Browser GR QA; backend later |
| TA-05-05 | Stock issue | `issueStock`; adjustments out | PARTIAL | Unit + adjust UI | No sales-linked issue; no dedicated Issue page | Medium | Wire when sales invoices exist |
| TA-05-06 | Transfer between warehouses | `transferStock` (single persist) | PASS | Unit (atomic/idempotent); `/stock-transfers` | Not multi-tab ACID | Low | Keep; document tab races |
| TA-05-07 | Stock adjustment | `/stock-adjustments` → receive/issue `adjustment` | PASS | Unit + UI form | Minimal single-line form | Low | Optional multi-line |
| TA-05-08 | Periodic stocktaking | `stocktaking-store` kind=`periodic` | PASS | Unit `stocktaking-store.test.ts`; `/stocktaking` | Browser-local; apply not DB-atomic | Medium | Server authz later |
| TA-05-09 | Surprise stocktaking | same engine, kind=`surprise` | PASS | Same as TA-05-08 | Same limits | Medium | Same as TA-05-08 |
| TA-05-10 | Item movement history | `/stock-movements` | PARTIAL | Operational list + filters | Not formal report module | Medium | Reports phase |
| TA-05-11 | Current balance per warehouse | Ledger balances + WH details + SoT | PASS | `item-on-hand`, overview helpers, cross-module acceptance suite | FE-only | Low | Server persistence |
| TA-05-12 | Qty per item (report) | `/reports/inventory` | NOT FOUND | `ModulePlaceholder` | Missing | High (reports) | Implement report from ledger |
| TA-05-13 | Current inventory value | Dashboard mock / placeholder | NOT FOUND | Placeholder + mock KPI | Hardcoded ≠ ledger | High (reports) | Define FE cost rule × ledger |
| TA-05-14 | Low stock items | `inventory-low-stock` + `/low-stock` | PARTIAL | Shared on-hand rule | No velocity/period analytics | Medium | Keep helper; enrich later |
| TA-05-15 | Slow-moving items | — | NOT FOUND | No implementation | Missing | Medium | Reports phase |
| TA-05-16 | Best-selling items | — | NOT FOUND | No implementation | Needs sales history | Medium | After sales module |
| TA-05-17 | Fast-moving items | — | NOT FOUND | No implementation | Missing | Medium | Reports phase |
| TA-05-18 | Stock movement reports | — | NOT FOUND | Ops list ≠ report | Missing | Medium | Promote or build report |
| TA-05-19 | Inter-warehouse transfer reports | — | NOT FOUND | Transfers UI history only | Missing | Medium | Reports phase |
| TA-AC-07 | Warehouses management (acceptance) | Directory + details + CRUD wizard | PARTIAL | UI + unit + delete stock-guard + cross-module docs | FE-only / no capacity KPI / no RBAC | Medium (remaining) | Backend persistence |
| TA-AC-08 | Stock in/out/transfer (acceptance) | receive/issue/transfer stores + UIs | PARTIAL | Unit suite | No sales issue; FE-only | Medium | Sales hook later |
| TA-AC-09 | Stocktaking operations (acceptance) | Full FE session lifecycle | PARTIAL | Unit + UI | No server RBAC; apply line-by-line | Medium | Document; backend later |
| TA-02-02-06 | Warehouse manager: transfer | Same as TA-05-06 | PARTIAL | Transfer UI | Role not enforced | High (security honesty) | Do not claim RBAC |
| TA-02-02-07 | Warehouse manager: stocktaking | Same as TA-05-08/09 | PARTIAL | Stocktaking UI | Role not enforced | High (security honesty) | Do not claim RBAC |
| TA-11-04 | Inventory reports pack | `/reports/inventory` | NOT FOUND | Placeholder | Missing | High (reports) | Reports phase |

### Evidence levels used

| Level | Meaning |
|-------|---------|
| **Implemented** | Code path exists |
| **Tested** | Automated unit/integration assertion this audit |
| **Browser-verified** | Inspected in running UI this session (or cited prior with date) |

This audit **re-ran automated tests** (274 pass in full `npm test` / targeted inventory set). Browser re-verification of AR list + create success was available from recent local sessions; formal dual-locale viewport matrix for every stock screen was **not** fully re-executed on 2026-12-02 — marked accordingly in §10.

---

## 4. Implemented features verified (code + tests)

| Feature | Paths | Tested | Browser |
|---------|-------|--------|---------|
| WH create/edit wizard | `warehouse-form-dialog.tsx`, validation | Yes | Yes (recent) |
| WH activate/deactivate | `setWarehouseStatus` + dialogs | Yes | Partial |
| WH details ledger-scoped | `warehouse-details-view.tsx`, `warehouse-details.ts` | Yes | Prior |
| Ledger SoT on-hand | `item-on-hand.ts` | Yes | Prior |
| Receive / issue / adjust | `inventory-stock-store.ts`, adjust directory | Yes | Prior Phase 1 |
| Atomic transfer + `toWarehouseId` | `transferStock` | Yes | Prior |
| Inactive WH rejected on stock ops | `assertActiveWarehouse` | Yes | Code |
| GR posts stock + rollback snapshot | `goods-receipts-store.ts` | Yes | Not re-run |
| Stocktaking periodic/surprise + apply idempotency | `stocktaking-store.ts` | Yes | Prior Phase 2 |
| Low-stock from shared on-hand | `inventory-low-stock.ts` | Indirect | Prior |
| Cross-module item identity / isolation | `inventory-cross-module*.ts` | Yes (16 acceptance) | Prior |
| Movements list | `stock-movements-directory.tsx` | — | Prior |

---

## 5. Partially implemented requirements

- Multi-WH management without server / multi-user durability.
- Add stock / issue via adjustments rather than dedicated annex-named screens.
- GR without import-shipment / landed-cost connection.
- Movement **history** without formal **reports**.
- Low stock without slow/fast/best-seller analytics.
- Stocktaking without server approval/RBAC; apply not all-or-nothing.
- Role “مدير المخازن” not enforced at mutation boundary.

---

## 6. Missing requirements

- TA-05-12 Qty-per-item inventory report  
- TA-05-13 Current inventory **value** (ledger × cost)  
- TA-05-15 Slow-moving  
- TA-05-16 Best-selling  
- TA-05-17 Fast-moving  
- TA-05-18 Formal stock movement report  
- TA-05-19 Formal transfer report  
- TA-11-04 Inventory reports pack (`/reports/inventory` is `ModulePlaceholder`)  
- Sales-linked stock issue / returns restock  
- Server RBAC, concurrency control, durable audit  

---

## 7. Confirmed defects and severity

| ID | Defect | Severity | Status after Stage 2 |
|----|--------|----------|----------------------|
| WH-DEL-01 | `deleteWarehouse` JSDoc says refuse when balances exist; implementation deletes always → orphan ledger rows possible | **High** | **Fixed** (store throws `has-stock`; regression test) |
| WH-STK-01 | Stocktaking `applyStocktakingSession` is line-by-line; partial apply → `failed` with some lines already posted | Medium | Documented; no rewrite (by design + resume/idempotency) |
| WH-GR-01 | GR mid-loop `receiveStock` activity rows not rolled back when later line fails (balances are restored) | Medium | Documented; activity honesty gap |
| WH-PERM-01 | `MOCK_USER_PERMISSIONS = null` — all nav visible; no mutation permission checks | High *(honesty / acceptance)* | Documented blocker — not inventable without backend |
| WH-RPT-01 | Inventory reports placeholder / mock dashboard value | High *(annex reports)* | Blocker for reports phase |
| WH-DOC-01 | Compliance matrix route inventory still lists some WH routes as `ModulePlaceholder` (stale) | Low | Corrected in matrix update |

---

## 8. Test scenarios and actual results

### Automated (executed 2026-12-02)

Command (inventory-focused files; project `npm test` also runs full suite):

```bash
npm test
```

**Result:** `# tests 275` / `# pass 275` / `# fail 0` (includes warehouses delete guard + inventory-stock, stocktaking, goods-receipts, item-on-hand, cross-module acceptance, overview, validation, details).

Targeted coverage mapped to requested scenarios:

| # | Scenario | Result |
|---|----------|--------|
| 1 | WH create/edit | PASS (`warehouses-store.test.ts`) |
| 2 | Duplicate WH code | PASS (store + validation) |
| 3 | Inactive WH op rejection | PASS (`inventory-stock-store.test.ts`) |
| 4 | Receipt / issue math | PASS |
| 5 | ±/neg adjustments | PASS (via receive/issue types) |
| 6 | Atomic transfers | PASS |
| 7 | Idempotent ops (`operationId`) | PASS (stock + stocktaking) |
| 8 | Warehouse isolation | PASS (details + acceptance) |
| 9 | Item total = WH ledger sum | PASS (`item-on-hand` + acceptance) |
| 10 | Ledger vs catalog-demo | PASS (`item-on-hand.test.ts`) |
| 11 | Stocktaking variance/approve | PASS |
| 12 | Stocktaking duplicate apply | PASS (idempotent lines) |
| 13 | Read-only zero mutations | PASS (acceptance / SoT rule) |
| 14 | Cross-module identity | PASS (16 acceptance) |
| 15 | Invalid IDs / input | PASS (StockError / validation) |
| 16 | Delete with stock blocked | PASS after Stage 2 fix |

### Lint / typecheck / build

| Command | Result (2026-12-02 Stage 2) |
|---------|-------------------------------|
| `npm test` | **PASS** — 275/275 |
| `npm run lint` | **PASS** |
| `npm run typecheck` | **PASS** (after removing invalid `qtyOnHand` from delete-guard fixture) |
| `npm run build` | **PASS** |

---

## 9. Relevant source code paths

| Area | Paths |
|------|-------|
| Routes | `src/app/(erp)/warehouses/**`, `stock-*`, `stocktaking/**`, `goods-receipts`, `low-stock`, `reports/inventory` |
| Stores | `warehouses-store.ts`, `inventory-stock-store.ts`, `stocktaking-store.ts`, `goods-receipts-store.ts` |
| SoT | `item-on-hand.ts`, `inventory-overview.ts`, `inventory-low-stock.ts`, `inventory-cross-module.ts` |
| UI | `src/components/warehouses/**`, `src/components/inventory/**`, `src/components/stocktaking/**`, `purchasing/goods-receipts-directory.tsx` |
| Permissions | `src/config/permissions.ts` (`MOCK_USER_PERMISSIONS = null`) |
| Tests | listed in §8 |

---

## 10. Browser QA (Arabic / English)

Executed 2026-12-02 against `next start` on `http://127.0.0.1:3477` (port 3456 was contested by a flapping `live-server`).

| Surface | AR | EN | Notes |
|---------|----|----|-------|
| `/warehouses` directory | **Verified** | **Verified** | KPIs, 4 WH cards, Import/Export/DateRangeFilter, honest empty ledger panels, FE-local disclaimer |
| `/warehouses/wh-main` | **Verified** | — | Tabs (overview/items/movements/…), deactivate/delete/edit, honest empty balances; valuation disclaimer |
| `/reports/inventory` | **Verified** | — | `ModulePlaceholder` (“مساحة عمل الوحدة”) — NOT a real report |
| Stock transfer/adjust/movements/stocktaking | Prior Phase 1/2 | Prior | Not fully re-clicked this session |
| RTL/LTR shell | **Verified** | **Verified** | AR labels + RTL chrome; EN LTR earlier same session |

**Distinction:** Directory + detail + reports placeholder are **browser-verified this session**. Other stock screens remain **implemented + unit-tested**, with earlier Phase browser evidence.

---

## 11. Known architectural limitations

1. Browser `localStorage` only — not multi-user, not durable server audit.  
2. Permissions are UI nav filters only; mutations are unrestricted in FE.  
3. Concurrent tabs can race on stock/WH stores.  
4. Stocktaking apply is resumable/idempotent per line, not ACID across all lines.  
5. Catalog `qtyOnHand` remains demo fallback when no ledger rows exist — correctly labeled, easy to misread if UI copy is ignored.  
6. Dashboard inventory value KPI is mock — must not be treated as ledger valuation.  
7. No FIFO/AVG landed-cost valuation engine.

---

## 12. Recommended next implementation phases

1. **P0:** Keep delete stock-guard (done Stage 2); add browser GR + transfer smoke to CI/docs.  
2. **P1 — Reports:** Replace `/reports/inventory` placeholder with ledger-backed qty / low-stock / movements / transfers; define explicit FE valuation rule for TA-05-13.  
3. **P1 — Ops UX:** Dedicated Issue / Receive entries if product wants annex naming parity.  
4. **P2 — Sales hooks:** Issue/restock from invoices/returns when sales module exists.  
5. **P2 — Backend:** Persist ledger + WH + stocktaking; enforce real RBAC; multi-user concurrency.  
6. **P3:** Slow/fast/best-seller analytics once sales movement history exists.

---

## Stage 2 corrections applied

| Defect | Change |
|--------|--------|
| WH-DEL-01 | `deleteWarehouse` now refuses when any ledger balance row exists for the warehouse (`has-stock`); unit regression added; directory/details toast on `has-stock` |

No second ledger. No annex rewrite. No unrelated module churn.

---

## Final verification (Stage 2 close)

| Check | Result |
|-------|--------|
| `npm test` | PASS — 275/275 |
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm run build` | PASS |
| Browser EN `/warehouses` | PASS (live UI) |
| Browser AR `/warehouses` + `/warehouses/wh-main` | PASS (RTL) |
| Browser AR `/reports/inventory` | Confirmed placeholder (gap) |

Weighted annex compliance remains **46%** (6 PASS / 11 PARTIAL / 8 NOT FOUND). High delete defect fixed; reports + RBAC + server remain blockers.
