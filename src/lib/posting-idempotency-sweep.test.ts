/**
 * Cross-module posting idempotency sweep — FE local guarantees only.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  createCustomer,
  EMPTY_CUSTOMER_FORM,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import {
  createGoodsReceipt,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  getStockQty,
  receiveStock,
  transferStock,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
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

describe("posting idempotency sweep", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests();
    __resetItemsStoreForTests();
    __resetCustomersStoreForTests();
    __resetSuppliersStoreForTests();
    __resetPurchaseOrdersStoreForTests();
    __resetGoodsReceiptsStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();
  });

  it("GR → SI → partial sales return → second post does not double restock", () => {
    const wh = createWarehouse({
      code: "WH-SW",
      nameEn: "Sweep WH",
      nameAr: "مخزن",
      kind: "main",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-SW-1",
      nameEn: "Sweep Part",
      nameAr: "قطعة",
      itemType: "spare_part",
      unitOfMeasure: "EA",
      minStock: "1",
      costUsd: "10",
      sellUsd: "20",
      status: "active",
    });
    const supplier = createSupplier({
      ...EMPTY_SUPPLIER_FORM,
      code: "SUP-SW",
      nameEn: "Sweep Supplier",
      nameAr: "مورد",
      countryCode: "EG",
      category: "other",
      phone: "+20-100-000-0001",
      email: "sw@example.com",
      whatsapp: "+20-100-000-0001",
    });
    const customer = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-SW",
      nameEn: "Sweep Customer",
      nameAr: "عميل",
    });

    const po = createPurchaseOrder({
      supplierId: supplier.id,
      warehouseId: wh.id,
      orderDate: "2026-01-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "10" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");

    const grKey = "gr-sweep-idempotent";
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-01-05",
      notes: "",
      clientRequestId: grKey,
      lines: [{ itemId: item.id, quantity: "10" }],
    });
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-01-05",
      notes: "",
      clientRequestId: grKey,
      lines: [{ itemId: item.id, quantity: "10" }],
    });
    assert.equal(getStockQty(wh.id, item.id), 10);

    const inv = createSalesInvoice({
      customerId: customer.id,
      warehouseId: wh.id,
      invoiceDate: "2026-01-06",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        { itemId: item.id, quantity: "4", unitPrice: "20", discount: "0" },
      ],
    });
    postSalesInvoice(inv.id);
    postSalesInvoice(inv.id);
    assert.equal(getStockQty(wh.id, item.id), 6);
    assert.equal(eligibleReturnQty(inv.id, item.id), 4);

    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId: wh.id,
      returnDate: "2026-01-07",
      reason: "partial",
      notes: "",
      lines: [{ itemId: item.id, quantity: "2", condition: "sellable" }],
    });
    postSalesReturn(ret.id);
    postSalesReturn(ret.id);
    assert.equal(getStockQty(wh.id, item.id), 8);
    assert.equal(eligibleReturnQty(inv.id, item.id), 2);

    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 1,
      reason: "op-once",
      operationId: "sweep-receive-1",
    });
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 1,
      reason: "op-once",
      operationId: "sweep-receive-1",
    });
    assert.equal(getStockQty(wh.id, item.id), 9);
  });

  it("warehouse transfer operationId does not double-move stock", () => {
    const from = createWarehouse({
      code: "WH-SW-A",
      nameEn: "From",
      nameAr: "من",
      kind: "main",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    const to = createWarehouse({
      code: "WH-SW-B",
      nameEn: "To",
      nameAr: "إلى",
      kind: "other",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-SW-X",
      nameEn: "Xfer",
      nameAr: "نقل",
      itemType: "spare_part",
      unitOfMeasure: "EA",
      minStock: "0",
      costUsd: "1",
      sellUsd: "2",
      status: "active",
    });
    receiveStock({
      warehouseId: from.id,
      itemId: item.id,
      qty: 10,
      reason: "seed",
    });
    transferStock({
      fromWarehouseId: from.id,
      toWarehouseId: to.id,
      itemId: item.id,
      qty: 4,
      reason: "xfer",
      operationId: "sweep-xfer-1",
    });
    transferStock({
      fromWarehouseId: from.id,
      toWarehouseId: to.id,
      itemId: item.id,
      qty: 4,
      reason: "xfer",
      operationId: "sweep-xfer-1",
    });
    assert.equal(getStockQty(from.id, item.id), 6);
    assert.equal(getStockQty(to.id, item.id), 4);
  });
});
