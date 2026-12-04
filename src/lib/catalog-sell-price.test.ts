import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  catalogSellUnitPrice,
  catalogSellUnitPriceString,
} from "@/lib/catalog-sell-price";

describe("catalog-sell-price", () => {
  it("prefers currency-matched list price", () => {
    const item = { sellUsd: 12.5, sellEgp: 625 };
    assert.equal(catalogSellUnitPrice(item, "USD"), 12.5);
    assert.equal(catalogSellUnitPrice(item, "EGP"), 625);
    assert.equal(catalogSellUnitPriceString(item, "USD"), "12.5");
  });

  it("returns null when matched currency price is missing or zero", () => {
    assert.equal(catalogSellUnitPrice({ sellUsd: 0, sellEgp: 100 }, "USD"), null);
    assert.equal(catalogSellUnitPrice({ sellUsd: 10, sellEgp: 0 }, "EGP"), null);
    assert.equal(catalogSellUnitPrice(null, "USD"), null);
  });
});
