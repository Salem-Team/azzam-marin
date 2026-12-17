import "@/lib/test-support/install-local-storage";
import "@/lib/test-support/fixture-legacy-demo-in-real";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DemoDataError, cleanLegacyDemoRecords, hasLegacyDemoRecords } from "@/lib/demo-data";
import { getStockQty, issueStock } from "@/lib/inventory-stock-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import { listSalesReturns } from "@/lib/sales-returns-store";

const FLAG = "azzam-marine:dashboard-reference-seed:v7";

function rawSnapshot(): string {
  const raw = globalThis.localStorage;
  const entries: Array<[string, string]> = [];
  for (let i = 0; i < raw.length; i += 1) {
    const k = raw.key(i)!;
    entries.push([k, raw.getItem(k)!]);
  }
  return JSON.stringify(entries.sort());
}

/**
 * Codex P1 on PR #1: a legacy seeded balance (item-002, seeded 35) that
 * later got a real movement must not survive cleanup as real stock, and
 * cleanup must refuse when real issues consumed the seeded quantity.
 */
describe("legacy seeded stock with real movement history", () => {
  it("refuses cleanup, changes nothing and keeps the marker when real issues used seeded stock", () => {
    // item-002 was seeded at 35 with no movement; a real issue of 10 used seeded stock.
    issueStock({ warehouseId: "wh-main", itemId: "item-002", qty: 10, reason: "real sale" });
    assert.equal(getStockQty("wh-main", "item-002"), 25);
    // Hydrate every store first (first reads write an empty envelope).
    assert.equal(hasLegacyDemoRecords(), true);
    listReceiptsPayments();
    listSalesReturns();
    const before = rawSnapshot();
    assert.throws(
      () => cleanLegacyDemoRecords(),
      (e: unknown) =>
        e instanceof DemoDataError &&
        e.code === "stock-consumed" &&
        e.detail.includes("wh-main/item-002"),
    );
    assert.equal(rawSnapshot(), before, "a refused cleanup must change nothing");
    assert.equal(globalThis.localStorage.getItem(FLAG), "1", "marker kept so the warning stays");
    assert.equal(hasLegacyDemoRecords(), true);
    assert.equal(getStockQty("wh-main", "item-002"), 25);
  });
});
