/**
 * EQ-17 — the purchase-invoice page, list badge and AP dashboard must apply
 * unlinked supplier payments FIFO (TA-10-04-02), as AP aging, supplier balances
 * and the payment cap already do. Twin of EQ-14 on the sales side.
 * Hand-calculated: PI 10 × 60 = 600 (due 2026-03-05); unlinked payment 100;
 * linked payment 150.
 *   remaining = 600 − 150 − 100 = 350   (old code: 600 − 150 = 450)
 *   after an unlinked 350 → 0, state "paid" (old code: 350, "partial")
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { listApAgingRows } from "@/lib/accounts-payable";
import {
  buildPurchaseInvoicesDashboard,
  purchaseInvoiceOverdueDays,
  purchaseInvoicePaymentState,
  purchaseInvoiceRemaining,
} from "@/lib/purchase-invoices-hub";
import {
  createDirectPurchaseInvoice,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import {
  createReceiptPayment,
  postReceiptPayment,
  purchaseInvoiceEffectiveOutstanding,
} from "@/lib/receipts-payments-store";
import { directPi, pay, setup } from "@/lib/test-support/finance-fixture";

const FAR = "9999-12-31";

function posted(values: never) {
  return postReceiptPayment(createReceiptPayment(values).id);
}

describe("EQ-17: purchase invoice remaining applies unlinked payments FIFO", () => {
  it("remaining, state, overdue and the AP dashboard agree with AP aging", () => {
    const c = setup({ cashUsd: 5000 });
    const pi = postPurchaseInvoice(
      createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "60" }] })).id,
    );
    posted(pay(c, 100));
    posted(pay(c, 150, { purchaseInvoiceId: pi.id }));

    const live = () => getPurchaseInvoiceById(pi.id)!;
    assert.equal(live().outstandingAmount, 450); // linked-only stored figure
    assert.equal(purchaseInvoiceEffectiveOutstanding(pi.id), 350);
    assert.equal(listApAgingRows(FAR).find((r) => r.invoiceId === pi.id)?.outstandingAmount, 350);
    assert.equal(purchaseInvoiceRemaining(live()), 350);
    assert.equal(purchaseInvoicePaymentState(live()), "partial");
    assert.equal(purchaseInvoiceOverdueDays(live(), "2026-03-10"), 5);

    const dash = buildPurchaseInvoicesDashboard([live()], null, "2026-03-10");
    assert.equal(dash.dueRows.length, 1);
    assert.equal(dash.dueRows[0]!.remaining, 350);

    posted(pay(c, 350));
    assert.equal(purchaseInvoiceRemaining(live()), 0);
    assert.equal(purchaseInvoicePaymentState(live()), "paid");
    assert.equal(purchaseInvoiceOverdueDays(live(), "2026-03-10"), null);
    assert.equal(buildPurchaseInvoicesDashboard([live()], null, "2026-03-10").dueRows.length, 0);
  });

  it("without unlinked payments the linked figure is unchanged", () => {
    const c = setup({ cashUsd: 5000 });
    const pi = postPurchaseInvoice(
      createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "60" }] })).id,
    );
    posted(pay(c, 150, { purchaseInvoiceId: pi.id }));
    const inv = getPurchaseInvoiceById(pi.id)!;
    assert.equal(purchaseInvoiceRemaining(inv), 450);
    assert.equal(purchaseInvoicePaymentState(inv), "partial");
  });
});
