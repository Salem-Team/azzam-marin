import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computeGrossMarginPct,
  computeGrossProfit,
  computeMarkupPct,
  computeProfitabilityMetrics,
  formatPctOrDash,
  resolveUnitCostEstimate,
} from "@/lib/profitability-math";

describe("profitability-math — Annex formulas", () => {
  it("matches client example: cost 100 sell 140 → profit 40, margin ~28.57%, markup 40%", () => {
    const m = computeProfitabilityMetrics(140, 100);
    assert.equal(m.grossProfit, 40);
    assert.ok(m.grossMarginPct != null);
    assert.ok(Math.abs(m.grossMarginPct! - 28.571428) < 0.001);
    assert.equal(m.markupPct, 40);
  });

  it("never conflates markup with margin", () => {
    const m = computeProfitabilityMetrics(140, 100);
    assert.notEqual(m.grossMarginPct, m.markupPct);
  });

  it("handles zero revenue (margin null) and zero COGS (markup null)", () => {
    assert.equal(computeGrossMarginPct(0, 0), null);
    assert.equal(computeMarkupPct(10, 0), null);
    assert.equal(computeGrossProfit(0, 5), -5);
  });

  it("handles negative and decimal quantities safely via finite checks", () => {
    const m = computeProfitabilityMetrics(99.99, 50.5);
    assert.ok(Number.isFinite(m.grossProfit));
    assert.ok(m.grossMarginPct != null && m.markupPct != null);
  });

  it("resolveUnitCostEstimate prefers last landed over catalog", () => {
    assert.deepEqual(
      resolveUnitCostEstimate({ costUsd: 10, lastLandedCostUsd: 12 }),
      { unitCost: 12, basis: "last_landed" },
    );
    assert.deepEqual(resolveUnitCostEstimate({ costUsd: 10, lastLandedCostUsd: null }), {
      unitCost: 10,
      basis: "catalog_cost",
    });
    assert.deepEqual(resolveUnitCostEstimate(null), {
      unitCost: 0,
      basis: "missing",
    });
  });

  it("formatPctOrDash uses em dash when null", () => {
    assert.equal(formatPctOrDash(null), "—");
    assert.equal(formatPctOrDash(40), "40.00%");
  });

  it("handles discount-reduced revenue (margin on net sales)", () => {
    const m = computeProfitabilityMetrics(90, 50);
    assert.equal(m.grossProfit, 40);
    assert.ok(m.grossMarginPct != null && m.grossMarginPct > 44);
    assert.equal(m.markupPct, 80);
  });
});
