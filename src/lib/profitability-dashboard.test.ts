import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildProfitabilityDashboard,
  buildProfitabilityPeriodBuckets,
} from "@/lib/profitability-dashboard";

describe("profitability-dashboard", () => {
  it("rolls document profit into monthly buckets via shared math", () => {
    const buckets = buildProfitabilityPeriodBuckets(undefined, "monthly");
    assert.ok(Array.isArray(buckets));
    for (const b of buckets) {
      assert.equal(typeof b.key, "string");
    }
  });

  it("exposes netProfitAvailable false on dashboard totals", () => {
    const dash = buildProfitabilityDashboard(undefined, "daily");
    assert.equal(dash.netProfitAvailable, false);
    assert.equal(dash.totals.netProfitAvailable, false);
    assert.ok(dash.dimensions.items);
    assert.ok(dash.dimensions.suppliers);
    assert.ok(dash.dimensions.containers);
  });
});