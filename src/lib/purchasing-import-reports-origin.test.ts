import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  purchasingImportPoSummary,
  purchasingInvoiceSummary,
} from "@/lib/purchasing-import-reports";
import {
  createDirectPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  getSupplierById,
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";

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

describe("purchasing reports origin split (CR-PI-02)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests();
    __resetSuppliersStoreForTests();
    __resetWarehousesStoreForTests([...INITIAL_WAREHOUSES]);
    __resetPurchaseOrdersStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
  });

  it("keeps direct_invoice commitments out of employeeFacing PO KPIs", () => {
    const supplier =
      getSupplierById("sup-volvo-penta") ?? getSupplierById("sup-yanmar");
    assert.ok(supplier);
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "RPT-ITM-1",
      nameEn: "Report Item",
      nameAr: "صنف تقرير",
      costUsd: "10",
      costEgp: "480",
    });
    createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-12-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      warehouseId: INITIAL_WAREHOUSES[0]!.id,
      lines: [{ itemId: item.id, quantity: "2", unitPrice: "10" }],
    });
    createDirectPurchaseInvoice({
      supplierId: supplier.id,
      warehouseId: INITIAL_WAREHOUSES[0]!.id,
      supplierInvoiceNumber: "SI-RPT-1",
      invoiceDate: "2026-12-01",
      dueDate: "2026-12-15",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "3", unitPrice: "12" }],
    });

    assert.equal(purchasingImportPoSummary(undefined, "employeeFacing").count, 1);
    assert.equal(purchasingImportPoSummary(undefined, "all").count, 2);
    assert.equal(purchasingImportPoSummary(undefined, "direct_invoice").count, 1);
    assert.equal(purchasingInvoiceSummary().draftCount, 1);
  });
});
