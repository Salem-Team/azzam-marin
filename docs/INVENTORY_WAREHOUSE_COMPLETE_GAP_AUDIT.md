# Inventory · Warehouse · Stocktaking — Complete Gap Audit

> **Date:** 2026-12-04  
> **Contract:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md) § إدارة المخازن والمخزون + related ops  
> **Architecture:** Frontend-only · `inventory-stock-store` remains the sole stock ledger SoT  
> **Evidence priority:** Annex → project rules → live source → tests → prior reports (historical only)

---

## 0. Scope & method

Reviewed annex warehouse/inventory operations and reports, live routes under `/warehouses`, `/stock-*`, `/stocktaking`, `/low-stock`, `/reports/inventory`, item/spare inventory panels, and purchasing/sales stock mutation paths. Prior reports (`INVENTORY_WAREHOUSE_PURCHASING_GAP_AUDIT.md`, stocktaking reports) used as history only.

---

## 1. Dependency map (unchanged SoT)

```
Catalog / Spare / Engine
        │
Warehouses master ──► inventory-stock-store (balances + movements) ◄── SoT
        ▲                         ▲
   Warehouse UI          GR / Sales / Transfer / Adjust / Stocktaking
        │                         │
   Reports + Dashboard selectors (same ledger)
```

| Mutator | Affects stock? |
|---------|----------------|
| `inventory-stock-store` receive/issue/transfer/opening/adjustment | **Yes — sole** |
| Goods receipts | Yes via `receiveStock` |
| Purchase orders / import costs / purchase invoices | **No** |
| Sales invoice post / approved sellable return | Yes via issue/receive |
| Stocktaking apply | Yes via adjustment ops |
| Draft docs | **No** |

---

## 2. Requirement → code map (annex §177–213)

| Annex capability | TA ids | Implementation | Status (FE) |
|------------------|--------|----------------|-------------|
| Multi-warehouse | TA-05-01/02 | `warehouses-store`, `/warehouses`, `[id]` | IMPLEMENTED (FE) |
| Add stock | TA-05-03 | `receiveStock`, `/stock-adjustments` | IMPLEMENTED |
| Goods receipt | TA-05-04 | `goods-receipts-store` → ledger | IMPLEMENTED |
| Stock issue | TA-05-05 | `issueStock`, sales post | IMPLEMENTED |
| Transfer | TA-05-06 | `transferStock` / batch | IMPLEMENTED |
| Adjustment | TA-05-07 | count mode + stocktaking | IMPLEMENTED |
| Periodic / surprise stocktaking | TA-05-08/09 | `stocktaking-store` + UI | IMPLEMENTED |
| Movement history | TA-05-10 | `/stock-movements` + item panel | IMPLEMENTED |
| Balance per WH | TA-05-11 | ledger + WH details | IMPLEMENTED (FE) |
| Qty / value / low / slow / best / fast / movements / transfers reports | TA-05-12…19 | `inventory-reports` + `/reports/inventory` | IMPLEMENTED; value = catalog×qty estimate (PARTIAL honesty) |
| Low stock page | TA-05-14 | `/low-stock` + DateRange/Import/Export | IMPLEMENTED |
| Server RBAC / WAC / multi-user ACID | — | — | **BLOCKED** |

---

## 3. Gaps found this wave (actionable)

| ID | Defect | Root cause | Fix class | Disposition |
|----|--------|------------|-----------|-------------|
| CG-01 | `?item=` deep-link on `/stock-movements` emptied rows (referenceQuery treated item code as ref) | Query wired to wrong filter | FE | **Fixed** — resolve id/code → `itemId` |
| CG-02 | Warehouse movement CTAs ignored warehouse scope | Hardcoded `/stock-movements` | FE | **Fixed** — `stockMovementsHref({ warehouse })` |
| CG-03 | Item/spare reserved shown as `—` without honesty | Missing i18n | FE | **Fixed** — `reservedNotTracked` |
| CG-04 | Item overview “view details” went to `/warehouses` | Wrong CTA | FE | **Fixed** — `?tab=inventory` |
| CG-05 | Low-stock lacked dense-list chrome | Missing DateRange/Import/Export/WH | FE | **Fixed** — `low-stock-directory` |
| CG-06 | Stocktaking WH panel only listed sessions | No create deep-link | FE | **Fixed** — `?create=1` + new session CTA |
| CG-07 | Side-panel refs not document-linked | Plain text | FE | **Fixed** — `resolveMovementDocumentLink` |
| CG-08 | Stock-movements page missing Suspense for searchParams | Pattern gap | FE | **Fixed** |
| CG-09 | Slow-moving only inside reports pack | Discoverability | FE | **Fixed** — link from `/low-stock` |
| CG-10 | WAC / server audit / reserved qty engine | Architecture | BLOCKED | Documented |
| CG-11 | Inventory value ≠ accounting valuation | Catalog cost × qty only | PARTIAL | Honest disclaimer kept |

---

## 4. Preserved engines (do not rebuild)

- `inventory-stock-store`, `warehouses-store`, `stocktaking-store`, `goods-receipts-store`
- Sales inventory post/return paths
- `inventory-reports` selectors + CSV exporters
- Design system `.am-*`, DateRangeFilter, Import/Export on dense lists

---

## 5. Acceptance criteria for this audit wave

- [x] Ledger remains single SoT (no duplicate stores)
- [x] Deep-links resolve to correct filtered movements
- [x] Warehouse/item/spare inventory UX honest on reserved qty
- [x] Dense lists keep DateRange + Import/Export
- [x] Stocktaking create prefill from warehouse
- [x] BLOCKED/PARTIAL items not marked VERIFIED without evidence
