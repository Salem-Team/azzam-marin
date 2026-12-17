/**
 * REM-B / AM-52 (F11 + F12) — browser-storage writes of one posting land
 * together or not at all, and a failed write is never reported as success.
 * Probe shapes (DI p06): A) stock write fails → invoice stored "posted",
 * stock unchanged; B) invoice write fails → stock issued anyway; F11) quotation
 * delete under quota reports OK while the record stays stored.
 * Every case also checks memory = storage after the failure.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getStockQty, INVENTORY_STOCK_STORAGE_KEY, reloadInventoryStockFromStorage } from "@/lib/inventory-stock-store";
import { createQuotation, deleteQuotation, getQuotationById, listQuotations } from "@/lib/quotations-store";
import {
  createSalesInvoice,
  getSalesInvoiceById,
  postSalesInvoice,
  reloadSalesInvoicesFromStorage,
  SALES_INVOICES_STORAGE_KEY,
} from "@/lib/sales-invoices-store";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { createDirectPurchaseInvoice, listPurchaseInvoices } from "@/lib/purchase-invoices-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";
import { getDocumentSequence } from "@/lib/settings/document-numbering-store";
import { __registeredReloaderKeys, runStorageTransaction } from "@/lib/storage-transaction";
import { directPi, inv, line, setup } from "@/lib/test-support/finance-fixture";

function failWritesTo(fragment: string, body: () => void): void {
  const storage = globalThis.localStorage;
  const original = storage.setItem.bind(storage);
  storage.setItem = (key: string, value: string) => {
    if (String(key).includes(fragment)) throw new Error("QuotaExceededError");
    return original(key, value);
  };
  try {
    body();
  } finally {
    storage.setItem = original;
  }
}

const storedInvoiceStatus = (id: string) =>
  (JSON.parse(localStorage.getItem(SALES_INVOICES_STORAGE_KEY)!).records as Array<{ id: string; status: string }>).find((r) => r.id === id)?.status;

describe("sales invoice posting is atomic (AM-52 F12)", () => {
  it("A: stock write fails → invoice stays draft in memory and storage, stock unchanged", () => {
    const c = setup();
    const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 4, 25)] }));
    failWritesTo("warehouse-stock", () => {
      assert.throws(() => postSalesInvoice(si.id));
    });
    assert.equal(getSalesInvoiceById(si.id)!.status, "draft");
    assert.equal(storedInvoiceStatus(si.id), "draft");
    assert.equal(getStockQty(c.wh, c.itemA), 100);
    reloadInventoryStockFromStorage();
    assert.equal(getStockQty(c.wh, c.itemA), 100, "storage agrees with memory");
  });

  it("B: invoice write fails → no stock issued", () => {
    const c = setup();
    const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 4, 25)] }));
    failWritesTo("sales-invoices", () => {
      assert.throws(() => postSalesInvoice(si.id));
    });
    reloadSalesInvoicesFromStorage();
    reloadInventoryStockFromStorage();
    assert.equal(getSalesInvoiceById(si.id)!.status, "draft");
    assert.equal(getStockQty(c.wh, c.itemA), 100);
  });

  it("a successful posting still commits every store", () => {
    const c = setup();
    const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 4, 25)] }));
    postSalesInvoice(si.id);
    reloadSalesInvoicesFromStorage();
    reloadInventoryStockFromStorage();
    assert.equal(getSalesInvoiceById(si.id)!.status, "posted");
    assert.equal(getStockQty(c.wh, c.itemA), 96);
  });
});

describe("failed writes are surfaced (AM-52 F11)", () => {
  it("quotation delete under quota throws and keeps the record", () => {
    const c = setup();
    const q = createQuotation({ customerId: c.cust, quoteDate: "2026-12-01", validUntil: "2099-12-31", currency: "USD", notes: "", lines: [line(c.itemA, 1, 10)] } as never);
    failWritesTo("quotations", () => {
      assert.throws(() => deleteQuotation(q.id), /persist-failed/);
    });
    assert.ok(getQuotationById(q.id), "memory keeps it");
    assert.ok(listQuotations().some((x) => x.id === q.id));
    const stored = JSON.parse(localStorage.getItem("azzam-marine:quotations:v1")!).records as Array<{ id: string }>;
    assert.ok(stored.some((x) => x.id === q.id), "storage keeps it");
  });

  it("every key a sales posting writes has a registered reloader", () => {
    const c = setup();
    const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 1, 25)], paymentMethod: "cash" as never }));
    const touched = new Set<string>();
    const storage = globalThis.localStorage;
    const original = storage.setItem.bind(storage);
    storage.setItem = (key: string, value: string) => {
      touched.add(String(key));
      return original(key, value);
    };
    try {
      runStorageTransaction(() => postSalesInvoice(si.id));
    } finally {
      storage.setItem = original;
    }
    const registered = new Set(__registeredReloaderKeys());
    const missing = [...touched].filter((k) => !registered.has(k));
    assert.deepEqual(missing, []);
    assert.ok(touched.has(INVENTORY_STOCK_STORAGE_KEY) && touched.has(SALES_INVOICES_STORAGE_KEY));
  });
});

describe("direct purchase invoice is atomic across PO, GR, stock, numbering (AM-52 F12)", () => {
  it("invoice write fails → no PO, no GR, no stock, no consumed numbers", () => {
    const c = setup();
    const poSeq = getDocumentSequence("purchase_order")!.nextSequence;
    const grSeq = getDocumentSequence("goods_receipt")!.nextSequence;
    const counts = () => [listPurchaseOrders().length, listGoodsReceipts().length, listPurchaseInvoices().length];
    const before = counts();
    failWritesTo("purchase-invoices", () => {
      assert.throws(() => createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "5", unitPrice: "10" }] })));
    });
    assert.deepEqual(counts(), before);
    assert.equal(getStockQty(c.wh, c.itemA), 100);
    assert.equal(getDocumentSequence("purchase_order")!.nextSequence, poSeq);
    assert.equal(getDocumentSequence("goods_receipt")!.nextSequence, grSeq);
    reloadInventoryStockFromStorage();
    assert.equal(getStockQty(c.wh, c.itemA), 100, "storage agrees");
  });
});
