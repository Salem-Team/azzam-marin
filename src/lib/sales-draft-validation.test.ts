import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isQuotationDraftValid,
  isSalesInvoiceDraftValid,
  isSalesReturnDraftValid,
} from "@/lib/sales-draft-validation";

describe("sales-draft-validation", () => {
  it("rejects quotation with zero/blank unit price", () => {
    assert.equal(
      isQuotationDraftValid({
        customerId: "c1",
        quoteDate: "2026-12-01",
        validUntil: "2026-12-31",
        currency: "USD",
        notes: "",
        lines: [{ itemId: "i1", quantity: "1", unitPrice: "0", discount: "0" }],
      }),
      false,
    );
    assert.equal(
      isQuotationDraftValid({
        customerId: "c1",
        quoteDate: "2026-12-01",
        validUntil: "2026-12-31",
        currency: "USD",
        notes: "",
        lines: [{ itemId: "i1", quantity: "1", unitPrice: "", discount: "0" }],
      }),
      false,
    );
  });

  it("accepts valid quotation draft", () => {
    assert.equal(
      isQuotationDraftValid({
        customerId: "c1",
        quoteDate: "2026-12-01",
        validUntil: "2026-12-31",
        currency: "USD",
        notes: "",
        lines: [{ itemId: "i1", quantity: "2", unitPrice: "10", discount: "1" }],
      }),
      true,
    );
  });

  it("rejects sales invoice without warehouse or price", () => {
    assert.equal(
      isSalesInvoiceDraftValid({
        customerId: "c1",
        warehouseId: "",
        invoiceDate: "2026-12-01",
        paymentMethod: "cash",
        currency: "USD",
        notes: "",
        lines: [{ itemId: "i1", quantity: "1", unitPrice: "5", discount: "0" }],
      }),
      false,
    );
  });

  it("rejects sales return without invoice lines", () => {
    assert.equal(
      isSalesReturnDraftValid({
        invoiceId: "",
        warehouseId: "wh",
        returnDate: "2026-12-01",
        reason: "customer_return",
        notes: "",
        lines: [],
      }),
      false,
    );
  });
});
