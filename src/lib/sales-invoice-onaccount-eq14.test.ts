/**
 * EQ-14 (W2 browser run) — the invoice page must apply unlinked customer
 * receipts FIFO, as AR aging, the statement and the receipt cap already do.
 * Hand-calculated: an advance of 50 is received on 2026-02-01; a credit invoice
 * 8 × 17.50 = 140 is posted on 2026-02-10; 40.25 is received against it.
 *   customer balance = 140 − 50 − 40.25 = 49.75
 *   invoice outstanding (old code) = 140 − 40.25 = 99.75  ← disagreed with aging
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCustomerHistorySummary, listArAgingRows } from "@/lib/customer-ar";
import {
  createReceiptPayment,
  postReceiptPayment,
  salesInvoiceEffectiveOutstanding,
} from "@/lib/receipts-payments-store";
import { customerOpenInvoiceBalance, salesInvoiceFinancials } from "@/lib/sales-invoices-hub";
import { createSalesInvoice, getSalesInvoiceById, postSalesInvoice } from "@/lib/sales-invoices-store";
import { inv, line, rcpt, setup } from "@/lib/test-support/finance-fixture";

describe("EQ-14: invoice outstanding applies on-account receipts FIFO", () => {
  it("invoice page, aging, receipt cap and customer balance agree", () => {
    const c = setup({ cashUsd: 1000 });
    postReceiptPayment(createReceiptPayment(rcpt(c, 50, { documentDate: "2026-02-01" })).id);

    const draft = createSalesInvoice(inv(c, { lines: [line(c.itemA, 8, 17.5)] }));
    // Form preview before posting: the 50 advance already reduces the new debt.
    const before = customerOpenInvoiceBalance(c.cust, "USD", draft.id);
    assert.equal(before.amount, 0);
    assert.equal(before.unappliedCredit, 50);
    assert.equal(Math.max(0, before.amount + 140 - before.unappliedCredit), 90);

    postSalesInvoice(draft.id);
    postReceiptPayment(
      createReceiptPayment(rcpt(c, 40.25, { documentDate: "2026-02-12", salesInvoiceId: draft.id })).id,
    );

    const fin = salesInvoiceFinancials(getSalesInvoiceById(draft.id)!, "2026-02-20");
    assert.equal(fin.collected, 40.25);
    assert.equal(fin.onAccountApplied, 50);
    assert.equal(fin.outstanding, 49.75);
    assert.equal(fin.settlement, "partial");

    assert.equal(salesInvoiceEffectiveOutstanding(draft.id), 49.75);
    const aging = listArAgingRows("2026-02-20").find((r) => r.invoiceId === draft.id);
    assert.equal(aging?.outstandingAmount, 49.75);
    assert.equal(buildCustomerHistorySummary(c.cust).outstandingUsd, 49.75);

    const after = customerOpenInvoiceBalance(c.cust, "USD");
    assert.equal(after.amount, 49.75);
    assert.equal(after.unappliedCredit, 0);
  });

  it("an advance with no invoice to absorb it leaves invoices untouched", () => {
    const c = setup({ cashUsd: 1000 });
    const si = createSalesInvoice(inv(c, { lines: [line(c.itemA, 2, 25)] }));
    postSalesInvoice(si.id);
    const fin = salesInvoiceFinancials(getSalesInvoiceById(si.id)!, "2026-02-20");
    assert.equal(fin.onAccountApplied, 0);
    assert.equal(fin.outstanding, 50);
    assert.equal(fin.settlement, "unpaid");
  });
});
