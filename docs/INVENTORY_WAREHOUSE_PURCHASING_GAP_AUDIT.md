# Inventory · Warehouse · Purchasing — Gap Audit (Phase 0)

> **Date:** 2026-12-03  
> **Contract:** [`TECHNICAL_ANNEX.md`](./TECHNICAL_ANNEX.md)  
> **Architecture:** Frontend-only · `inventory-stock-store` is the stock ledger SoT  
> **Evidence priority:** Live stores/tests over stale Oct/Dec matrix rows and older warehouse audit narrative (reports were placeholders; now implemented).

---

## 0. Applicable project rules

| Source | How it applies |
|--------|----------------|
| Arabic Technical Annex | Contractual stock/PO/GR/import/stocktaking requirements |
| `AGENTS.md` + `.cursor/rules/*` | Design system, 12h time, activity stamps, date-range/import-export on dense lists, FE-only |
| `PROJECT_COMPLIANCE_RULES.md` | Audit → implement → update traceability; no fake VERIFIED |
| Design system (`docs/design-system/*`) | Reuse `.am-*`, shared tables/dialogs, EN/AR RTL |
| Clean Code / existing architecture | Reuse `inventory-stock-store`, no duplicate ledgers |
| Precedence | Annex (what) → compliance (how) → existing SoT → design system → general practice |

---

## 1. Dependency map (source of truth)

```
CatalogItem / Spare / Engine
        │
        ▼
Warehouses (master) ──► inventory-stock-store (balances + movements) ◄── SoT
        ▲                         ▲
        │                         │
        │         ┌───────────────┼──────────────────────────┐
        │         │               │                          │
   Warehouse UI   │          Goods Receipts            Sales issue/return
   details/tabs   │               │                          │
                  │               ▼                          │
            Stocktaking     Purchase Orders ◄── Suppliers
                  │               │
                  │               ├── Import Shipments (PO-linked: no direct stock)
                  │               │         └── Import Costs (landed → catalog only)
                  │               └── Purchase Invoices → AP (no stock)
                  │
            Reports / Dashboard selectors (same ledger + docs)
```

| Store / module | Responsibility | Mutates stock? |
|----------------|----------------|----------------|
| `inventory-stock-store` | Balances + movements; receive/issue/transfer/opening | **Yes — sole SoT** |
| `warehouses-store` | Warehouse master | No |
| `goods-receipts-store` | GR create/post via `receiveStock` | Yes (via ledger) |
| `purchase-orders-store` | Commitment + receivedQty sync | **No stock** |
| `import-shipments-store` | Shipment master; non-PO may `postImportShipmentReceipt` | Yes only if **no** PO |
| `import-costs-store` | Allocation → catalog landed fields | **No stock** |
| `purchase-invoices-store` | AP recognition | **No stock** |
| `stocktaking-store` | Snapshot/reconcile/post adjustments | Yes (via ledger) |
| Catalog `qtyOnHand` | Demo fallback via `item-on-hand` | Display only when no ledger rows |

---

## 2. Gaps found (actionable)

| ID | Annex | Defect | Existing | Root cause | Fix class | Risk |
|----|-------|--------|----------|------------|-----------|------|
| G-01 | TA-05-04, AC-08 | GR catch restores ledger/receipts but **not** PO `receivedQty` if failure occurs after `applyReceiptToPurchaseOrder` | `createGoodsReceipt` try/catch | No PO snapshot/restore | **FE fix** | Medium — inconsistent PO vs stock |
| G-02 | TA-05-04, traceability | GR `receiveStock` omits `referenceLineId` (PO line id) | `goods-receipts-store` | Not wired | **FE fix** | Low |
| G-03 | TA-05-06 | `transferStockBatch` calls `transferStock` without `skipActivity`; mid-batch failure restores stock but may leave orphan activity | Batch wrapper | Missing skipActivity on transfer | **FE fix** | Low |
| G-04 | TA-03 / item history | Purchase history lacks PI links, receipt dates/IDs, landed cost | `listItemPurchaseHistory` | Incomplete selector | **FE fix** | Low |
| G-05 | Docs | Warehouse audit still says inventory reports placeholder | WAREHOUSE_* docs | Stale narrative | **Docs** | None |
| G-06 | Scenarios A–J | No single regression suite covering full PO→GR→ledger→history→import→PI path end-to-end | Scattered tests | Coverage gap | **FE tests** | Low |
| G-07 | TA-33 / import | Per-charge allocation already in store/UI (prior wave) | import-costs | Verify only | Preserve | — |
| G-08 | Catalog demo | `qtyOnHand` still used when **no** ledger rows | `item-on-hand` | By design, labeled `catalog-demo` | Keep honest; do not invent ledger zeros | — |
| G-09 | Backend | Server ACID, multi-user, WAC, RBAC | — | Architecture | **BLOCKED** | — |
| G-10 | TA-05 / reports | Adjustments + purchase-receipt report tabs missing from inventory reports pack | movements/transfers only | Incomplete report surface | **FE fix** | Low |
| G-11 | Warehouse details | Movement Ref column not linked to source documents; hardcoded "Ref" | ledger table | UX/traceability | **FE fix** | Low |
| G-12 | Movement links | `transfer-batch` / `opening-balance` / manual ops weak in `resolveMovementDocumentLink` | stocktaking-integration | Incomplete hrefs | **FE fix** | Low |

---

## 3. Preserved (do not rebuild)

- Ledger receive/issue/transfer/opening + operationId idempotency  
- GR as sole PO-linked stock path; import PO-linked throws `use-goods-receipt`  
- Stocktaking snapshot + post-snapshot reconcile + dashboard/report packs  
- Purchase invoice three-way match + AP  
- Warehouse details tabs (incl. stocktaking)  
- Inventory reports workspace (ledger-based)

---

## 4. Implementation order (this wave)

1. PO snapshot/restore + GR failure rollback (G-01)  
2. GR `referenceLineId` (G-02)  
3. Transfer batch `skipActivity` (G-03)  
4. Item purchase history enrichment (G-04)  
5. Cross-module scenario suite A–J subset (G-06)  
6. Traceability + completion report  

---

## 5. Test scenarios required

See completion report for executed Scenario A–J coverage and quality gates.
