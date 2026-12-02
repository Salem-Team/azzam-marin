import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetImportShipmentsStoreForTests,
  createImportShipment,
  getImportShipmentById,
  ImportShipmentError,
  postImportShipmentReceipt,
} from "@/lib/import-shipments-store";
import {
  __resetInventoryStockStoreForTests,
  getStockQty,
  listStockMovements,
} from "@/lib/inventory-stock-store";
import {
  __resetItemsStoreForTests,
  createItem,
} from "@/lib/items-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
} from "@/lib/warehouses-store";
import type { SupplierRecord } from "@/types/supplier";
import type { WarehouseFormValues } from "@/types/warehouse";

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
  id: "sup-imp-stock",
  code: "SUP-IMP",
  origin: "user",
  nameEn: "Import Supplier",
  nameAr: "مورد استيراد",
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

function whForm(overrides: Partial<WarehouseFormValues> = {}): WarehouseFormValues {
  return {
    code: "WH-IMP",
    nameEn: "Import WH",
    nameAr: "مخزن استيراد",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

describe("import shipment stock posting", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetImportShipmentsStoreForTests();
  });

  it("posts lines to warehouse once and rejects duplicate", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-IMP-1",
      nameEn: "Imp item",
      nameAr: "صنف",
      status: "active",
    });
    const wh = createWarehouse(whForm());
    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "in_transit",
      expectedArrivalDate: "2026-05-01",
      actualArrivalDate: "",
      containerNumber: "C1",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId: item.id, quantity: "5", unitCost: "10", weightKg: "1" }],
    });

    const posted = postImportShipmentReceipt(shipment.id, wh.id);
    assert.ok(posted.stockPostedAt);
    assert.equal(posted.stockPostedWarehouseId, wh.id);
    assert.equal(getStockQty(wh.id, item.id), 5);
    assert.ok(
      listStockMovements().some(
        (m) => m.operationId === `import-receipt:${shipment.id}:${item.id}`,
      ),
    );

    assert.throws(
      () => postImportShipmentReceipt(shipment.id, wh.id),
      (err: unknown) =>
        err instanceof ImportShipmentError && err.code === "already-posted",
    );
    assert.equal(getStockQty(wh.id, item.id), 5);
    assert.equal(
      getImportShipmentById(shipment.id)?.stockPostedAt,
      posted.stockPostedAt,
    );
  });
});
