/**
 * Annex §9.3 sales-return domain validation (FE-only).
 * Covers eligibility, invalid qty, draft/cancel, partials, multi-line, idempotent post.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_CUSTOMER_FORM, createCustomer, __resetCustomersStoreForTests } from "@/lib/customers-store";
import {
  getStockQty,
  receiveStock,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createSalesInvoice,
  postSalesInvoice,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import {
  cancelSalesReturn,
  createSalesReturn,
  eligibleReturnQty,
  postSalesReturn,
  rejectSalesReturn,
  SalesReturnError,
  __resetSalesReturnsStoreForTests,
} from "@/lib/sales-returns-store";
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

describe("sales-return domain (annex §9.3)", () => {
  let warehouseId = "";
  let otherWarehouseId = "";
  let customerId = "";
  let itemA = "";
  let itemB = "";

  beforeEach(() => {
    ensureLocalStorage();
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests();
    __resetItemsStoreForTests();
    __resetCustomersStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();

    const wh = createWarehouse({
      code: "WH-SRD",
      nameEn: "SR Domain WH",
      nameAr: "مخزن مرتجع",
      kind: "main",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    const wh2 = createWarehouse({
      code: "WH-SRD-2",
      nameEn: "Other WH",
      nameAr: "مخزن آخر",
      kind: "other",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    warehouseId = wh.id;
    otherWarehouseId = wh2.id;

    const a = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-SRD-A",
      nameEn: "Return A",
      nameAr: "مرتجع أ",
      itemType: "spare_part",
      unitOfMeasure: "EA",
      minStock: "1",
      costUsd: "10",
      sellUsd: "20",
      status: "active",
    });
    const b = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-SRD-B",
      nameEn: "Return B",
      nameAr: "مرتجع ب",
      itemType: "spare_part",
      unitOfMeasure: "EA",
      minStock: "1",
      costUsd: "5",
      sellUsd: "12",
      status: "active",
    });
    itemA = a.id;
    itemB = b.id;

    const customer = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-SRD",
      nameEn: "Return Customer",
      nameAr: "عميل مرتجع",
    });
    customerId = customer.id;

    receiveStock({
      warehouseId,
      itemId: itemA,
      qty: 100,
      reason: "seed",
    });
    receiveStock({
      warehouseId,
      itemId: itemB,
      qty: 50,
      reason: "seed",
    });
  });

  function postedInvoice(qtyA: number, qtyB = 0) {
    const lines = [
      {
        itemId: itemA,
        quantity: String(qtyA),
        unitPrice: "20",
        discount: "0",
      },
    ];
    if (qtyB > 0) {
      lines.push({
        itemId: itemB,
        quantity: String(qtyB),
        unitPrice: "12",
        discount: "0",
      });
    }
    const inv = createSalesInvoice({
      customerId,
      warehouseId,
      invoiceDate: "2026-02-01",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines,
    });
    postSalesInvoice(inv.id);
    return inv;
  }

  it("rejects qty 0 and negative", () => {
    const inv = postedInvoice(10);
    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: inv.id,
          warehouseId,
          returnDate: "2026-02-02",
          reason: "zero",
          notes: "",
          lines: [{ itemId: itemA, quantity: "0", condition: "sellable" }],
        }),
      (e: unknown) => e instanceof SalesReturnError && e.code === "invalid-qty",
    );
    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: inv.id,
          warehouseId,
          returnDate: "2026-02-02",
          reason: "neg",
          notes: "",
          lines: [{ itemId: itemA, quantity: "-1", condition: "sellable" }],
        }),
      (e: unknown) => e instanceof SalesReturnError && e.code === "invalid-qty",
    );
    assert.equal(getStockQty(warehouseId, itemA), 90);
  });

  it("rejects return greater than eligible sold qty", () => {
    const inv = postedInvoice(5);
    assert.equal(eligibleReturnQty(inv.id, itemA), 5);
    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: inv.id,
          warehouseId,
          returnDate: "2026-02-02",
          reason: "over",
          notes: "",
          lines: [{ itemId: itemA, quantity: "6", condition: "sellable" }],
        }),
      (e: unknown) =>
        e instanceof SalesReturnError && e.code === "exceeds-eligible",
    );
  });

  it("rejects nonexistent invoice and draft invoice", () => {
    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: "si-missing",
          warehouseId,
          returnDate: "2026-02-02",
          reason: "x",
          notes: "",
          lines: [{ itemId: itemA, quantity: "1", condition: "sellable" }],
        }),
      (e: unknown) =>
        e instanceof SalesReturnError && e.code === "invoice-not-found",
    );

    const draft = createSalesInvoice({
      customerId,
      warehouseId,
      invoiceDate: "2026-02-01",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        { itemId: itemA, quantity: "2", unitPrice: "20", discount: "0" },
      ],
    });
    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: draft.id,
          warehouseId,
          returnDate: "2026-02-02",
          reason: "x",
          notes: "",
          lines: [{ itemId: itemA, quantity: "1", condition: "sellable" }],
        }),
      (e: unknown) =>
        e instanceof SalesReturnError && e.code === "invoice-not-posted",
    );
  });

  it("rejects inactive / missing warehouse", () => {
    const inv = postedInvoice(3);
    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: inv.id,
          warehouseId: "wh-missing",
          returnDate: "2026-02-02",
          reason: "x",
          notes: "",
          lines: [{ itemId: itemA, quantity: "1", condition: "sellable" }],
        }),
      (e: unknown) =>
        e instanceof SalesReturnError && e.code === "warehouse-not-found",
    );
  });

  it("draft does not change stock; cancel/reject keep stock unchanged", () => {
    const inv = postedInvoice(8);
    const before = getStockQty(warehouseId, itemA);
    const draft = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-02-02",
      reason: "draft",
      notes: "",
      lines: [{ itemId: itemA, quantity: "2", condition: "sellable" }],
    });
    assert.equal(draft.status, "draft");
    assert.equal(getStockQty(warehouseId, itemA), before);

    cancelSalesReturn(draft.id);
    assert.equal(getStockQty(warehouseId, itemA), before);

    const draft2 = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-02-03",
      reason: "reject",
      notes: "",
      lines: [{ itemId: itemA, quantity: "1", condition: "sellable" }],
    });
    rejectSalesReturn(draft2.id);
    assert.equal(getStockQty(warehouseId, itemA), before);
    assert.equal(eligibleReturnQty(inv.id, itemA), 8);
  });

  it("partial then another partial; duplicate post is idempotent", () => {
    const inv = postedInvoice(10);
    assert.equal(getStockQty(warehouseId, itemA), 90);

    const r1 = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-02-02",
      reason: "p1",
      notes: "",
      lines: [{ itemId: itemA, quantity: "3", condition: "sellable" }],
    });
    postSalesReturn(r1.id);
    assert.equal(getStockQty(warehouseId, itemA), 93);
    assert.equal(eligibleReturnQty(inv.id, itemA), 7);

    const r2 = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-02-03",
      reason: "p2",
      notes: "",
      lines: [{ itemId: itemA, quantity: "4", condition: "sellable" }],
    });
    postSalesReturn(r2.id);
    postSalesReturn(r2.id);
    assert.equal(getStockQty(warehouseId, itemA), 97);
    assert.equal(eligibleReturnQty(inv.id, itemA), 3);
  });

  it("multi-item return restocks both sellable lines once", () => {
    const inv = postedInvoice(6, 4);
    assert.equal(getStockQty(warehouseId, itemA), 94);
    assert.equal(getStockQty(warehouseId, itemB), 46);

    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-02-02",
      reason: "multi",
      notes: "",
      lines: [
        { itemId: itemA, quantity: "2", condition: "sellable" },
        { itemId: itemB, quantity: "1.5", condition: "sellable" },
      ],
    });
    postSalesReturn(ret.id);
    postSalesReturn(ret.id);
    assert.equal(getStockQty(warehouseId, itemA), 96);
    assert.equal(getStockQty(warehouseId, itemB), 47.5);
    assert.equal(eligibleReturnQty(inv.id, itemA), 4);
    assert.equal(eligibleReturnQty(inv.id, itemB), 2.5);
  });

  it("allows restock into a different active warehouse (annex FE rule)", () => {
    const inv = postedInvoice(5);
    assert.equal(getStockQty(otherWarehouseId, itemA), 0);
    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId: otherWarehouseId,
      returnDate: "2026-02-02",
      reason: "other wh",
      notes: "",
      lines: [{ itemId: itemA, quantity: "2", condition: "sellable" }],
    });
    postSalesReturn(ret.id);
    assert.equal(getStockQty(otherWarehouseId, itemA), 2);
    assert.equal(getStockQty(warehouseId, itemA), 95);
  });

  it("posted return cannot be cancelled (no silent reverse)", () => {
    const inv = postedInvoice(4);
    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-02-02",
      reason: "lock",
      notes: "",
      lines: [{ itemId: itemA, quantity: "1", condition: "sellable" }],
    });
    postSalesReturn(ret.id);
    assert.throws(
      () => cancelSalesReturn(ret.id),
      (e: unknown) =>
        e instanceof SalesReturnError && e.code === "posted-locked",
    );
  });
});
