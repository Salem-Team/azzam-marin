/**
 * REM-A1 / AM-16 — AR aging total must equal the customer balance.
 * Hand-calculated: credit SI 4 × 25 = 100; cash SI 2 × 25 = 50 whose settlement
 * receipt is voided → balance 150, aging total 150 (was 100).
 * The bucket of a 1-day-old invoice (needs due dates) stays BLOCKED by CD-04.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCustomerHistorySummary, listArAgingRows } from "@/lib/customer-ar";
import {
  listAllocatableSalesInvoices,
  salesInvoiceEffectiveOutstanding,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import { createSalesInvoice, getSalesInvoiceById, postSalesInvoice } from "@/lib/sales-invoices-store";
import { inv, line, setup } from "@/lib/test-support/finance-fixture";

describe("AR aging equals balance (AM-16)", () => {
  it("ages a cash sale whose settlement receipt was voided", () => {
    const c = setup({ cashUsd: 1000 });
    postSalesInvoice(createSalesInvoice(inv(c, { invoiceDate: "2026-02-10", lines: [line(c.itemA, 4, 25)] })).id);
    const cs = createSalesInvoice(inv(c, { paymentMethod: "cash", invoiceDate: "2026-02-10", lines: [line(c.itemB, 2, 25)] }));
    postSalesInvoice(cs.id);
    voidReceiptPayment(getSalesInvoiceById(cs.id)!.settlementReceiptId!);

    const bal = buildCustomerHistorySummary(c.cust).outstandingUsd;
    const rows = listArAgingRows("2026-02-20").filter((r) => r.customerId === c.cust);
    const total = rows.reduce((s, r) => s + r.outstandingAmount, 0);
    assert.equal(bal, 150);
    assert.equal(total, 150);
    assert.equal(salesInvoiceEffectiveOutstanding(cs.id), 50);
    assert.ok(listAllocatableSalesInvoices(c.cust).some((i) => i.id === cs.id));
  });

  it("a settled cash sale does not appear in aging", () => {
    const c = setup({ cashUsd: 1000 });
    const cs = createSalesInvoice(inv(c, { paymentMethod: "cash", invoiceDate: "2026-02-10", lines: [line(c.itemB, 2, 25)] }));
    postSalesInvoice(cs.id);
    assert.equal(listArAgingRows("2026-02-20").filter((r) => r.invoiceId === cs.id).length, 0);
    assert.equal(buildCustomerHistorySummary(c.cust).outstandingUsd, 0);
  });
});
