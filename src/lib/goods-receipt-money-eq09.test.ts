import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { money } from "@/components/goods-receipts/goods-receipts-shared";

/** EQ-09: goods-receipt unit costs keep cents, so unit × qty matches the line value. */
describe("goods receipt money keeps cents (EQ-09)", () => {
  it("12.50 shows as USD 12.50, not USD 13", () => {
    assert.equal(money(12.5, "USD", "en"), "USD 12.50");
    assert.equal(money(8.25, "USD", "en"), "USD 8.25");
  });
  it("whole amounts stay whole", () => {
    assert.equal(money(75, "USD", "en"), "USD 75");
  });
});
