/**
 * Cross-module scenarios A–J (inventory ↔ purchasing) — frontend ledger SoT.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetClientActivityStoreForTests, listClientActivity } from "@/lib/client-activity-store";
import {
  addExchangeRate,
  __resetExchangeRatesStoreForTests,
} from "@/lib/exchange-rates-store";
import {
  createGoodsReceipt,
  GoodsReceiptError,
  listGoodsReceipts,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  createImportShipment,
  ImportShipmentError,
  postImportShipmentReceipt,
  __resetImportShipmentsStoreForTests,
} from "@/lib/import-shipments-store";
import {
  approveImportCostAllocation,
  previewImportCostAllocation,
  upsertImportCost,
  __resetImportCostsStoreForTests,
  getImportCostByShipmentId,
  submitImportCostForReview,
} from "@/lib/import-costs-store";
import {
  getStockQty,
  listStockMovements,
  StockError,
  sumStockQtyForItem,
  transferStock,
  transferStockBatch,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { createItem, getItemById, __resetItemsStoreForTests } from "@/lib/items-store";
import { listItemPurchaseHistory } from "@/lib/purchasing-cross-module";
import {
  buildPurchaseMatchLines,
} from "@/lib/purchase-invoice-matching";
import {
  createPurchaseInvoice,
  postPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  getPurchaseOrderById,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import { __resetDocumentNumberingForTests } from "@/lib/settings/document-numbering-store";
import {
  applyStocktakingSession,
  approveStocktakingSession,
  createStocktakingSession,
  setStocktakingLineCount,
  submitStocktakingSession,
  __resetStocktakingStoreForTests,
} from "@/lib/stocktaking-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import {
  createWarehouse,
  __resetWarehousesStoreForTests,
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
  id: "sup-scen",
  code: "SUP-SCEN",
  origin: "user",
  nameEn: "Scenario Supplier",
  nameAr: "مورد سيناريو",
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
    code: "WH-S",
    nameEn: "WH S",
    nameAr: "مخزن",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

function approvePo(itemId: string, warehouseId: string, qty = "100") {
  const form: PurchaseOrderFormValues = {
    supplierId: supplier.id,
    orderDate: "2026-08-01",
    expectedDeliveryDate: "2026-08-20",
    currency: "USD",
    notes: "",
    warehouseId,
    referenceNumber: "",
    lines: [{ itemId, quantity: qty, unitPrice: "12" }],
  };
  const draft = createPurchaseOrder(form);
  setPurchaseOrderStatus(draft.id, "submitted");
  setPurchaseOrderStatus(draft.id, "approved");
  return getPurchaseOrderById(draft.id)!;
}

describe("inventory ↔ purchasing scenarios A–J", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetDocumentNumberingForTests();
    __resetExchangeRatesStoreForTests([]);
    addExchangeRate({
      egpPerUsd: "48",
      effectiveDate: "2026-01-01",
      notes: "scen",
    });
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetImportShipmentsStoreForTests();
    __resetImportCostsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetStocktakingStoreForTests();
    __resetClientActivityStoreForTests();
  });

  it("A+B: normal + partial then full receipt — stock once, remaining correct", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-A",
      nameEn: "A",
      nameAr: "أ",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-SC-A" }));
    const po = approvePo(item.id, wh.id, "100");
    assert.equal(getStockQty(wh.id, item.id), 0);

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-05",
      notes: "",
      lines: [{ itemId: item.id, quantity: "40" }],
      clientRequestId: "scen-gr-40",
    });
    assert.equal(getStockQty(wh.id, item.id), 40);
    assert.equal(getPurchaseOrderById(po.id)!.lines[0]!.receivedQty, 40);
    assert.equal(getPurchaseOrderById(po.id)!.status, "partially_received");

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-06",
      notes: "",
      lines: [{ itemId: item.id, quantity: "60" }],
      clientRequestId: "scen-gr-60",
    });
    assert.equal(getStockQty(wh.id, item.id), 100);
    assert.equal(getPurchaseOrderById(po.id)!.status, "received");
    const hist = listItemPurchaseHistory(item.id);
    assert.equal(hist[0]?.receipts.length, 2);
    assert.equal(hist[0]?.remainingQty, 0);
  });

  it("C: duplicate clientRequestId does not double stock", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-C",
      nameEn: "C",
      nameAr: "ج",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-SC-C" }));
    const po = approvePo(item.id, wh.id, "50");
    const a = createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-07",
      notes: "",
      lines: [{ itemId: item.id, quantity: "50" }],
      clientRequestId: "scen-dup",
    });
    const b = createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-07",
      notes: "",
      lines: [{ itemId: item.id, quantity: "50" }],
      clientRequestId: "scen-dup",
    });
    assert.equal(a.id, b.id);
    assert.equal(getStockQty(wh.id, item.id), 50);
    assert.equal(
      listStockMovements().filter((m) => m.referenceType === "goods-receipt")
        .length,
      1,
    );
  });

  it("D: cancelled PO cannot receive", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-D",
      nameEn: "D",
      nameAr: "د",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-SC-D" }));
    const po = approvePo(item.id, wh.id, "20");
    setPurchaseOrderStatus(po.id, "cancelled");
    assert.throws(
      () =>
        createGoodsReceipt({
          purchaseOrderId: po.id,
          warehouseId: wh.id,
          receiptDate: "2026-08-08",
          notes: "",
          lines: [{ itemId: item.id, quantity: "1" }],
        }),
      (err: unknown) =>
        err instanceof GoodsReceiptError && err.code === "po-not-receivable",
    );
    assert.equal(getStockQty(wh.id, item.id), 0);
  });

  it("E: transfer conserves company stock", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-E",
      nameEn: "E",
      nameAr: "هـ",
      status: "active",
    });
    const a = createWarehouse(whForm({ code: "WH-SC-E1" }));
    const b = createWarehouse(
      whForm({ code: "WH-SC-E2", nameEn: "B", nameAr: "ب" }),
    );
    const po = approvePo(item.id, a.id, "30");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: a.id,
      receiptDate: "2026-08-09",
      notes: "",
      lines: [{ itemId: item.id, quantity: "30" }],
      clientRequestId: "scen-e-gr",
    });
    transferStock({
      fromWarehouseId: a.id,
      toWarehouseId: b.id,
      itemId: item.id,
      qty: 12,
      operationId: "scen-e-xfer",
    });
    assert.equal(getStockQty(a.id, item.id), 18);
    assert.equal(getStockQty(b.id, item.id), 12);
    assert.equal(sumStockQtyForItem(item.id), 30);
  });

  it("F: stocktaking after GR reconciles post-snapshot movement", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-F",
      nameEn: "F",
      nameAr: "ف",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-SC-F" }));
    const po = approvePo(item.id, wh.id, "50");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-10",
      notes: "",
      lines: [{ itemId: item.id, quantity: "50" }],
      clientRequestId: "scen-f-gr",
    });
    const session = createStocktakingSession({
      warehouseId: wh.id,
      kind: "periodic",
      scopeMode: "ledger_all",
    });
    const po2 = approvePo(item.id, wh.id, "5");
    createGoodsReceipt({
      purchaseOrderId: po2.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-11",
      notes: "",
      lines: [{ itemId: item.id, quantity: "5" }],
      clientRequestId: "scen-f-post-snap",
    });
    const line = session.lines.find((l) => l.itemId === item.id)!;
    // Counted as of the snapshot (50) → zero variance; the later receipt of 5
    // stays (AM-32 "variance at count")
    setStocktakingLineCount(session.id, line.id, 50);
    submitStocktakingSession(session.id);
    approveStocktakingSession(session.id);
    applyStocktakingSession(session.id);
    assert.equal(getStockQty(wh.id, item.id), 55);
  });

  it("G: import cost allocation does not create stock; GR posts once", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-G",
      nameEn: "G",
      nameAr: "غ",
      status: "active",
      costUsd: "10",
    });
    const wh = createWarehouse(whForm({ code: "WH-SC-G" }));
    const po = approvePo(item.id, wh.id, "10");
    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      status: "in_transit",
      expectedArrivalDate: "2026-09-01",
      actualArrivalDate: "",
      containerNumber: "CG",
      sealNumber: "",
      vesselName: "V",
      billOfLading: "BL",
      documentNotes: "",
      lines: [
        { itemId: item.id, quantity: "10", unitCost: "12", weightKg: "2" },
      ],
    });
    assert.throws(
      () => postImportShipmentReceipt(shipment.id, wh.id),
      (e: unknown) =>
        e instanceof ImportShipmentError && e.code === "use-goods-receipt",
    );
    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        {
          kind: "freight",
          descriptionEn: "F",
          descriptionAr: "ش",
          amount: "20",
        },
      ],
    });
    const preview = previewImportCostAllocation(shipment.id);
    assert.ok(preview.totalAllocated > 0);
    submitImportCostForReview(getImportCostByShipmentId(shipment.id)!.id); // D11: approve follows review
    approveImportCostAllocation(shipment.id);
    assert.equal(getStockQty(wh.id, item.id), 0);
    assert.ok((getItemById(item.id)?.lastLandedCostUsd ?? 0) > 0);

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-09-02",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10" }],
      clientRequestId: "scen-g-gr",
    });
    assert.equal(getStockQty(wh.id, item.id), 10);
    assert.equal(
      listStockMovements().filter((m) => m.referenceType === "goods-receipt")
        .length,
      1,
    );
  });

  it("H: three-way match + posted PI does not change stock", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-H",
      nameEn: "H",
      nameAr: "ح",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-SC-H" }));
    const po = approvePo(item.id, wh.id, "8");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-12",
      notes: "",
      lines: [{ itemId: item.id, quantity: "8" }],
      clientRequestId: "scen-h-gr",
    });
    const stockBefore = getStockQty(wh.id, item.id);
    const grId = listGoodsReceipts().find((g) => g.purchaseOrderId === po.id)!.id;
    const inv = createPurchaseInvoice({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: [grId],
      supplierInvoiceNumber: "SUP-INV-H",
      invoiceDate: "2026-08-13",
      dueDate: "2026-09-13",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "8", unitPrice: "12" }],
    });
    const match = buildPurchaseMatchLines(po.id);
    assert.equal(match[0]?.orderedQty, 8);
    assert.equal(match[0]?.receivedQty, 8);
    postPurchaseInvoice(inv.id);
    assert.equal(getStockQty(wh.id, item.id), stockBefore);
    const hist = listItemPurchaseHistory(item.id);
    assert.ok(hist[0]?.invoices.some((i) => i.status === "posted"));
  });

  it("I: multi-item batch transfer rollback leaves no orphan activity", () => {
    const a = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-I1",
      nameEn: "I1",
      nameAr: "1",
      status: "active",
    });
    const b = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-I2",
      nameEn: "I2",
      nameAr: "2",
      status: "active",
    });
    const whA = createWarehouse(whForm({ code: "WH-SC-I-A" }));
    const whB = createWarehouse(
      whForm({ code: "WH-SC-I-B", nameEn: "B", nameAr: "ب" }),
    );
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-08-01",
      expectedDeliveryDate: "2026-08-20",
      currency: "USD",
      notes: "",
      warehouseId: whA.id,
      referenceNumber: "",
      lines: [
        { itemId: a.id, quantity: "10", unitPrice: "1" },
        { itemId: b.id, quantity: "10", unitPrice: "1" },
      ],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: whA.id,
      receiptDate: "2026-08-14",
      notes: "",
      lines: [
        { itemId: a.id, quantity: "10" },
        { itemId: b.id, quantity: "10" },
      ],
      clientRequestId: "scen-i-gr",
    });
    const beforeAct = listClientActivity().length;
    assert.throws(
      () =>
        transferStockBatch({
          fromWarehouseId: whA.id,
          toWarehouseId: whB.id,
          operationId: "scen-i-batch",
          lines: [
            { itemId: a.id, qty: 5 },
            { itemId: b.id, qty: 99 },
          ],
        }),
      (e: unknown) => e instanceof StockError && e.code === "insufficient-stock",
    );
    assert.equal(getStockQty(whA.id, a.id), 10);
    assert.equal(getStockQty(whB.id, a.id), 0);
    assert.equal(listClientActivity().length, beforeAct);
  });

  it("J: GR referenceLineId points at PO line", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-SC-J",
      nameEn: "J",
      nameAr: "ي",
      status: "active",
    });
    const wh = createWarehouse(whForm({ code: "WH-SC-J" }));
    const po = approvePo(item.id, wh.id, "3");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-08-15",
      notes: "",
      lines: [{ itemId: item.id, quantity: "3" }],
      clientRequestId: "scen-j-gr",
    });
    const mov = listStockMovements().find(
      (m) => m.referenceType === "goods-receipt",
    )!;
    assert.equal(mov.referenceLineId, po.lines[0]!.id);
  });
});
