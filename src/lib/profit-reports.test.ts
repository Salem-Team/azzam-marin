import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeProfitabilityMetrics } from "@/lib/profitability-math";
import {
  buildProfitBySupplier,
  profitReportTotals,
  type ProfitReportRow,
} from "@/lib/profit-reports";

describe("profit-reports totals", () => {
  it("aggregates margin and markup from rows using authoritative math", () => {
    const rows: ProfitReportRow[] = [
      {
        invoiceNumber: "SI-1",
        invoiceDate: "2026-01-01",
        kind: "invoice",
        revenue: 140,
        estimatedCost: 100,
        estimatedProfit: 40,
        grossMarginPct: null,
        markupPct: null,
        costBasis: "catalog_cost",
        costIncomplete: false,
      },
      {
        invoiceNumber: "SI-2",
        invoiceDate: "2026-01-02",
        kind: "invoice",
        revenue: 280,
        estimatedCost: 200,
        estimatedProfit: 80,
        grossMarginPct: null,
        markupPct: null,
        costBasis: "last_landed",
        costIncomplete: false,
      },
    ];
    const t = profitReportTotals(rows);
    const expected = computeProfitabilityMetrics(420, 300);
    assert.equal(t.revenue, 420);
    assert.equal(t.estimatedCost, 300);
    assert.equal(t.estimatedProfit, expected.grossProfit);
    assert.equal(t.grossMarginPct, expected.grossMarginPct);
    assert.equal(t.markupPct, expected.markupPct);
    assert.equal(t.costBasis, "mixed");
    assert.equal(t.netProfitAvailable, false);
  });

  it("marks net profit unavailable even when gross is complete", () => {
    const t = profitReportTotals([]);
    assert.equal(t.netProfitAvailable, false);
    assert.equal(t.grossMarginPct, null);
    assert.equal(t.markupPct, null);
  });

  it("supplier profitability rows are estimates (isExact false)", () => {
    const rows = buildProfitBySupplier();
    for (const r of rows) {
      assert.equal(r.isExact, false);
      assert.ok(
        r.attributionMethod === "purchase_shipment_link" ||
          r.attributionMethod === "primary_item_supplier",
      );
    }
  });
});
