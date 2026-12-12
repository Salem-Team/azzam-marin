/**
 * REM-B / AM-42 (currency part) — a matched purchase invoice must be in its PO's
 * currency. Probe shape: USD PO at 20, EGP PI at 999 was accepted.
 * Price variance and supplier-invoice-number uniqueness are NOT enforced here:
 * the annex states neither rule (logged as client decisions in the register).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createGoodsReceipt } from "@/lib/goods-receipts-store";
import { createPurchaseInvoice, updatePurchaseInvoiceDraft } from "@/lib/purchase-invoices-store";
import { createPurchaseOrder, setPurchaseOrderStatus } from "@/lib/purchase-orders-store";
import { setup, tryCode } from "@/lib/test-support/finance-fixture";

function receivedUsdPo() {
  const c = setup();
  const po = createPurchaseOrder({
    supplierId: c.sup, warehouseId: c.wh, orderDate: "2026-02-01", expectedDeliveryDate: "", currency: "USD", notes: "",
    lines: [{ itemId: c.itemA, quantity: "10", unitPrice: "20" }],
  } as never);
  setPurchaseOrderStatus(po.id, "submitted");
  setPurchaseOrderStatus(po.id, "approved");
  createGoodsReceipt({ purchaseOrderId: po.id, warehouseId: c.wh, receiptDate: "2026-02-03", notes: "", lines: [{ itemId: c.itemA, quantity: "5" }], clientRequestId: "am42-gr" } as never);
  return { c, po };
}

const piValues = (c: { sup: string; itemA: string }, poId: string, currency: "USD" | "EGP", price: string) => ({
  supplierId: c.sup, purchaseOrderId: poId, goodsReceiptIds: [], supplierInvoiceNumber: "INV-1",
  invoiceDate: "2026-02-04", dueDate: "2026-03-04", currency, notes: "",
  lines: [{ itemId: c.itemA, quantity: "5", unitPrice: price }],
}) as never;

describe("matched PI currency vs PO (AM-42)", () => {
  it("refuses an EGP invoice against a USD PO and accepts the USD one", () => {
    const { c, po } = receivedUsdPo();
    assert.equal(tryCode(() => createPurchaseInvoice(piValues(c, po.id, "EGP", "999"))), "throw:po-currency-mismatch");
    const ok = createPurchaseInvoice(piValues(c, po.id, "USD", "20"));
    assert.equal(ok.currency, "USD");
    assert.equal(tryCode(() => updatePurchaseInvoiceDraft(ok.id, piValues(c, po.id, "EGP", "20"))), "throw:po-currency-mismatch");
  });
});
