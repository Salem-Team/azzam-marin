import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveVoucherAllocationDisplay } from "@/lib/voucher-allocation-display";

describe("resolveVoucherAllocationDisplay (DEF-08)", () => {
  it("marks draft vouchers without claiming allocation", () => {
    const d = resolveVoucherAllocationDisplay({
      status: "draft",
      type: "payment",
      purchaseInvoiceId: "pi-1",
    });
    assert.equal(d.kind, "draft");
    assert.equal(d.fifoMayApply, false);
  });

  it("marks explicit PI-linked payments as invoice-linked", () => {
    const d = resolveVoucherAllocationDisplay({
      status: "posted",
      type: "payment",
      purchaseInvoiceId: "pi-1",
    });
    assert.equal(d.kind, "invoice-linked");
    assert.equal(d.linkedDocumentId, "pi-1");
    assert.equal(d.fifoMayApply, false);
  });

  it("marks posted payments without PI as no-invoice-link with FIFO hint", () => {
    const d = resolveVoucherAllocationDisplay({
      status: "posted",
      type: "payment",
      purchaseInvoiceId: null,
    });
    assert.equal(d.kind, "no-invoice-link");
    assert.equal(d.fifoMayApply, true);
  });

  it("marks posted receipts without SI as no-invoice-link", () => {
    const d = resolveVoucherAllocationDisplay({
      status: "posted",
      type: "receipt",
      salesInvoiceId: "",
    });
    assert.equal(d.kind, "no-invoice-link");
    assert.equal(d.fifoMayApply, true);
  });
});
