import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildBulkPriceUpdatesHub,
  bulkJobStats,
  computeBulkPreview,
  computeNewPrice,
  detectBulkDrift,
  EMPTY_SCOPE,
  roundPrice,
  type BulkJobConfig,
  type BulkPriceUpdateJobRecord,
} from "@/lib/bulk-price-updates-overview";
import type { CatalogItem } from "@/types/catalog";
import type { PriceListItem } from "@/types/pricing";

function item(p: Partial<CatalogItem> & Pick<CatalogItem, "id">): CatalogItem {
  return {
    itemCode: p.id.toUpperCase(),
    nameEn: p.id,
    nameAr: p.id,
    itemType: "spare_part",
    mainCategory: "hardware",
    manufacturer: "Volvo",
    status: "active",
    excludeFromFxReprice: false,
    ...p,
  } as CatalogItem;
}

function line(itemId: string, price: number, currency: "USD" | "EGP" = "USD"): PriceListItem {
  return { itemId, price, currency, effectiveFrom: "2026-01-01", effectiveTo: null };
}

const items = new Map(
  [
    item({ id: "a" }),
    item({ id: "b", manufacturer: "Yanmar", mainCategory: "electrical" }),
    item({ id: "c", excludeFromFxReprice: true }),
    item({ id: "d", status: "discontinued", itemType: "operating_supplies" }),
    item({ id: "e", manufacturer: "volvo " }),
  ].map((i) => [i.id, i] as const),
);

const list = { items: [line("a", 100), line("b", 50), line("c", 20), line("d", 10), line("e", 200, "EGP")] };

function config(p: Partial<BulkJobConfig> = {}): BulkJobConfig {
  return {
    priceListId: "pl",
    mode: "percent",
    direction: "raise",
    magnitude: 10,
    currency: "all",
    rounding: "none",
    scope: { ...EMPTY_SCOPE },
    exclusions: { itemIds: [], honorItemFlag: true, skipInactive: false },
    reason: "",
    ...p,
  };
}

describe("bulk price updates — preview engine", () => {
  it("raises and lowers by percent with rounding", () => {
    assert.equal(computeNewPrice(100, { mode: "percent", direction: "raise", magnitude: 7.5, rounding: "none" }), 107.5);
    assert.equal(computeNewPrice(100, { mode: "percent", direction: "lower", magnitude: 12, rounding: "1" }), 88);
    assert.equal(computeNewPrice(3, { mode: "absolute", direction: "lower", magnitude: 5, rounding: "none" }), 0);
    assert.equal(roundPrice(12.34, "0.05"), 12.35);
    assert.equal(roundPrice(12.24, "0.5"), 12);
    assert.equal(roundPrice(12.6, "5"), 15);
  });

  it("excludes flagged, manual, inactive and keeps reasons", () => {
    const r = computeBulkPreview(list, items, config({ exclusions: { itemIds: ["b"], honorItemFlag: true, skipInactive: true } }));
    assert.deepEqual(r.lines.map((l) => l.itemId), ["a", "e"]);
    assert.deepEqual(
      r.excluded.map((e) => [e.itemId, e.reason]),
      [
        ["b", "manual"],
        ["c", "flagged"],
        ["d", "inactive"],
      ],
    );
    assert.equal(r.inScopeCount, 5);
  });

  it("can include flagged items when the toggle is off", () => {
    const r = computeBulkPreview(list, items, config({ exclusions: { itemIds: [], honorItemFlag: false, skipInactive: false } }));
    assert.equal(r.lines.length, 5);
  });

  it("scopes by brand (case-insensitive), category, product type and items", () => {
    const brand = computeBulkPreview(list, items, config({ scope: { ...EMPTY_SCOPE, kind: "brand", brands: ["VOLVO"] } }));
    assert.deepEqual(brand.lines.map((l) => l.itemId), ["a", "d", "e"]);
    const cat = computeBulkPreview(list, items, config({ scope: { ...EMPTY_SCOPE, kind: "category", categories: ["electrical"] } }));
    assert.deepEqual(cat.lines.map((l) => l.itemId), ["b"]);
    const type = computeBulkPreview(list, items, config({ scope: { ...EMPTY_SCOPE, kind: "item_type", itemTypes: ["operating_supplies"] } }));
    assert.deepEqual(type.lines.map((l) => l.itemId), ["d"]);
    const picked = computeBulkPreview(list, items, config({ scope: { ...EMPTY_SCOPE, kind: "items", itemIds: ["a", "b"] } }));
    assert.deepEqual(picked.lines.map((l) => l.itemId), ["a", "b"]);
  });

  it("absolute mode only touches the chosen currency", () => {
    const r = computeBulkPreview(list, items, config({ mode: "absolute", magnitude: 5, currency: "EGP" }));
    assert.deepEqual(r.lines.map((l) => [l.itemId, l.newPrice]), [["e", 205]]);
    assert.ok(r.excluded.some((e) => e.itemId === "a" && e.reason === "currency"));
  });

  it("treats a price that rounds back to itself as unchanged", () => {
    const r = computeBulkPreview({ items: [line("a", 10)] }, items, config({ magnitude: 1, rounding: "5" }));
    assert.equal(r.lines.length, 0);
    assert.equal(r.excluded[0]?.reason, "unchanged");
  });
});

function job(p: Partial<BulkPriceUpdateJobRecord> & Pick<BulkPriceUpdateJobRecord, "id">): BulkPriceUpdateJobRecord {
  return {
    priceListId: "pl-1",
    priceListCode: "PL-1",
    mode: "percent",
    value: 10,
    currency: "USD",
    status: "applied",
    createdAt: "2026-03-02T10:00:00.000Z",
    appliedAt: "2026-03-03T10:00:00.000Z",
    previewLines: [
      { itemId: "a", itemCode: "A", previousPrice: 100, newPrice: 110, currency: "USD" },
      { itemId: "b", itemCode: "B", previousPrice: 50, newPrice: 55, currency: "USD" },
    ],
    direction: "raise",
    magnitude: 10,
    currencyFilter: "all",
    rounding: "none",
    scope: { ...EMPTY_SCOPE, kind: "brand", brands: ["Volvo"] },
    exclusions: { itemIds: ["c"], honorItemFlag: true, skipInactive: false },
    excludedLines: [{ itemId: "c", itemCode: "C", price: 1, currency: "USD", reason: "manual" }],
    reason: "",
    createdBy: null,
    updatedAt: "2026-03-03T10:00:00.000Z",
    updatedBy: null,
    appliedBy: null,
    cancelledAt: null,
    cancelledBy: null,
    ...p,
  };
}

describe("bulk price updates — stats & hub", () => {
  it("summarises a job", () => {
    const s = bulkJobStats(job({ id: "j1" }));
    assert.equal(s.lines, 2);
    assert.equal(s.raised, 2);
    assert.equal(s.avgPct, 10);
    assert.deepEqual(s.totals, [{ currency: "USD", lines: 2, oldTotal: 150, newTotal: 165, delta: 15 }]);
    assert.equal(s.excludedByReason.manual, 1);
  });

  it("detects drift against live prices", () => {
    const j = job({ id: "j1", status: "preview", appliedAt: null });
    assert.deepEqual(detectBulkDrift(j, { items: [line("a", 100), line("b", 50)] }), []);
    assert.deepEqual(detectBulkDrift(j, { items: [line("a", 101), line("b", 50)] }), ["a"]);
    assert.deepEqual(detectBulkDrift(j, { items: [line("a", 100)] }), ["b"]);
  });

  it("aggregates jobs inside the window", () => {
    const hub = buildBulkPriceUpdatesHub(
      [
        job({ id: "j1" }),
        job({
          id: "j2",
          status: "preview",
          appliedAt: null,
          direction: "lower",
          value: -10,
          createdAt: "2026-03-10T08:00:00.000Z",
          previewLines: [{ itemId: "a", itemCode: "A", previousPrice: 100, newPrice: 90, currency: "USD" }],
          scope: { ...EMPTY_SCOPE, kind: "category", categories: ["hardware"] },
        }),
        job({ id: "old", createdAt: "2025-01-01T00:00:00.000Z", appliedAt: "2025-01-01T00:00:00.000Z" }),
      ],
      { from: "2026-03-01", to: "2026-03-31" },
    );
    assert.equal(hub.jobs.length, 2);
    assert.equal(hub.counts.applied, 1);
    assert.equal(hub.counts.preview, 1);
    assert.equal(hub.appliedLines, 2);
    assert.equal(hub.pendingLines, 1);
    assert.equal(hub.raisedJobs, 1);
    assert.equal(hub.loweredJobs, 1);
    assert.equal(hub.avgLowerPct, -10);
    assert.equal(hub.trend.bucket, "day");
    assert.equal(hub.trend.points.find((p) => p.key === "2026-03-03")?.appliedLines, 2);
    assert.equal(hub.pending[0]?.id, "j2");
    assert.equal(hub.biggest.length, 2);
  });
});
