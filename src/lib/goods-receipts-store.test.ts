import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  createGoodsReceipt,
  GoodsReceiptError,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  __resetClientActivityStoreForTests,
  listClientActivity,
} from "@/lib/client-activity-store";
import {
  __resetInventoryStockStoreForTests,
  captureInventoryStockState,
  getStockQty,
  listStockMovements,
  receiveStock,
  restoreInventoryStockState,
} from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import {
  applyReceiptToPurchaseOrder,
  capturePurchaseOrdersState,
  createPurchaseOrder,
  getPurchaseOrderById,
  restorePurchaseOrdersState,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import type { PurchaseOrderFormValues } from "@/types/purchase-order";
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

const activeSupplier: SupplierRecord = {
  id: "sup-test",
  code: "SUP-TEST",
  origin: "seed",
  nameEn: "Test Supplier",
  nameAr: "مورد تجريبي",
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

function approvedPo(): PurchaseOrderFormValues {
  return {
    supplierId: "sup-test",
    orderDate: "2026-03-01",
    expectedDeliveryDate: "",
    currency: "USD",
    notes: "",
    lines: [{ itemId: "item-001", quantity: "10", unitPrice: "25" }],
  };
}

describe("goods-receipts-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([activeSupplier]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
    __resetClientActivityStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
  });

  it("receipt updates stock and PO received qty", () => {
    const draft = createPurchaseOrder(approvedPo());
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");

    const whId = INITIAL_WAREHOUSES[0]!.id;
    const gr = createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whId,
      receiptDate: "2026-03-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "4" }],
    });

    assert.equal(getStockQty(whId, "item-001"), 4);
    const po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.lines[0]!.receivedQty, 4);
    assert.equal(po.status, "partially_received");
    const receiptMoves = listStockMovements().filter(
      (m) => m.referenceType === "goods-receipt",
    );
    assert.ok(receiptMoves.length >= 1);
    for (const m of receiptMoves) {
      assert.equal(m.referenceId, gr.id);
      assert.notEqual(m.referenceId, "pending");
      assert.equal(m.referenceLineId, po.lines[0]!.id);
    }
  });

  it("PO snapshot restore undoes receivedQty after apply (GR failure path)", () => {
    const draft = createPurchaseOrder(approvedPo());
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const beforePo = getPurchaseOrderById(draft.id)!;

    const poSnap = capturePurchaseOrdersState();
    applyReceiptToPurchaseOrder(draft.id, [{ itemId: "item-001", qty: 3 }]);
    assert.equal(getPurchaseOrderById(draft.id)!.lines[0]!.receivedQty, 3);
    restorePurchaseOrdersState(poSnap);
    const restored = getPurchaseOrderById(draft.id)!;
    assert.equal(restored.lines[0]!.receivedQty, beforePo.lines[0]!.receivedQty);
    assert.equal(restored.status, beforePo.status);

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whId,
      receiptDate: "2026-03-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "2" }],
      clientRequestId: "gr-rollback-ok",
    });
    assert.equal(getPurchaseOrderById(draft.id)!.lines[0]!.receivedQty, 2);
  });

  it("partial then remaining receipt reaches full qty without double stock", () => {
    const draft = createPurchaseOrder(approvedPo());
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    const whId = INITIAL_WAREHOUSES[0]!.id;

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whId,
      receiptDate: "2026-03-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "4" }],
      clientRequestId: "gr-partial-1",
    });
    assert.equal(getStockQty(whId, "item-001"), 4);
    assert.equal(getPurchaseOrderById(draft.id)!.status, "partially_received");

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whId,
      receiptDate: "2026-03-03",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "6" }],
      clientRequestId: "gr-partial-2",
    });
    assert.equal(getStockQty(whId, "item-001"), 10);
    const po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.lines[0]!.receivedQty, 10);
    assert.equal(po.status, "received");

    const grMoves = listStockMovements().filter(
      (m) => m.referenceType === "goods-receipt",
    );
    const qtySum = grMoves.reduce((s, m) => s + m.qty, 0);
    assert.equal(qtySum, 10);
  });

  it("clientRequestId makes createGoodsReceipt idempotent", () => {
    const draft = createPurchaseOrder(approvedPo());
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const values = {
      purchaseOrderId: draft.id,
      warehouseId: whId,
      receiptDate: "2026-03-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "3" }],
      clientRequestId: "gr-idem-1",
    };
    const a = createGoodsReceipt(values);
    const b = createGoodsReceipt(values);
    assert.equal(a.id, b.id);
    assert.equal(getStockQty(whId, "item-001"), 3);
  });

  it("rejects over-receipt", () => {
    const draft = createPurchaseOrder(approvedPo());
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    const whId = INITIAL_WAREHOUSES[0]!.id;

    assert.throws(
      () =>
        createGoodsReceipt({
          purchaseOrderId: draft.id,
          warehouseId: whId,
          receiptDate: "2026-03-02",
          notes: "",
          lines: [{ itemId: "item-001", quantity: "11" }],
        }),
      (err: unknown) =>
        err instanceof GoodsReceiptError && err.code === "over-receipt",
    );
  });

  it("logs a single goods-receipt activity on success (not per-line stock noise)", () => {
    const draft = createPurchaseOrder(approvedPo());
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const before = listClientActivity().length;

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whId,
      receiptDate: "2026-03-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "2" }],
    });

    const after = listClientActivity();
    assert.equal(after.length, before + 1);
    assert.equal(after[0]!.entityType, "goods-receipt");
    assert.equal(after[0]!.action, "receive");
  });

  it("stock restore after skipped activity leaves no orphan activity rows", () => {
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const before = listClientActivity().length;
    const snap = captureInventoryStockState();
    receiveStock({
      warehouseId: whId,
      itemId: "item-001",
      qty: 3,
      type: "receipt",
      skipActivity: true,
      operationId: "gr-sim-line-1",
    });
    assert.equal(getStockQty(whId, "item-001"), 3);
    restoreInventoryStockState(snap);
    assert.equal(getStockQty(whId, "item-001"), 0);
    assert.equal(listClientActivity().length, before);
  });

  it("failure injection: mid-receipt restore leaves no partial GR, PO, or activity", () => {
    const draft = createPurchaseOrder(approvedPo());
    setPurchaseOrderStatus(draft.id, "submitted");
    setPurchaseOrderStatus(draft.id, "approved");
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const beforeActivity = listClientActivity().length;
    const beforeMoves = listStockMovements().length;
    const beforePo = getPurchaseOrderById(draft.id)!;

    const snap = captureInventoryStockState();
    // Simulate first line posted with skipActivity then failure before persist
    receiveStock({
      warehouseId: whId,
      itemId: "item-001",
      qty: 2,
      type: "receipt",
      skipActivity: true,
      referenceType: "goods-receipt",
      referenceId: "pending-fail",
      operationId: "gr-fail-sim:item-001",
    });
    assert.equal(getStockQty(whId, "item-001"), 2);
    restoreInventoryStockState(snap);

    assert.equal(getStockQty(whId, "item-001"), 0);
    assert.equal(listStockMovements().length, beforeMoves);
    assert.equal(listClientActivity().length, beforeActivity);
    const po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.lines[0]!.receivedQty, beforePo.lines[0]!.receivedQty);
    assert.equal(po.status, beforePo.status);
  });
});
