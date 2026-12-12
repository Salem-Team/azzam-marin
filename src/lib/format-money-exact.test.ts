/** UI-N01 — document money keeps cents. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatMoneyExact } from "@/lib/format";

describe("formatMoneyExact (UI-N01)", () => {
  it("shows cents when present and whole amounts without decimals", () => {
    assert.equal(formatMoneyExact(17.5, "USD"), "USD 17.50");
    assert.equal(formatMoneyExact(35, "USD"), "USD 35");
    assert.equal(formatMoneyExact(1234.567, "EGP"), "EGP 1,234.57");
    assert.equal(formatMoneyExact(0.30000000000000004, "USD"), "USD 0.30");
    assert.equal(formatMoneyExact(1500.25, "EGP", "ar"), "1,500.25 ج.م");
    assert.equal(formatMoneyExact(-12.1, "USD"), "USD -12.10");
  });
});
