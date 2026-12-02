# Purchasing Cross-Module Integration Map

**Date:** 2026-12-02  
**Mode:** Frontend-only (browser localStorage stores). Not multi-user server of truth.

## Chain (domestic)

`Supplier → Purchase Order → Confirm → Goods Receipt → Inventory Ledger → Warehouse Balance → Item / Spare Availability → Dashboard → Reports`

## Chain (import)

`Purchase Order → Import Shipment (in transit) → Import Cost Allocation → Goods Receipt → Inventory → Reports`

Direct `postImportShipmentReceipt` is **only** for shipments **without** a PO. PO-linked shipments must receive via Goods Receipts.

## Chain (finance — honest boundary)

`PO reference (commitment) ↛ payable`  
`Receipts/Payments vouchers + supplier.totalPurchases/balance (seed/demo fields) → Supplier AP views`

PO create/confirm does **not** invent payables or GL journals.

---

## Source of truth

| Entity | Store / key | Primary ID | Purchasing reference |
| --- | --- | --- | --- |
| Supplier | `azzam-marine:suppliers:v1` | `id` | PO.`supplierId`; `purchaseOrderIds[]` via `linkSupplierPurchaseOrder` |
| Catalog item | `azzam-marine:items:v1` | `id` (`itemCode` for routes) | PO/GR line.`itemId` |
| Spare part | `azzam-marine:spare-parts:v1` | spare `id` + linked `itemId` | Stock via ledger on `itemId` — no separate spare balance |
| Marine engine | `azzam-marine:marine-engines:v1` | engine `id` | Compatibility only; no PO quantity coupling |
| Warehouse | `azzam-marine:warehouses:v1` | `id` | PO.`warehouseId`; GR.`warehouseId` |
| Stock ledger | `azzam-marine:warehouse-stock:v1` | movement `id`; balance `(warehouseId,itemId)` | GR → `receiveStock` (`referenceType: goods-receipt`) |
| Purchase order | `azzam-marine:purchase-orders:v1` | `id` / `number` | — |
| Goods receipt | `azzam-marine:goods-receipts:v1` | `id` / `number` | `purchaseOrderId` required |
| Import shipment | `azzam-marine:import-shipments:v1` | `id` | optional `purchaseOrderId` |
| Import costs | `azzam-marine:import-costs:v1` | `id` | `shipmentId`; allocates to shipment lines only |
| Activity | `azzam-marine:client-activity:v1` | event `id` | PO / GR / import actions |
| Finance vouchers | `azzam-marine:receipts-payments:v1` | voucher `id` | No PO id field; supplier via `partyId` |

---

## Integration functions (reuse — do not duplicate)

| Function | Role |
| --- | --- |
| `createPurchaseOrder` | Draft PO; links supplier; activity; **no stock** |
| `setPurchaseOrderStatus` | Lifecycle; **no stock** |
| `createGoodsReceipt` | Validates PO → `receiveStock` → `applyReceiptToPurchaseOrder` → stamps linked import shipments |
| `receiveStock` | Sole stock mutation path for receipts |
| `postImportShipmentReceipt` | Non-PO import stock post; **rejects** when `purchaseOrderId` set (`use-goods-receipt`) |
| `prepareImportShipmentGrDraft` | Prefills GR path; navigates to `/goods-receipts?po=` |
| `allocateImportCosts` | Writes `allocatedUnitCost` on shipment lines; does not overwrite PO unit price |
| `listItemPurchaseHistory` | Derived PO/GR history by `itemId` |
| `getSupplierPurchasingSnapshot` | Live PO/GR counts & currency-safe totals |
| `activityEntityHref` | Deep links for activity / notifications |

---

## Module status vs purchasing

| Module | Status | Notes |
| --- | --- | --- |
| Suppliers | **PASS** | Live orders tab; analytics open-PO from live store |
| Items / catalog | **PASS** | Purchase history tab; shared `itemId` |
| Spare parts | **PASS** | Stock via shared ledger/`itemId` |
| Marine engines | **PARTIAL** | No automatic compatibility mutation from PO |
| Warehouses | **PASS** | GR targets warehouse; balances from ledger |
| Inventory / movements | **PASS** | GR reference on movements |
| Goods receipts | **PASS** | Required for PO receiving |
| Import shipments | **PASS** | PO link; transit ≠ stock; GR path for PO-linked |
| Import cost allocation | **PARTIAL** | Allocates on shipment lines; not catalog cost overwrite |
| Finance / AP | **PARTIAL** | PO not payable; balances use vouchers + seed fields |
| Sales availability | **PASS** | Shared ledger after GR only |
| Dashboard | **PASS** | Live PO card + activity deep links |
| Reports | **PASS** | `purchasing-import-reports` from live stores |
| Notifications | **PASS** | Prefer live purchasing activity over mock when present |
| Audit log | **PASS** | Entity deep links via `activityEntityHref` |

---

## Explicit non-integrations

- No backend / Prisma / server RBAC.
- No GL auto-post from PO.
- No blending USD+EGP without conversion snapshots.
- No second stock balance inside Purchasing.
