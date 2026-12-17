import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import {
  createGoodsReceipt,
  listGoodsReceipts,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  createDirectPurchaseInvoice,
  listPurchaseInvoices,
  postPurchaseInvoice,
  updateDirectPurchaseInvoiceDraft,
  purchaseInvoiceOutstandingReceiveQty,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  getPurchaseOrderById,
  listPurchaseOrders,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import {
  __resetCashboxesStoreForTests,
} from "@/lib/cashboxes-store";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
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
  id: "sup-direct-pi",
  code: "SUP-DPI",
  origin: "user",
  nameEn: "Direct PI Supplier",
  nameAr: "مورد فاتورة مباشرة",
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
describe("direct purchase invoice draft edit", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
    __resetCashboxesStoreForTests();
    __resetCustomersStoreForTests([]);
  });

  function setup() {
    const a = createItem({ ...EMPTY_ITEM_FORM, itemCode: "IT-ED-A", nameEn: "Edit A", nameAr: "أ", status: "active", costUsd: "10" });
    const b = createItem({ ...EMPTY_ITEM_FORM, itemCode: "IT-ED-B", nameEn: "Edit B", nameAr: "ب", status: "active", costUsd: "20" });
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const draft = createDirectPurchaseInvoice({
      supplierId: supplier.id,
      warehouseId: whId,
      supplierInvoiceNumber: "SUP-ED-1",
      invoiceDate: "2026-12-08",
      dueDate: "2027-01-08",
      currency: "USD",
      notes: "",
      lines: [{ itemId: a.id, quantity: "10", unitPrice: "10" }],
    });
    return { a, b, whId, draft };
  }

  function edit(id: string, whId: string, lines: Array<{ itemId: string; quantity: string; unitPrice: string }>) {
    return updateDirectPurchaseInvoiceDraft(id, {
      supplierId: supplier.id,
      warehouseId: whId,
      supplierInvoiceNumber: "SUP-ED-2",
      invoiceDate: "2026-12-09",
      dueDate: "2027-02-01",
      currency: "USD",
      notes: "edited",
      lines,
    });
  }

  it("updates lines and header and keeps the commitment PO in sync", () => {
    const { a, b, whId, draft } = setup();
    const next = edit(draft.id, whId, [
      { itemId: a.id, quantity: "6", unitPrice: "12" },
      { itemId: b.id, quantity: "3", unitPrice: "20" },
    ]);
    assert.equal(next.id, draft.id);
    assert.equal(next.number, draft.number);
    assert.equal(next.status, "draft");
    assert.equal(next.supplierInvoiceNumber, "SUP-ED-2");
    assert.equal(next.dueDate, "2027-02-01");
    assert.equal(purchaseInvoiceTotal(next), 6 * 12 + 3 * 20);
    assert.equal(listPurchaseInvoices().length, 1);

    const po = getPurchaseOrderById(next.purchaseOrderId)!;
    assert.equal(po.lines.length, 2);
    assert.equal(po.lines.find((l) => l.itemId === a.id)!.quantity, 6);
    assert.equal(po.lines.find((l) => l.itemId === b.id)!.unitPrice, 20);
    assert.equal(purchaseInvoiceOutstandingReceiveQty(next), 9);
    assert.equal(listPurchaseOrders().length, 1);
  });

  it("protects quantities already received on the commitment PO", () => {
    const { a, b, whId, draft } = setup();
    createGoodsReceipt({
      purchaseOrderId: draft.purchaseOrderId,
      warehouseId: whId,
      receiptDate: "2026-12-09",
      notes: "",
      lines: [{ itemId: a.id, quantity: "4" }],
      clientRequestId: "ed-gr-1",
    });

    assert.throws(
      () => edit(draft.id, whId, [{ itemId: a.id, quantity: "3", unitPrice: "10" }]),
      (e: unknown) => e instanceof PurchaseInvoiceError && e.code === "qty-below-received",
    );
    assert.throws(
      () => edit(draft.id, whId, [{ itemId: b.id, quantity: "3", unitPrice: "20" }]),
      (e: unknown) => e instanceof PurchaseInvoiceError && e.code === "received-line-removed",
    );

    const next = edit(draft.id, whId, [{ itemId: a.id, quantity: "4", unitPrice: "10" }]);
    const po = getPurchaseOrderById(next.purchaseOrderId)!;
    assert.equal(po.status, "received");
    assert.equal(purchaseInvoiceOutstandingReceiveQty(next), 0);
    assert.equal(listGoodsReceipts().length, 1);
  });

  it("refuses edits once the invoice is posted", () => {
    const { a, whId, draft } = setup();
    postPurchaseInvoice(draft.id);
    assert.throws(
      () => edit(draft.id, whId, [{ itemId: a.id, quantity: "5", unitPrice: "10" }]),
      (e: unknown) => e instanceof PurchaseInvoiceError && e.code === "not-draft",
    );
  });
});
