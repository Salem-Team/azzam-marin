import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildSalesDistributionByCategory } from "@/lib/dashboard-sales-distribution";

describe("buildSalesDistributionByCategory", () => {
  it("returns an array (live store; may be empty without posted sales)", () => {
    const rows = buildSalesDistributionByCategory();
    assert.ok(Array.isArray(rows));
    for (const row of rows) {
      assert.ok(typeof row.id === "string");
      assert.ok(row.valueEgp >= 0);
      assert.ok(row.quantity >= 0);
    }
  });
});
