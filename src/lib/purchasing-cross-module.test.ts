import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import { addExchangeRate, __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import {
  __resetGoodsReceiptsStoreForTests,
  createGoodsReceipt,
} from "@/lib/goods-receipts-store";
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
import {
  activityEntityHref,
  getSupplierPurchasingSnapshot,
  buildPurchaseReceiptReport,
  listItemPurchaseHistory,
  purchaseOrderReceivingProgress,
} from "@/lib/purchasing-cross-module";
import {
  __resetPurchaseOrdersStoreForTests,
  createPurchaseOrder,
  getPurchaseOrderById,
  setPurchaseOrderStatus,
} from "@/lib/purchase-orders-store";
import { __resetDocumentNumberingForTests } from "@/lib/settings/document-numbering-store";
import {
  __resetSuppliersStoreForTests,
  getSupplierById,
} from "@/lib/suppliers-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
} from "@/lib/warehouses-store";
import type { PurchaseOrderFormValues } from "@/types/purchase-order";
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
  id: "sup-xmod",
  code: "SUP-X",
  origin: "user",
  nameEn: "Cross Mod Supplier",
  nameAr: "مورد تكامل",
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
    code: "WH-X",
    nameEn: "WH X",
    nameAr: "مخزن",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

function poForm(
  itemId: string,
  warehouseId: string,
  overrides: Partial<PurchaseOrderFormValues> = {},
): PurchaseOrderFormValues {
  return {
    supplierId: supplier.id,
    orderDate: "2026-06-01",
    expectedDeliveryDate: "2026-06-15",
    currency: "USD",
    notes: "",
    warehouseId,
    referenceNumber: "",
    lines: [{ itemId, quantity: "100", unitPrice: "10" }],
    ...overrides,
  };
}

describe("purchasing cross-module integration", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetDocumentNumberingForTests();
    __resetExchangeRatesStoreForTests([]);
    addExchangeRate({
      egpPerUsd: "50",
      effectiveDate: "2026-01-01",
      notes: "xmod",
    });
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetImportShipmentsStoreForTests();
    __resetClientActivityStoreForTests();
  });

  it("reuses supplier + item identity; confirm does not move stock", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-X-1",
      nameEn: "Filter",
      nameAr: "فلتر",
      status: "active",
    });
    const whA = createWarehouse(whForm({ code: "WH-A" }));
    const whB = createWarehouse(
      whForm({ code: "WH-B", nameEn: "B", nameAr: "ب" }),
    );
    const draft = createPurchaseOrder(poForm(item.id, whA.id));
    assert.equal(draft.supplierId, supplier.id);
    assert.equal(draft.lines[0]?.itemId, item.id);
    assert.ok(
      getSupplierById(supplier.id)?.purchaseOrderIds.includes(draft.id),
    );
    assert.equal(getStockQty(whA.id, item.id), 0);

    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    assert.equal(getStockQty(whA.id, item.id), 0);
    assert.equal(getStockQty(whB.id, item.id), 0);
    assert.equal(listStockMovements().length, 0);
  });

  it("partial then full GR updates warehouse A only and item history", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-X-2",
      nameEn: "Oil",
      nameAr: "زيت",
      status: "active",
    });
    const whA = createWarehouse(whForm({ code: "WH-A2" }));
    const whB = createWarehouse(
      whForm({ code: "WH-B2", nameEn: "B2", nameAr: "ب2" }),
    );
    const draft = createPurchaseOrder(poForm(item.id, whA.id));
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whA.id,
      receiptDate: "2026-06-10",
      notes: "",
      lines: [{ itemId: item.id, quantity: "40" }],
      clientRequestId: "gr-partial-1",
    });
    assert.equal(getStockQty(whA.id, item.id), 40);
    assert.equal(getStockQty(whB.id, item.id), 0);
    let po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.status, "partially_received");
    assert.equal(po.lines[0]?.receivedQty, 40);

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whA.id,
      receiptDate: "2026-06-12",
      notes: "",
      lines: [{ itemId: item.id, quantity: "60" }],
      clientRequestId: "gr-full-1",
    });
    assert.equal(getStockQty(whA.id, item.id), 100);
    assert.equal(getStockQty(whB.id, item.id), 0);
    po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.status, "received");

    const history = listItemPurchaseHistory(item.id);
    assert.equal(history.length, 1);
    assert.equal(history[0]?.orderedQty, 100);
    assert.equal(history[0]?.receivedQty, 100);
    assert.equal(history[0]?.supplierId, supplier.id);
    assert.ok(history[0]?.receiptNumbers.length >= 2);

    const snap = getSupplierPurchasingSnapshot(supplier.id);
    assert.equal(snap.fullyReceived, 1);
    assert.equal(snap.orderedValueByCurrency.USD, 1000);
    assert.equal(snap.receivedValueByCurrency.USD, 1000);
    assert.equal(snap.receiptCount, 2);

    const receiptReport = buildPurchaseReceiptReport({
      warehouseId: whA.id,
    });
    assert.equal(receiptReport.length, 2);
    assert.equal(
      receiptReport.reduce((s, r) => s + r.totalQty, 0),
      100,
    );

    assert.ok(
      listStockMovements().every(
        (m) =>
          m.referenceType === "goods-receipt" && m.warehouseId === whA.id,
      ),
    );
  });

  it("PO-linked import shipment must receive via goods receipt", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-X-3",
      nameEn: "Imp",
      nameAr: "شحن",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-IMP-X" }));
    const draft = createPurchaseOrder(poForm(item.id, wh.id));
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");

    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: draft.id,
      status: "in_transit",
      expectedArrivalDate: "2026-07-01",
      actualArrivalDate: "",
      containerNumber: "CX",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId: item.id, quantity: "100", unitCost: "10", weightKg: "1" }],
    });

    assert.throws(
      () => postImportShipmentReceipt(shipment.id, wh.id),
      (err: unknown) =>
        err instanceof ImportShipmentError && err.code === "use-goods-receipt",
    );
    assert.equal(getStockQty(wh.id, item.id), 0);

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: wh.id,
      receiptDate: "2026-07-02",
      notes: "",
      lines: [{ itemId: item.id, quantity: "100" }],
      clientRequestId: "gr-imp-1",
    });
    assert.equal(getStockQty(wh.id, item.id), 100);
    const stamped = getImportShipmentById(shipment.id);
    assert.ok(stamped?.stockPostedAt);

    assert.throws(
      () => postImportShipmentReceipt(shipment.id, wh.id),
      (err: unknown) =>
        err instanceof ImportShipmentError &&
        (err.code === "already-posted" || err.code === "use-goods-receipt"),
    );
    assert.equal(getStockQty(wh.id, item.id), 100);
  });

  it("activity href resolves purchasing entities", () => {
    assert.equal(
      activityEntityHref("purchase_order", "po-1"),
      "/purchase-orders/po-1",
    );
    assert.ok(activityEntityHref("goods-receipt", "gr-1")?.includes("goods-receipts"));
    assert.ok(
      activityEntityHref("import-shipment", "sh-1")?.includes("import-shipments"),
    );
  });

  it("receiving progress reflects partial GR without inventing finance fields", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-PROG",
      nameEn: "Prog",
      nameAr: "تقدم",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-PROG" }));
    const draft = createPurchaseOrder(poForm(item.id, wh.id));
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: wh.id,
      receiptDate: "2026-03-02",
      notes: "",
      lines: [{ itemId: item.id, quantity: "4" }],
    });
    const po = getPurchaseOrderById(draft.id)!;
    const progress = purchaseOrderReceivingProgress(po);
    assert.equal(progress.orderedQty, 100);
    assert.equal(progress.receivedQty, 4);
    assert.equal(progress.pct, 4);
    assert.equal(progress.receivedValue, 40);
    assert.equal(progress.remainingValue, 960);
  });

  it("preserves USD historical currency on FX-independent totals", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-X-4",
      nameEn: "USD item",
      nameAr: "صنف",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-USD" }));
    const draft = createPurchaseOrder(
      poForm(item.id, wh.id, { currency: "USD" }),
    );
    const rateBefore = draft.exchangeRateEgpPerUsd;
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    const after = getPurchaseOrderById(draft.id)!;
    assert.equal(after.currency, "USD");
    assert.equal(after.exchangeRateEgpPerUsd, rateBefore);
  });
});
