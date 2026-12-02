import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import {
  __resetClientActivityStoreForTests,
  listClientActivity,
} from "@/lib/client-activity-store";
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
  getStockQty,
  listStockMovements,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createPurchaseOrder,
  getPurchaseOrderById,
  PurchaseOrderError,
  purchaseOrderTotal,
  setPurchaseOrderStatus,
  updatePurchaseOrder,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import { __resetDocumentNumberingForTests } from "@/lib/settings/document-numbering-store";
import {
  getSupplierById,
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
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

const supplier: SupplierRecord = {
  id: "sup-po-acc",
  code: "SUP-PO-ACC",
  origin: "seed",
  nameEn: "Acceptance Supplier",
  nameAr: "مورد القبول",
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

function form(
  overrides: Partial<PurchaseOrderFormValues> = {},
): PurchaseOrderFormValues {
  return {
    supplierId: supplier.id,
    orderDate: "2026-04-01",
    expectedDeliveryDate: "2026-04-15",
    currency: "USD",
    notes: "acceptance",
    warehouseId: "wh-main",
    referenceNumber: "REF-ACC-1",
    lines: [
      { itemId: "item-001", quantity: "100", unitPrice: "10" },
      { itemId: "item-002", quantity: "5", unitPrice: "40" },
    ],
    ...overrides,
  };
}

function approve(id: string) {
  setPurchaseOrderStatus(id, "submitted");
  setPurchaseOrderStatus(id, "approved");
}

describe("purchasing management acceptance", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetDocumentNumberingForTests();
    __resetExchangeRatesStoreForTests([]);
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
    __resetClientActivityStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
  });

  it("A — create, confirm, receive into warehouse A", () => {
    addExchangeRate({
      egpPerUsd: "50",
      effectiveDate: "2026-04-01",
      notes: "acc",
    });
    const draft = createPurchaseOrder(form());
    assert.equal(draft.status, "draft");
    assert.equal(purchaseOrderTotal(draft), 1200);
    assert.equal(draft.exchangeRateEgpPerUsd, 50);
    assert.ok(getSupplierById(supplier.id)?.purchaseOrderIds.includes(draft.id));

    approve(draft.id);
    const whA = "wh-main";
    const whB = "wh-new-parts";
    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: whA,
      receiptDate: "2026-04-02",
      notes: "",
      lines: [
        { itemId: "item-001", quantity: "100" },
        { itemId: "item-002", quantity: "5" },
      ],
    });
    const po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.status, "received");
    assert.equal(getStockQty(whA, "item-001"), 100);
    assert.equal(getStockQty(whA, "item-002"), 5);
    assert.equal(getStockQty(whB, "item-001"), 0);
    assert.ok(
      listStockMovements().some(
        (m) =>
          m.referenceType === "goods-receipt" && m.itemId === "item-001",
      ),
    );
  });

  it("B — partial then remaining receipt", () => {
    const draft = createPurchaseOrder(
      form({
        lines: [{ itemId: "item-001", quantity: "100", unitPrice: "10" }],
      }),
    );
    approve(draft.id);
    const wh = "wh-main";
    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: wh,
      receiptDate: "2026-04-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "40" }],
    });
    let po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.status, "partially_received");
    assert.equal(po.lines[0]!.receivedQty, 40);
    assert.equal(getStockQty(wh, "item-001"), 40);

    createGoodsReceipt({
      purchaseOrderId: draft.id,
      warehouseId: wh,
      receiptDate: "2026-04-03",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "60" }],
    });
    po = getPurchaseOrderById(draft.id)!;
    assert.equal(po.status, "received");
    assert.equal(po.lines[0]!.receivedQty, 100);
    assert.equal(getStockQty(wh, "item-001"), 100);
    assert.equal(listGoodsReceipts().length, 2);
  });

  it("C — over-receipt rejected and stock unchanged", () => {
    const draft = createPurchaseOrder(
      form({
        lines: [{ itemId: "item-001", quantity: "10", unitPrice: "5" }],
      }),
    );
    approve(draft.id);
    const wh = "wh-main";
    assert.throws(
      () =>
        createGoodsReceipt({
          purchaseOrderId: draft.id,
          warehouseId: wh,
          receiptDate: "2026-04-02",
          notes: "",
          lines: [{ itemId: "item-001", quantity: "12" }],
        }),
      (err: unknown) =>
        err instanceof GoodsReceiptError && err.code === "over-receipt",
    );
    assert.equal(getStockQty(wh, "item-001"), 0);
    assert.equal(getPurchaseOrderById(draft.id)!.status, "approved");
  });

  it("D — duplicate clientRequestId posts stock once", () => {
    const draft = createPurchaseOrder(
      form({
        lines: [{ itemId: "item-001", quantity: "10", unitPrice: "5" }],
      }),
    );
    approve(draft.id);
    const wh = "wh-main";
    const payload = {
      purchaseOrderId: draft.id,
      warehouseId: wh,
      receiptDate: "2026-04-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "10" }],
      clientRequestId: "idem-gr-1",
    };
    const first = createGoodsReceipt(payload);
    const second = createGoodsReceipt(payload);
    assert.equal(first.id, second.id);
    assert.equal(listGoodsReceipts().length, 1);
    assert.equal(getStockQty(wh, "item-001"), 10);
  });

  it("E — FX snapshot preserved when live rate changes", () => {
    addExchangeRate({
      egpPerUsd: "48",
      effectiveDate: "2026-04-01",
      notes: "snap",
    });
    const draft = createPurchaseOrder(form({ currency: "USD" }));
    assert.equal(draft.exchangeRateEgpPerUsd, 48);
    addExchangeRate({
      egpPerUsd: "55",
      effectiveDate: "2026-04-10",
      notes: "later",
    });
    const again = getPurchaseOrderById(draft.id)!;
    assert.equal(again.exchangeRateEgpPerUsd, 48);
  });

  it("draft edit works; non-draft edit rejected; draft does not receive", () => {
    const draft = createPurchaseOrder(
      form({
        lines: [{ itemId: "item-001", quantity: "3", unitPrice: "20" }],
      }),
    );
    const edited = updatePurchaseOrder(draft.id, {
      ...form({
        notes: "edited",
        lines: [{ itemId: "item-001", quantity: "4", unitPrice: "22" }],
      }),
    });
    assert.equal(edited.notes, "edited");
    assert.equal(edited.lines[0]!.quantity, 4);
    assert.equal(purchaseOrderTotal(edited), 88);

    assert.throws(
      () =>
        createGoodsReceipt({
          purchaseOrderId: draft.id,
          warehouseId: "wh-main",
          receiptDate: "2026-04-02",
          notes: "",
          lines: [{ itemId: "item-001", quantity: "1" }],
        }),
      (err: unknown) =>
        err instanceof GoodsReceiptError && err.code === "po-not-receivable",
    );

    approve(draft.id);
    assert.throws(
      () =>
        updatePurchaseOrder(draft.id, {
          ...form({
            lines: [{ itemId: "item-001", quantity: "1", unitPrice: "1" }],
          }),
        }),
      (err: unknown) =>
        err instanceof PurchaseOrderError && err.code === "not-editable",
    );
  });

  it("status changes write activity", () => {
    const draft = createPurchaseOrder(
      form({
        lines: [{ itemId: "item-001", quantity: "1", unitPrice: "1" }],
      }),
    );
    const before = listClientActivity().length;
    setPurchaseOrderStatus(draft.id, "submitted");
    const rows = listClientActivity();
    assert.ok(rows.length > before);
    assert.ok(
      rows.some(
        (r) => r.entityType === "purchase_order" && r.action === "status",
      ),
    );
  });

  it("cancelled PO cannot receive; receipt lines keep PO unit cost", () => {
    const draft = createPurchaseOrder(
      form({
        lines: [{ itemId: "item-001", quantity: "8", unitPrice: "12.5" }],
      }),
    );
    approve(draft.id);
    setPurchaseOrderStatus(draft.id, "cancelled");
    assert.throws(
      () =>
        createGoodsReceipt({
          purchaseOrderId: draft.id,
          warehouseId: "wh-main",
          receiptDate: "2026-04-02",
          notes: "",
          lines: [{ itemId: "item-001", quantity: "1" }],
        }),
      (err: unknown) =>
        err instanceof GoodsReceiptError && err.code === "po-not-receivable",
    );
    assert.equal(getStockQty("wh-main", "item-001"), 0);

    // Restore receivable path on a fresh order for unit-cost snapshot.
    const open = createPurchaseOrder(
      form({
        lines: [{ itemId: "item-001", quantity: "8", unitPrice: "12.5" }],
      }),
    );
    approve(open.id);
    const gr = createGoodsReceipt({
      purchaseOrderId: open.id,
      warehouseId: "wh-main",
      receiptDate: "2026-04-02",
      notes: "",
      lines: [{ itemId: "item-001", quantity: "3" }],
    });
    assert.equal(gr.lines[0]!.unitCost, 12.5);
    assert.equal(getStockQty("wh-main", "item-001"), 3);
  });
});
