/**
 * DEC-TA3-D11 — legacy F8 "sub sales invoice": same numbering and posting as a
 * normal invoice; the flag survives edit, post and "edit posted"; the receipt
 * drops the company header.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildReceiptHtml, type ReceiptModel } from "@/lib/pos-print";
import { receiptOps } from "@/lib/hardware/receipt-raster";
import {
  createSalesInvoice,
  postSalesInvoice,
  reviseSalesInvoice,
  salesInvoiceToForm,
  updateSalesInvoice,
} from "@/lib/sales-invoices-store";
import { inv, line, setup } from "@/lib/test-support/finance-fixture";

describe("sub sales invoice (DEC-TA3-D11)", () => {
  it("keeps the flag through save, edit, post and edit-posted, sharing the number sequence", () => {
    const c = setup({ cashUsd: 1000 });
    const main = createSalesInvoice(inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 1, 10)] }));
    const sub = createSalesInvoice({ ...inv(c, { paymentMethod: "cash", lines: [line(c.itemA, 2, 10)] }), subInvoice: true });
    assert.equal(main.subInvoice, false);
    assert.equal(sub.subInvoice, true);
    const n = (s: string) => Number(s.replace(/\D/g, "").slice(-4));
    assert.equal(n(sub.number), n(main.number) + 1);

    assert.equal(salesInvoiceToForm(sub).subInvoice, true);
    const edited = updateSalesInvoice(sub.id, { ...salesInvoiceToForm(sub), notes: "x" });
    assert.equal(edited.subInvoice, true);

    const posted = postSalesInvoice(sub.id);
    assert.equal(posted.status, "posted");
    assert.equal(posted.subInvoice, true);
    const draft = reviseSalesInvoice(posted.id);
    assert.equal(draft.subInvoice, true);
  });

  it("prints the receipt without an empty company header", () => {
    const model = {
      locale: "en", companyName: "", companyAddress: "", companyPhone: "", taxId: "", title: "Sub sales invoice", number: "SI-1",
      date: "2026-12-13", customer: "C", salesperson: null, payment: "Cash", currency: "EGP", lines: [], gross: "0", discount: null, total: "0",
      printedBy: "u", printedAt: "t", footer: "",
      labels: { number: "No", date: "D", customer: "C", salesperson: "S", payment: "P", item: "I", qty: "Q", total: "T", gross: "G", discount: "Di", net: "N", printedBy: "B" },
    } as ReceiptModel;
    assert.ok(!buildReceiptHtml(model).includes("<h1>"));
    const ops = receiptOps(model);
    assert.equal(ops[0]!.t, "gap");
    assert.ok(buildReceiptHtml({ ...model, companyName: "Azzam" }).includes("<h1>Azzam</h1>"));
  });
});
