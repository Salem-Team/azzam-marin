/**
 * Regression coverage for FE integrity deep-link helpers.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  goodsReceiptsHref,
  receiptsPaymentsHref,
  stockTransfersListHref,
} from "@/lib/record-routes";

describe("record-routes deep-link helpers", () => {
  it("receiptsPaymentsHref uses rp= for highlight", () => {
    assert.equal(
      receiptsPaymentsHref({ highlight: "rp-abc" }),
      "/receipts-payments?rp=rp-abc",
    );
  });

  it("receiptsPaymentsHref supports create + pi deep-link", () => {
    assert.equal(
      receiptsPaymentsHref({
        create: "payment",
        purchaseInvoiceId: "pi-1",
      }),
      "/receipts-payments?create=payment&pi=pi-1",
    );
  });

  it("goodsReceiptsHref uses gr= for highlight", () => {
    assert.equal(
      goodsReceiptsHref({ highlight: "gr-1", po: "po-9" }),
      "/goods-receipts?po=po-9&gr=gr-1",
    );
  });

  it("stockTransfersListHref uses xfer=", () => {
    assert.equal(
      stockTransfersListHref({ highlight: "xfer-9" }),
      "/stock-transfers?xfer=xfer-9",
    );
  });
});
