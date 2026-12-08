/**
 * Partial goods receipt must stamp stockPostedAt but must not force shipment "arrived".
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  createGoodsReceipt,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  createImportShipment,
  getImportShipmentById,
  __resetImportShipmentsStoreForTests,
} from "@/lib/import-shipments-store";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createPurchaseOrder,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import type { SupplierRecord } from "@/types/supplier";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

const supplier: SupplierRecord = {
  id: "sup-partial-arr",
  code: "SUP-PARR",
  origin: "user",
  nameEn: "Partial Arrival Supplier",
  nameAr: "مورد وصول جزئي",
  countryCode: "EG",
  category: "spareParts",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" },
  status: "active",
  totalPurchases: 0,
  totalPayments: 0,
  balance: 0,
  lastTransactionDate: "2026-01-01",
  purchaseOrderIds: [],
  purchaseIds: [],
  paymentIds: [],
};

describe("import-shipment-partial-arrival", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetImportShipmentsStoreForTests([]);
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
  });

  it("keeps shipment not arrived after partial GR; arrives only when PO fully received", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-PARR",
      nameEn: "Partial item",
      nameAr: "صنف",
      status: "active",
      costUsd: "10",
    });
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-12-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "10" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");

    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      status: "in_transit",
      expectedArrivalDate: "2026-12-01",
      actualArrivalDate: "",
      containerNumber: "CONT-PARR-1",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      shippingCompany: "Test Line",
      documentNotes: "",
      lines: [
        { itemId: item.id, quantity: "10", unitCost: "10", weightKg: "1" },
      ],
    });
    assert.equal(shipment.status, "in_transit");

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: INITIAL_WAREHOUSES[0]!.id,
      receiptDate: "2026-12-02",
      notes: "",
      lines: [{ itemId: item.id, quantity: "4" }],
    });

    const afterPartial = getImportShipmentById(shipment.id)!;
    assert.ok(afterPartial.stockPostedAt);
    assert.equal(afterPartial.status, "in_transit");
    assert.equal(afterPartial.actualArrivalDate, "");

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: INITIAL_WAREHOUSES[0]!.id,
      receiptDate: "2026-12-03",
      notes: "",
      lines: [{ itemId: item.id, quantity: "6" }],
    });

    const afterFull = getImportShipmentById(shipment.id)!;
    assert.equal(afterFull.status, "arrived");
    assert.ok(afterFull.actualArrivalDate);
  });
});
