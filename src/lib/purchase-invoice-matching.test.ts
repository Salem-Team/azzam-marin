import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import {
  createGoodsReceipt,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  buildPurchaseMatchLines,
  evaluateInvoiceMatch,
} from "@/lib/purchase-invoice-matching";
import {
  createPurchaseInvoice,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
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
  id: "sup-match",
  code: "SUP-MATCH",
  origin: "user",
  nameEn: "Match Supplier",
  nameAr: "مورد مطابقة",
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

describe("purchase invoice matching helpers", () => {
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

  it("builds ordered/received/invoiced match lines from stores", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-MATCH",
      nameEn: "Match item",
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
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "100" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: INITIAL_WAREHOUSES[0]!.id,
      receiptDate: "2026-12-02",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10" }],
    });

    const lines = buildPurchaseMatchLines(po.id);
    assert.equal(lines.length, 1);
    assert.equal(lines[0]!.orderedQty, 10);
    assert.equal(lines[0]!.receivedQty, 10);
    assert.equal(lines[0]!.invoicedQty, 0);
    assert.equal(lines[0]!.remainingInvoiceableQty, 10);
    assert.equal(lines[0]!.matchState, "partial");
  });

  it("surfaces invoice unit price variance from existing helpers", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-MATCH-2",
      nameEn: "Match item 2",
      nameAr: "صنف ٢",
      status: "active",
      costUsd: "10",
    });
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-12-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "100" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    const gr = createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: INITIAL_WAREHOUSES[0]!.id,
      receiptDate: "2026-12-02",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10" }],
    });

    const draft = createPurchaseInvoice({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: [gr.id],
      supplierInvoiceNumber: "SUP-M-1",
      invoiceDate: "2026-12-03",
      dueDate: "2026-12-20",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "105" }],
    });
    const posted = postPurchaseInvoice(draft.id);
    assert.equal(getPurchaseInvoiceById(posted.id)!.outstandingAmount, 1050);

    const lines = buildPurchaseMatchLines(po.id);
    assert.equal(lines[0]!.invoicedQty, 10);
    assert.equal(lines[0]!.lastInvoiceUnitPrice, 105);
    assert.equal(lines[0]!.priceVariance, 5);
    assert.equal(lines[0]!.matchState, "price_mismatch");
    assert.equal(evaluateInvoiceMatch(posted), "price_mismatch");
  });
});
