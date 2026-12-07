import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  createItem,
  getItemById,
} from "@/lib/items-store";
import {
  __resetPurchaseOrdersStoreForTests,
  createPurchaseOrder,
  setPurchaseOrderStatus,
} from "@/lib/purchase-orders-store";
import {
  listSupplierPriceHistory,
  summarizeSupplierPriceHistory,
} from "@/lib/supplier-price-history";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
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

describe("supplier-price-history", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetSuppliersStoreForTests();
    __resetPurchaseOrdersStoreForTests();
  });

  const activeSupplier: SupplierRecord = {
    id: "sup-sph",
    code: "SUP-SPH",
    origin: "seed",
    nameEn: "SPH Supplier",
    nameAr: "مورد",
    countryCode: "EG",
    category: "spareParts",
    taxId: "",
    phone: "",
    email: "",
    whatsapp: "",
    bank: {
      bankName: "",
      accountName: "",
      iban: "",
      swift: "",
      currency: "USD",
    },
    status: "active",
    totalPurchases: 0,
    totalPayments: 0,
    balance: 0,
    lastTransactionDate: "2026-01-01",
    purchaseOrderIds: [],
    purchaseIds: [],
    paymentIds: [],
  };

  it("derives PO line prices without overwriting prior rows", () => {
    __resetSuppliersStoreForTests([activeSupplier]);
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-SPH-1",
      nameEn: "Bolt",
      nameAr: "برغي",
      manufacturer: "M",
      countryCode: "EG",
      costUsd: "1",
      sellUsd: "2",
      sellEgp: "100",
    });

    const po1 = createPurchaseOrder({
      supplierId: activeSupplier.id,
      orderDate: "2026-01-10",
      expectedDeliveryDate: "2026-02-01",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "5", unitPrice: "10" }],
    });
    setPurchaseOrderStatus(po1.id, "submitted");
    setPurchaseOrderStatus(po1.id, "approved");

    const po2 = createPurchaseOrder({
      supplierId: activeSupplier.id,
      orderDate: "2026-02-10",
      expectedDeliveryDate: "2026-03-01",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "3", unitPrice: "12" }],
    });
    setPurchaseOrderStatus(po2.id, "submitted");
    setPurchaseOrderStatus(po2.id, "approved");

    const rows = listSupplierPriceHistory({
      itemId: item.id,
      supplierId: activeSupplier.id,
    });
    assert.equal(rows.length, 2);
    const stats = summarizeSupplierPriceHistory(rows);
    assert.equal(stats.count, 2);
    assert.equal(stats.last?.unitPrice, 12);
    assert.equal(stats.min, 10);
    assert.equal(stats.max, 12);
    assert.ok(getItemById(item.id));
  });
});