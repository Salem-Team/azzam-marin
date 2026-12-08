import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  goodsReceiptsHref,
  purchaseInvoicesHref,
  receiptsPaymentsHref,
} from "@/lib/record-routes";

describe("record-routes deep links", () => {
  it("builds goods receipts PO deep link", () => {
    assert.equal(goodsReceiptsHref({ po: "po-1" }), "/goods-receipts?po=po-1");
    assert.equal(
      goodsReceiptsHref({ po: "po-1", highlight: "gr-9" }),
      "/goods-receipts?po=po-1&gr=gr-9",
    );
  });

  it("builds purchase invoices PO deep link", () => {
    assert.equal(
      purchaseInvoicesHref({ po: "po-1" }),
      "/purchase-invoices?po=po-1",
    );
    assert.equal(
      purchaseInvoicesHref({ highlight: "pi-2" }),
      "/purchase-invoices?pi=pi-2",
    );
    assert.equal(
      purchaseInvoicesHref({ create: true }),
      "/purchase-invoices?create=1",
    );
  });

  it("builds supplier payment deep link from PI", () => {
    assert.equal(
      receiptsPaymentsHref({
        create: "payment",
        purchaseInvoiceId: "pi-1",
      }),
      "/receipts-payments?create=payment&pi=pi-1",
    );
  });
});
