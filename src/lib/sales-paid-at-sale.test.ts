/**
 * DEC-TA3-D02 — paid / remaining at invoice time (legacy parity).
 * Credit SI 300 with 120 paid now → post creates a 120 cash receipt bound to the
 * invoice; 180 stays receivable; cancel voids the receipt.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getCashboxById, listCashboxes } from "@/lib/cashboxes-store";
import { getReceiptPaymentById, salesInvoiceReceiptOutstanding } from "@/lib/receipts-payments-store";
import {
  cancelSalesInvoice,
  createSalesInvoice,
  postSalesInvoice,
  salesInvoiceRemainingAtSale,
  salesInvoiceSettlementAmount,
} from "@/lib/sales-invoices-store";
import { inv, line, setup, tryCode } from "@/lib/test-support/finance-fixture";

describe("paid at sale (DEC-TA3-D02)", () => {
  it("collects the paid part on post and leaves the rest receivable", () => {
    const c = setup({ cashUsd: 1000 });
    const box = listCashboxes().find((b) => b.currency === "USD" && b.status === "active")!;
    const before = getCashboxById(box.id)!.balance;
    const draft = createSalesInvoice(inv(c, { paymentMethod: "credit", paidAmount: "120", lines: [line(c.itemA, 30, 10)] }));
    assert.equal(draft.paidAmount, 120);
    assert.equal(salesInvoiceSettlementAmount(draft), 120);
    assert.equal(salesInvoiceRemainingAtSale(draft), 180);

    const posted = postSalesInvoice(draft.id);
    assert.ok(posted.settlementReceiptId);
    assert.equal(getReceiptPaymentById(posted.settlementReceiptId!)?.amount, 120);
    assert.equal(getCashboxById(box.id)!.balance, before + 120);
    assert.equal(salesInvoiceReceiptOutstanding(posted.id), 180);

    cancelSalesInvoice(posted.id);
    assert.equal(getReceiptPaymentById(posted.settlementReceiptId!)?.status, "void");
    assert.equal(getCashboxById(box.id)!.balance, before);
  });

  it("refuses a paid amount above the total and ignores it on cash sales", () => {
    const c = setup({ cashUsd: 1000 });
    assert.equal(
      tryCode(() => createSalesInvoice(inv(c, { paymentMethod: "credit", paidAmount: "301", lines: [line(c.itemA, 30, 10)] }))),
      "throw:paid-over-total",
    );
    const cash = createSalesInvoice(inv(c, { paymentMethod: "cash", paidAmount: "50", lines: [line(c.itemA, 30, 10)] }));
    assert.equal(cash.paidAmount, null);
    assert.equal(salesInvoiceSettlementAmount(cash), 300);
  });
});

describe("edit posted invoice (DEC-TA3-D01)", () => {
  it("cancels the posted invoice and opens a linked draft copy", async () => {
    const { reviseSalesInvoice, getSalesInvoiceById } = await import("@/lib/sales-invoices-store");
    const c = setup({ cashUsd: 1000 });
    const posted = postSalesInvoice(createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 5, 10)] })).id);
    const draft = reviseSalesInvoice(posted.id);
    assert.equal(draft.status, "draft");
    assert.equal(draft.revisionOf, posted.id);
    assert.deepEqual(draft.lines.map((l) => [l.itemId, l.quantity, l.unitPrice]), [[c.itemA, 5, 10]]);
    const old = getSalesInvoiceById(posted.id)!;
    assert.equal(old.status, "cancelled");
    assert.equal(old.revisedBy, draft.id);
    assert.equal(getReceiptPaymentById(posted.settlementReceiptId!)?.status, "void");
    assert.equal(tryCode(() => reviseSalesInvoice(draft.id)), "throw:not-posted");
  });
});

describe("edit posted purchase invoice (DEC-TA3-D01)", () => {
  it("voids the posted direct invoice and opens a linked draft copy", async () => {
    const pis = await import("@/lib/purchase-invoices-store");
    const { directPi } = await import("@/lib/test-support/finance-fixture");
    const c = setup({ cashUsd: 1000 });
    const posted = pis.postPurchaseInvoice(
      pis.createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "4", unitPrice: "25" }] })).id,
    );
    const draft = pis.revisePurchaseInvoice(posted.id);
    assert.equal(draft.status, "draft");
    assert.equal(draft.revisionOf, posted.id);
    assert.equal(pis.purchaseInvoiceTotal(draft), 100);
    const old = pis.getPurchaseInvoiceById(posted.id)!;
    assert.equal(old.status, "void");
    assert.equal(old.revisedBy, draft.id);
    pis.postPurchaseInvoice(draft.id);
  });
});

describe("foreign-priced invoice (DEC-TA3-D03)", () => {
  it("books in USD at the entered rate and keeps the foreign figures", async () => {
    const s = await import("@/lib/sales-invoices-store");
    const c = setup({ cashUsd: 1000 });
    const draft = s.createSalesInvoice(
      inv(c, { paymentMethod: "credit", fxCurrency: "EUR", fxRate: "1.1", paidAmount: "20", lines: [line(c.itemA, 3, 10, 5)] }),
    );
    assert.equal(draft.currency, "USD");
    assert.equal(draft.lines[0]!.unitPrice, 11);
    assert.equal(s.salesInvoiceTotal(draft), 27.5); // (30 − 5) EUR × 1.1
    assert.equal(draft.paidAmount, 22);
    const fx = s.salesInvoiceFxTotals(draft)!;
    assert.deepEqual([fx.currency, fx.gross, fx.discount, fx.total, fx.paid], ["EUR", 30, 5, 25, 20]);
    const form = s.salesInvoiceToForm(draft);
    assert.deepEqual([form.fxCurrency, form.fxRate, form.lines[0]!.unitPrice, form.paidAmount], ["EUR", "1.1", "10", "20"]);
    assert.equal(tryCode(() => s.createSalesInvoice(inv(c, { fxCurrency: "GBP", fxRate: "", lines: [line(c.itemA, 1, 10)] }))), "throw:fx-rate-required");
  });
});
