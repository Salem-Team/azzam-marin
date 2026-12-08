/**
 * Duplicate item lines must be rejected — stock/AP operationIds are per itemId.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import {
  EMPTY_CUSTOMER_FORM,
  createCustomer,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import {
  createGoodsReceipt,
  GoodsReceiptError,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  createPurchaseInvoice,
  PurchaseInvoiceError,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  createSalesInvoice,
  postSalesInvoice,
  SalesInvoiceError,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import {
  createSalesReturn,
  SalesReturnError,
  __resetSalesReturnsStoreForTests,
} from "@/lib/sales-returns-store";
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
  id: "sup-dup",
  code: "SUP-DUP",
  origin: "user",
  nameEn: "Dup Supplier",
  nameAr: "مورد مكرر",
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

describe("duplicate-line-integrity", () => {
  let warehouseId: string;
  let customerId: string;
  let itemId: string;

  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
    __resetCustomersStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();

    warehouseId = INITIAL_WAREHOUSES[0]!.id;
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-DUP",
      nameEn: "Dup item",
      nameAr: "صنف",
      status: "active",
      costUsd: "10",
      sellUsd: "20",
    });
    itemId = item.id;
    const customer = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-DUP",
      nameEn: "Dup Customer",
      nameAr: "عميل",
    });
    customerId = customer.id;
  });

  it("rejects duplicate item lines on sales invoices", () => {
    assert.throws(
      () =>
        createSalesInvoice({
          customerId,
          warehouseId,
          invoiceDate: "2026-12-08",
          paymentMethod: "credit",
          currency: "USD",
          notes: "",
          lines: [
            {
              itemId,
              quantity: "1",
              unitPrice: "20",
              discount: "0",
            },
            {
              itemId,
              quantity: "1",
              unitPrice: "20",
              discount: "0",
            },
          ],
        }),
      (e: unknown) =>
        e instanceof SalesInvoiceError && e.code === "duplicate-line-item",
    );
  });

  it("rejects duplicate item lines on goods receipts and purchase invoices", () => {
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-12-08",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId, quantity: "10", unitPrice: "10" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");

    assert.throws(
      () =>
        createGoodsReceipt({
          purchaseOrderId: po.id,
          warehouseId,
          receiptDate: "2026-12-08",
          notes: "",
          lines: [
            { itemId, quantity: "3" },
            { itemId, quantity: "2" },
          ],
        }),
      (e: unknown) =>
        e instanceof GoodsReceiptError && e.code === "duplicate-line-item",
    );

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId,
      receiptDate: "2026-12-08",
      notes: "",
      lines: [{ itemId, quantity: "10" }],
    });

    assert.throws(
      () =>
        createPurchaseInvoice({
          supplierId: supplier.id,
          purchaseOrderId: po.id,
          goodsReceiptIds: [],
          supplierInvoiceNumber: "SUP-DUP-1",
          invoiceDate: "2026-12-08",
          dueDate: "2026-12-15",
          currency: "USD",
          notes: "",
          lines: [
            { itemId, quantity: "5", unitPrice: "10" },
            { itemId, quantity: "5", unitPrice: "10" },
          ],
        }),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "duplicate-line-item",
    );
  });

  it("rejects duplicate item lines on sales returns", () => {
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-12-08",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId, quantity: "5", unitPrice: "10" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId,
      receiptDate: "2026-12-08",
      notes: "",
      lines: [{ itemId, quantity: "5" }],
    });
    const si = createSalesInvoice({
      customerId,
      warehouseId,
      invoiceDate: "2026-12-08",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        { itemId, quantity: "3", unitPrice: "20", discount: "0" },
      ],
    });
    postSalesInvoice(si.id);

    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: si.id,
          warehouseId,
          returnDate: "2026-12-08",
          reason: "dup",
          notes: "",
          lines: [
            { itemId, quantity: "1", condition: "sellable" },
            { itemId, quantity: "1", condition: "sellable" },
          ],
        }),
      (e: unknown) =>
        e instanceof SalesReturnError && e.code === "duplicate-line-item",
    );
  });
});
