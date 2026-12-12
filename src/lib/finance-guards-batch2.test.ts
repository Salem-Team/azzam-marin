/** Correctness batch 2: PI void side effects, voucher parties, discounts, document numbers. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getCashboxById } from "@/lib/cashboxes-store";
import { nextYearSequenceNumber } from "@/lib/document-sequence";
import {
  createDirectPurchaseInvoice,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  voidPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import { createQuotation, deleteQuotation } from "@/lib/quotations-store";
import {
  createReceiptPayment,
  listReceiptsPayments,
  postReceiptPayment,
} from "@/lib/receipts-payments-store";
import { createSalesInvoice } from "@/lib/sales-invoices-store";
import { directPi, inv, line, pay, rcpt, setup, tryCode } from "@/lib/test-support/finance-fixture";

const cashUsd = () => getCashboxById("cb-main")!.balance;

describe("purchase invoice void (BL-A NEW-01)", () => {
  it("a refused void changes nothing: settlement stays posted and cash stays put", () => {
    const c = setup({ cashUsd: 1000 });
    const pi = createDirectPurchaseInvoice(
      directPi(c, { paymentMethod: "cash", cashboxId: "cb-main", settlementAmount: "40", lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "10" }] }),
    );
    postPurchaseInvoice(pi.id);
    const p = createReceiptPayment(pay(c, 30, { purchaseInvoiceId: pi.id }));
    postReceiptPayment(p.id);
    const cashBefore = cashUsd();
    const settleId = getPurchaseInvoiceById(pi.id)!.settlementPaymentId!;

    assert.equal(tryCode(() => voidPurchaseInvoice(pi.id)), "throw:has-payments");
    assert.equal(listReceiptsPayments().find((v) => v.id === settleId)!.status, "posted");
    assert.equal(cashUsd(), cashBefore);
    assert.equal(getPurchaseInvoiceById(pi.id)!.outstandingAmount, 30);
    assert.equal(getPurchaseInvoiceById(pi.id)!.status, "posted");
  });

  it("an invoice paid only by its own settlement can still be voided", () => {
    const c = setup({ cashUsd: 1000 });
    const pi = createDirectPurchaseInvoice(
      directPi(c, { paymentMethod: "cash", cashboxId: "cb-main", settlementAmount: "40", lines: [{ itemId: c.itemB, quantity: "10", unitPrice: "10" }] }),
    );
    postPurchaseInvoice(pi.id);
    assert.equal(cashUsd(), 960);
    assert.equal(voidPurchaseInvoice(pi.id).status, "void");
    assert.equal(cashUsd(), 1000);
  });
});

describe("voucher parties (AM-61)", () => {
  it("refuses a payment to a customer and a receipt from a supplier", () => {
    const c = setup({ cashUsd: 1000 });
    assert.equal(tryCode(() => createReceiptPayment(rcpt(c, 200, { type: "payment" }))), "throw:unsupported-party");
    assert.equal(tryCode(() => createReceiptPayment(pay(c, 200, { type: "receipt" }))), "throw:unsupported-party");
    assert.equal(cashUsd(), 1000);
    assert.equal(tryCode(() => createReceiptPayment(rcpt(c, 200))), "ok");
  });
});

describe("line discounts (BL-A NEW-04)", () => {
  it("refuses a discount above the line amount on invoices and quotations", () => {
    const c = setup();
    assert.equal(tryCode(() => createSalesInvoice(inv(c, { lines: [line(c.itemA, 1, 10, 15)] }))), "throw:invalid-discount");
    assert.equal(tryCode(() => createSalesInvoice(inv(c, { lines: [line(c.itemA, 1, 10, 10)] }))), "ok");
    const q = (discount: string) => ({
      customerId: c.cust,
      quoteDate: "2026-02-10",
      validUntil: "2099-12-31",
      currency: "USD" as const,
      notes: "",
      lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "10", discount }],
    });
    assert.equal(tryCode(() => createQuotation(q("15"))), "throw:invalid-discount");
    assert.equal(tryCode(() => createQuotation(q("5"))), "ok");
  });
});

describe("document numbers (AM-38)", () => {
  it("never repeats a live number after a delete", () => {
    const c = setup();
    const q = () =>
      createQuotation({
        customerId: c.cust,
        quoteDate: "2026-02-10",
        validUntil: "2099-12-31",
        currency: "USD",
        notes: "",
        lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "10", discount: "0" }],
      });
    const q1 = q();
    const q2 = q();
    deleteQuotation(q1.id);
    const q3 = q();
    assert.notEqual(q3.number, q2.number);
  });

  it("uses the highest sequence for the prefix and year", () => {
    assert.equal(nextYearSequenceNumber("SI", ["SI-2026-0002", "SI-2026-0009", "SI-2025-0050", "PI-2026-0100"], 2026), "SI-2026-0010");
    assert.equal(nextYearSequenceNumber("SI", [], 2026), "SI-2026-0001");
  });
});
