import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { __resetGoodsReceiptsStoreForTests } from "@/lib/goods-receipts-store";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { purchaseDocumentRef, purchaseInvoiceForOrder } from "@/lib/purchase-document-ref";
import {
  convertPurchaseOrderToInvoice,
  voidPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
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
  id: "sup-ref",
  code: "SUP-REF",
  origin: "user",
  nameEn: "Ref Supplier",
  nameAr: "مورد",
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

function approvedOrder() {
  const item = createItem({ ...EMPTY_ITEM_FORM, itemCode: "IT-REF", nameEn: "Ref item", nameAr: "صنف", status: "active", costUsd: "10" });
  const po = createPurchaseOrder({
    supplierId: supplier.id,
    orderDate: "2026-03-01",
    expectedDeliveryDate: "",
    currency: "USD",
    notes: "",
    lines: [{ itemId: item.id, quantity: "5", unitPrice: "20" }],
  });
  setPurchaseOrderStatus(po.id, "submitted");
  setPurchaseOrderStatus(po.id, "approved");
  return po;
}

describe("CR-PI-03 purchase document ref", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
  });

  it("falls back to the order (resolver link) when no invoice exists", () => {
    const po = approvedOrder();
    assert.equal(purchaseInvoiceForOrder(po.id), null);
    const ref = purchaseDocumentRef(po.id);
    assert.equal(ref?.kind, "order");
    assert.equal(ref?.number, po.number);
    assert.equal(ref?.href, `/purchase-orders/${po.id}`);
  });

  it("shows and links the invoice that carries the order", () => {
    const po = approvedOrder();
    const inv = convertPurchaseOrderToInvoice(po.id);
    assert.equal(purchaseInvoiceForOrder(po.id)?.id, inv.id);
    assert.equal(purchaseInvoiceForOrder(po.number)?.id, inv.id);
    const ref = purchaseDocumentRef(po.id);
    assert.equal(ref?.kind, "invoice");
    assert.equal(ref?.number, inv.number);
    assert.equal(ref?.href, `/purchase-invoices/${inv.id}`);
  });

  it("ignores voided invoices", () => {
    const po = approvedOrder();
    const inv = convertPurchaseOrderToInvoice(po.id);
    voidPurchaseInvoice(inv.id);
    assert.equal(purchaseInvoiceForOrder(po.id), null);
    assert.equal(purchaseDocumentRef(po.id)?.kind, "order");
  });

  it("returns null for empty references", () => {
    assert.equal(purchaseDocumentRef(""), null);
    assert.equal(purchaseInvoiceForOrder(null), null);
  });
});
