import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildRepricingHub,
  buildRunTrend,
  computeFxDrift,
  filterRuleRows,
  groupRepriceRuns,
  type RulePreviewState,
} from "@/lib/automatic-repricing-overview";
import type { AutoRepriceRuleExt } from "@/lib/automatic-repricing-store";
import type { PriceHistoryEntry, PriceList } from "@/types/pricing";

function entry(p: Partial<PriceHistoryEntry> & Pick<PriceHistoryEntry, "id" | "at" | "newPrice">): PriceHistoryEntry {
  return {
    priceListId: "pl-2",
    priceListCode: "PL-EGP",
    itemId: "i1",
    itemCode: "I-1",
    previousPrice: 100,
    currency: "EGP",
    previousFxEgpPerUsd: 48,
    newFxEgpPerUsd: 50,
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    source: "auto_reprice",
    sourceRef: "ar-1",
    summaryEn: "",
    summaryAr: "",
    userId: "u",
    userNameEn: "Ahmed",
    userNameAr: "أحمد",
    ...p,
  };
}

function rule(p: Partial<AutoRepriceRuleExt> & Pick<AutoRepriceRuleExt, "id">): AutoRepriceRuleExt {
  return {
    nameEn: p.id,
    nameAr: p.id,
    priceListId: "pl-2",
    ruleType: "fx_linked",
    marginPct: 0,
    currency: "EGP",
    active: true,
    marginSource: "rule",
    rounding: "cents",
    minChangePct: 0,
    syncCatalogEgp: true,
    notes: "",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...p,
  };
}

const LIST: PriceList = {
  id: "pl-2",
  code: "PL-EGP",
  nameEn: "EGP",
  nameAr: "جنيه",
  currency: "EGP",
  status: "active",
  items: [
    { itemId: "i1", price: 500, currency: "EGP", effectiveFrom: "2026-01-01", effectiveTo: null },
    { itemId: "i2", price: 1000, currency: "EGP", effectiveFrom: "2026-01-01", effectiveTo: null },
    { itemId: "i3", price: 70, currency: "EGP", effectiveFrom: "2026-01-01", effectiveTo: null },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const ITEMS = new Map([
  ["i1", { itemCode: "I-1", sellUsd: 10 }],
  ["i2", { itemCode: "I-2", sellUsd: 20 }],
  ["i3", { itemCode: "I-3", sellUsd: 1, excludeFromFxReprice: true }],
]);

describe("automatic repricing overview", () => {
  it("groups auto_reprice history into runs per rule and time gap", () => {
    const runs = groupRepriceRuns([
      entry({ id: "a", at: "2026-03-01T10:00:00.000Z", newPrice: 110 }),
      entry({ id: "b", at: "2026-03-01T10:00:00.050Z", newPrice: 90, itemId: "i2" }),
      entry({ id: "c", at: "2026-03-05T09:00:00.000Z", newPrice: 120 }),
      entry({ id: "d", at: "2026-03-01T10:00:00.010Z", newPrice: 5, sourceRef: "ar-2" }),
      entry({ id: "e", at: "2026-03-02T10:00:00.000Z", newPrice: 5, source: "bulk_update" }),
    ]);
    assert.equal(runs.length, 3);
    assert.equal(runs[0]!.at, "2026-03-05T09:00:00.000Z");
    const first = runs.find((r) => r.ruleId === "ar-1" && r.lines === 2);
    assert.ok(first);
    assert.equal(first.increases, 1);
    assert.equal(first.decreases, 1);
    assert.equal(first.avgChangePct, 0);
    assert.equal(first.fxEgpPerUsd, 50);
  });

  it("measures EGP drift against USD × approved FX and honours exclusions", () => {
    const drift = computeFxDrift([LIST], ITEMS, 50, [rule({ id: "ar-1" })]);
    assert.equal(drift.checked, 2);
    assert.equal(drift.excluded, 1);
    assert.equal(drift.drifted, 0);
    const moved = computeFxDrift([LIST], ITEMS, 52, []);
    assert.equal(moved.drifted, 2);
    assert.equal(moved.lines[0]!.covered, false);
    assert.equal(moved.lines[0]!.expected, 520);
    assert.equal(computeFxDrift([LIST], ITEMS, null, []).checked, 0);
  });

  it("does not report an EGP-only item as drifted to an expected price of 0", () => {
    const egpOnly: PriceList = {
      ...LIST,
      items: [...LIST.items, { itemId: "i4", price: 300, currency: "EGP", effectiveFrom: "2026-01-01", effectiveTo: null }],
    };
    const items = new Map([...ITEMS, ["i4", { itemCode: "I-4", sellUsd: 0 }]]);
    const drift = computeFxDrift([egpOnly], items, 50, []);
    assert.equal(drift.lines.some((l) => l.itemId === "i4"), false, "no drift line with expected 0");
    assert.equal(drift.drifted, 0);
    assert.equal(drift.excluded, 2);
  });

  it("buckets runs by day for short windows and month for long ones", () => {
    const runs = groupRepriceRuns([entry({ id: "a", at: "2026-03-01T10:00:00.000Z", newPrice: 110 })]);
    const daily = buildRunTrend(runs, { from: "2026-03-01", to: "2026-03-07" });
    assert.equal(daily.bucket, "day");
    assert.equal(daily.points.length, 7);
    assert.equal(daily.points[0]!.runs, 1);
    const monthly = buildRunTrend(runs, { from: "2026-01-01", to: "2026-12-31" });
    assert.equal(monthly.bucket, "month");
    assert.equal(monthly.points.length, 12);
    assert.equal(monthly.points[2]!.lines, 1);
  });

  it("builds KPIs, pending counts and filters rows", () => {
    const rules = [rule({ id: "ar-1" }), rule({ id: "ar-2", ruleType: "margin_on_cost", currency: "USD", active: false })];
    const previews = new Map<string, RulePreviewState>([
      [
        "ar-1",
        {
          ok: true,
          result: {
            ruleId: "ar-1",
            priceListId: "pl-2",
            fx: { egpPerUsd: 50, effectiveDate: "2026-03-01" },
            lines: [
              { itemId: "i1", status: "change" },
              { itemId: "i2", status: "unchanged" },
            ] as never,
            skipped: [{ itemId: "i3", itemCode: "I-3", reason: "excluded", price: 70, currency: "EGP" }],
          },
        },
      ],
      ["ar-2", { ok: false, error: "missing-cost-fx" }],
    ]);
    const hub = buildRepricingHub({
      rules,
      lists: [LIST],
      history: [entry({ id: "a", at: "2026-03-01T10:00:00.000Z", newPrice: 110 })],
      items: ITEMS,
      fx: 50,
      previews,
      window: { from: "2026-03-01", to: "2026-03-31" },
    });
    assert.equal(hub.counts.active, 1);
    assert.equal(hub.counts.inactive, 1);
    assert.equal(hub.linesCovered, 2);
    assert.equal(hub.pendingLines, 1);
    assert.equal(hub.rulesNeedingRun, 1);
    assert.equal(hub.linesChangedInPeriod, 1);
    assert.equal(hub.rows[1]!.error, "missing-cost-fx");
    assert.equal(hub.rows[0]!.skippedCount, 1);
    assert.equal(filterRuleRows(hub.rows, { tab: "pending", type: "all", query: "" }).length, 1);
    assert.equal(filterRuleRows(hub.rows, { tab: "all", type: "margin_on_cost", query: "" }).length, 1);
    assert.equal(filterRuleRows(hub.rows, { tab: "all", type: "all", query: "pl-egp" }).length, 2);
  });
});
