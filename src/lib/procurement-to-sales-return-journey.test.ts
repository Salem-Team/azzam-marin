/**
 * Detailed procurement → inventory → sales → annex sales-return journey.
 * Vendor purchase-return is OUT_OF_ANNEX and intentionally absent.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  EMPTY_CUSTOMER_FORM,
  createCustomer,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import {
  createGoodsReceipt,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  getStockQty,
  listStockMovements,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createPurchaseInvoice,
  postPurchaseInvoice,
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
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import {
  createSalesReturn,
  eligibleReturnQty,
  postSalesReturn,
  salesReturnFinancialCredit,
  __resetSalesReturnsStoreForTests,
} from "@/lib/sales-returns-store";
import { EMPTY_SUPPLIER_FORM } from "@/lib/suppliers/supplier-validation";
import {
  createSupplier,
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
import {
  createWarehouse,
  __resetWarehousesStoreForTests,
} from "@/lib/warehouses-store";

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
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
  } as Storage;
}

describe("procurement → sales return journey (annex path)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests();
    __resetItemsStoreForTests();
    __resetCustomersStoreForTests();
    __resetSuppliersStoreForTests();
    __resetPurchaseOrdersStoreForTests();
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();
  });

  it("GR stock → SI issue → partial SR restock once; no purchase-return path", () => {
    const wh = createWarehouse({
      code: "WH-JRN",
      nameEn: "Journey WH",
      nameAr: "مخزن رحلة",
      kind: "main",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-JRN-1",
      nameEn: "Journey Part",
      nameAr: "قطعة رحلة",
      itemType: "spare_part",
      unitOfMeasure: "EA",
      minStock: "1",
      costUsd: "10",
      sellUsd: "25",
      status: "active",
    });
    const supplier = createSupplier({
      ...EMPTY_SUPPLIER_FORM,
      code: "SUP-JRN",
      nameEn: "Journey Supplier",
      nameAr: "مورد رحلة",
      countryCode: "EG",
      category: "other",
      phone: "+20-100-000-0099",
      email: "jrn@example.com",
      whatsapp: "+20-100-000-0099",
    });
    const customer = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-JRN",
      nameEn: "Journey Customer",
      nameAr: "عميل رحلة",
    });

    const po = createPurchaseOrder({
      supplierId: supplier.id,
      warehouseId: wh.id,
      orderDate: "2026-04-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "20", unitPrice: "10" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");

    const gr = createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-04-02",
      notes: "",
      clientRequestId: "jrn-gr-1",
      lines: [{ itemId: item.id, quantity: "20" }],
    });
    // Duplicate GR key must not double stock
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-04-02",
      notes: "",
      clientRequestId: "jrn-gr-1",
      lines: [{ itemId: item.id, quantity: "20" }],
    });
    assert.equal(getStockQty(wh.id, item.id), 20);

    const pi = createPurchaseInvoice({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: [gr.id],
      invoiceDate: "2026-04-03",
      dueDate: "2026-04-30",
      supplierInvoiceNumber: "JRN-PI-1",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "20", unitPrice: "10" }],
    });
    postPurchaseInvoice(pi.id);
    postPurchaseInvoice(pi.id);
    assert.equal(getStockQty(wh.id, item.id), 20);

    const si = createSalesInvoice({
      customerId: customer.id,
      warehouseId: wh.id,
      invoiceDate: "2026-04-04",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        { itemId: item.id, quantity: "8", unitPrice: "25", discount: "0" },
      ],
    });
    postSalesInvoice(si.id);
    postSalesInvoice(si.id);
    assert.equal(getStockQty(wh.id, item.id), 12);
    assert.equal(eligibleReturnQty(si.id, item.id), 8);

    const draft = createSalesReturn({
      invoiceId: si.id,
      warehouseId: wh.id,
      returnDate: "2026-04-05",
      reason: "partial customer return",
      notes: "journey",
      lines: [{ itemId: item.id, quantity: "3", condition: "sellable" }],
    });
    assert.equal(draft.status, "draft");
    assert.equal(getStockQty(wh.id, item.id), 12);

    const credit = salesReturnFinancialCredit(draft);
    assert.ok(credit);
    assert.equal(credit!.amount, 75);

    postSalesReturn(draft.id);
    postSalesReturn(draft.id);
    assert.equal(getStockQty(wh.id, item.id), 15);
    assert.equal(eligibleReturnQty(si.id, item.id), 5);

    const restocks = listStockMovements().filter(
      (m) =>
        m.referenceType === "sales-return" &&
        m.referenceId === draft.id &&
        m.operationId === `sales-return:${draft.id}:restock:${item.id}`,
    );
    assert.equal(restocks.length, 1);

    // Explicit: no purchase-return reference types exist in this journey
    assert.equal(
      listStockMovements().filter((m) => m.referenceType === "purchase-return")
        .length,
      0,
    );
  });
});
