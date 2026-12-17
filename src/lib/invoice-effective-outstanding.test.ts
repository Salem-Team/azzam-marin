/**
 * REM-A1/A2 — B5 / BP-02 / D2 / AM-15: an invoice's collectable (payable) amount
 * must account for unlinked receipts (payments) applied FIFO, the rule AR/AP
 * aging and statements already use. The same debt must never be collected or
 * paid twice.
 *
 * Hand-calculated (J7 shape):
 *  AR: credit SI-1 300 (02-10) + SI-2 300 (02-11); unlinked receipt 400
 *      → SI-1 effective 0, SI-2 effective 200, customer AR 200 = aging total.
 *  AP: PI 100; unlinked payment 1,000 (accepted — CD-03 open) → PI effective 0;
 *      a linked 100 is refused. PI 600 + unlinked 100 → effective 500.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { listApAgingRows } from "@/lib/accounts-payable";
import { listArAgingRows } from "@/lib/customer-ar";
import { createDirectPurchaseInvoice, postPurchaseInvoice } from "@/lib/purchase-invoices-store";
import {
  createReceiptPayment,
  postReceiptPayment,
  purchaseInvoiceEffectiveOutstanding,
  salesInvoiceEffectiveOutstanding,
  salesInvoiceReceiptOutstanding,
} from "@/lib/receipts-payments-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { customerReceivable } from "@/lib/sales-reports-hub";
import { directPi, inv, line, pay, rcpt, setup, tryCode } from "@/lib/test-support/finance-fixture";

const FAR = "9999-12-31";

function postedVoucher(values: never) {
  const v = createReceiptPayment(values);
  return postReceiptPayment(v.id);
}

describe("sales invoice effective outstanding (B5 / D2)", () => {
  it("absorbs unlinked receipts FIFO and blocks a second collection", () => {
    const c = setup({ cashUsd: 5000 });
    const si1 = postSalesInvoice(createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 30, 10)] })).id);
    const si2 = postSalesInvoice(createSalesInvoice(inv(c, { invoiceDate: "2026-02-11", lines: [line(c.itemA, 30, 10)] })).id);
    postedVoucher(rcpt(c, 400));

    assert.equal(salesInvoiceReceiptOutstanding(si1.id), 300); // linked-only figure (unchanged)
    assert.equal(salesInvoiceEffectiveOutstanding(si1.id), 0);
    assert.equal(salesInvoiceEffectiveOutstanding(si2.id), 200);

    // Aging (the existing FIFO rule) agrees invoice by invoice.
    const aging = listArAgingRows(FAR).filter((r) => r.customerId === c.cust);
    assert.equal(aging.find((r) => r.invoiceId === si1.id), undefined);
    assert.equal(aging.find((r) => r.invoiceId === si2.id)?.outstandingAmount, 200);

    // Collecting SI-1 again is refused; SI-2 accepts 200 but not 201.
    assert.equal(tryCode(() => createReceiptPayment(rcpt(c, 300, { salesInvoiceId: si1.id }))), "throw:invoice-already-settled");
    assert.equal(tryCode(() => createReceiptPayment(rcpt(c, 201, { salesInvoiceId: si2.id }))), "throw:overpayment");
    // Report figure agrees with AR (200), not the raw invoice sum (600).
    const rep = customerReceivable(c.cust, { from: "2026-01-01", to: "2026-12-31", currency: "USD" });
    assert.equal(rep.outstanding, 200);
    assert.equal(rep.openInvoices, 1);

    postedVoucher(rcpt(c, 200, { salesInvoiceId: si2.id }));
    assert.equal(salesInvoiceEffectiveOutstanding(si2.id), 0);
  });

  it("re-checks at post time when an unlinked receipt lands after the draft", () => {
    const c = setup({ cashUsd: 5000 });
    const si = postSalesInvoice(createSalesInvoice(inv(c, { lines: [line(c.itemA, 10, 10)] })).id);
    const draft = createReceiptPayment(rcpt(c, 100, { salesInvoiceId: si.id }));
    postedVoucher(rcpt(c, 100));
    assert.equal(tryCode(() => postReceiptPayment(draft.id)), "throw:overpayment");
  });

  it("does not let an unlinked advance block a cash sale's own settlement", () => {
    const c = setup({ cashUsd: 5000 });
    postedVoucher(rcpt(c, 500));
    const cash = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 5, 10)] }));
    assert.equal(tryCode(() => postSalesInvoice(cash.id)), "ok");
  });
});

describe("purchase invoice effective outstanding (D2 / AM-15)", () => {
  it("refuses a linked payment after an unlinked overpayment covered the invoice", () => {
    const c = setup({ cashUsd: 5000 });
    const pi = postPurchaseInvoice(createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "10" }] })).id);
    postedVoucher(pay(c, 1000)); // unlinked — forbid vs advance is CD-03, not decided here
    assert.equal(purchaseInvoiceEffectiveOutstanding(pi.id), 0);
    assert.equal(tryCode(() => createReceiptPayment(pay(c, 100, { purchaseInvoiceId: pi.id }))), "throw:overpayment");
  });

  it("caps a linked payment at the FIFO remainder, matching AP aging", () => {
    const c = setup({ cashUsd: 5000 });
    const pi = postPurchaseInvoice(createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "60" }] })).id);
    postedVoucher(pay(c, 100));
    assert.equal(purchaseInvoiceEffectiveOutstanding(pi.id), 500);
    assert.equal(listApAgingRows(FAR).find((r) => r.invoiceId === pi.id)?.outstandingAmount, 500);
    assert.equal(tryCode(() => createReceiptPayment(pay(c, 600, { purchaseInvoiceId: pi.id }))), "throw:overpayment");
    postedVoucher(pay(c, 500, { purchaseInvoiceId: pi.id }));
    assert.equal(purchaseInvoiceEffectiveOutstanding(pi.id), 0);
  });

  it("does not let an unlinked advance block a cash purchase's own settlement", () => {
    const c = setup({ cashUsd: 5000 });
    postedVoucher(pay(c, 300));
    const pi = createDirectPurchaseInvoice(
      directPi(c, { paymentMethod: "cash", cashboxId: "cb-main", settlementAmount: "100", lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "10" }] }),
    );
    assert.equal(tryCode(() => postPurchaseInvoice(pi.id)), "ok");
  });
});
