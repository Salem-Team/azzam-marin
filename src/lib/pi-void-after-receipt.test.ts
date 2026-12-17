/**
 * REM-A3 / D1 — a posted direct purchase invoice cannot be voided while goods
 * received against it stand. Hand-calculated: PI 10 × 12 = 120 USD; GR of 3 units.
 *  - Void refused (`goods-received`): AP stays 120, stock stays seed 100 + 3, invoice posted.
 *  - After reversing the GR: stock back to 100, void allowed, supplier balance 0.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createGoodsReceipt, reverseGoodsReceipt } from "@/lib/goods-receipts-store";
import { getStockQty } from "@/lib/inventory-stock-store";
import {
  createDirectPurchaseInvoice,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  purchaseInvoiceActiveGoodsReceiptIds,
  voidPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { directPi, setup, tryCode } from "@/lib/test-support/finance-fixture";

describe("purchase invoice void after goods receipt (D1)", () => {
  it("refuses the void while a receipt stands, with no side effect", () => {
    const c = setup({ cashUsd: 1000 });
    const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "12" }] }));
    const posted = postPurchaseInvoice(pi.id);
    assert.equal(posted.outstandingAmount, 120);
    const gr = createGoodsReceipt({
      purchaseOrderId: posted.purchaseOrderId,
      warehouseId: c.wh,
      receiptDate: "2026-02-06",
      notes: "",
      lines: [{ itemId: c.itemB, quantity: "3" }],
      clientRequestId: "d1-gr-1",
    } as never);
    assert.equal(getStockQty(c.wh, c.itemB), 103);
    assert.deepEqual(purchaseInvoiceActiveGoodsReceiptIds(posted), [gr.id]);

    assert.equal(tryCode(() => voidPurchaseInvoice(pi.id)), "throw:goods-received");
    const after = getPurchaseInvoiceById(pi.id)!;
    assert.equal(after.status, "posted");
    assert.equal(after.outstandingAmount, 120);
    assert.equal(getSupplierById(c.sup)!.balance, 120);
    assert.equal(getStockQty(c.wh, c.itemB), 103);
  });

  it("allows the void once every receipt is reversed", () => {
    const c = setup({ cashUsd: 1000 });
    const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "12" }] }));
    const posted = postPurchaseInvoice(pi.id);
    const gr = createGoodsReceipt({
      purchaseOrderId: posted.purchaseOrderId,
      warehouseId: c.wh,
      receiptDate: "2026-02-06",
      notes: "",
      lines: [{ itemId: c.itemB, quantity: "3" }],
      clientRequestId: "d1-gr-2",
    } as never);
    reverseGoodsReceipt(gr.id, "entered in error");
    assert.equal(getStockQty(c.wh, c.itemB), 100);
    assert.deepEqual(purchaseInvoiceActiveGoodsReceiptIds(getPurchaseInvoiceById(pi.id)!), []);
    assert.equal(voidPurchaseInvoice(pi.id).status, "void");
    assert.equal(getSupplierById(c.sup)!.balance, 0);
  });

  it("still voids a posted invoice with nothing received", () => {
    const c = setup({ cashUsd: 1000 });
    const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "12" }] }));
    postPurchaseInvoice(pi.id);
    assert.equal(voidPurchaseInvoice(pi.id).status, "void");
    assert.equal(getSupplierById(c.sup)!.balance, 0);
  });
});
