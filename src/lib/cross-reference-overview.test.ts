import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildCrossRefOverview,
  buildPartProfile,
  compareParts,
  isOneWay,
  rankAvailableAlternatives,
  type OnHandOf,
} from "@/lib/cross-reference-overview";
import { buildCrossRefRows } from "@/lib/cross-reference-query";
import type { CatalogItem, SparePartAlternativeLink, SparePartRecord } from "@/types/catalog";

function part(id: string, links: SparePartAlternativeLink[] = [], extra: Partial<SparePartRecord> = {}): SparePartRecord {
  return {
    id,
    itemId: `item-${id}`,
    partNumber: `PN-${id}`,
    oemNumber: "",
    manufacturerPartNumber: "",
    manufacturer: "Yanmar",
    countryOfOrigin: "Japan",
    countryCode: "JP",
    partCategory: "filters",
    compatibleEngineIds: [],
    alternativeLinks: links,
    typedReferences: [],
    crossReferenceCodes: [],
    ...extra,
  };
}

function item(id: string, minStock: number, sellEgp = 100): CatalogItem {
  return { id: `item-${id}`, minStock, sellEgp } as CatalogItem;
}

const link = (partId: string, degree: SparePartAlternativeLink["degree"] = "exact"): SparePartAlternativeLink => ({
  partId,
  degree,
  notes: "",
});

describe("cross-reference overview", () => {
  // a → b (exact, two-way), a → c (partial, one-way), d isolated
  const parts = [part("a", [link("b"), link("c", "partial")]), part("b", [link("a")]), part("c"), part("d")];
  const items = new Map(
    [item("a", 5), item("b", 2, 120), item("c", 2, 80), item("d", 1)].map((i) => [i.id, i] as const),
  );
  const stock: Record<string, number> = { "item-a": 0, "item-b": 3, "item-c": 9, "item-d": 4 };
  const onHandOf: OnHandOf = (i) => ({ qty: i ? (stock[i.id] ?? 0) : 0, source: "ledger" });
  const rows = buildCrossRefRows(parts, items);

  it("flags one-way relationships and isolated parts", () => {
    const ac = rows.find((r) => r.id === "a→c")!;
    const ab = rows.find((r) => r.id === "a→b")!;
    assert.equal(isOneWay(ac, rows), true);
    assert.equal(isOneWay(ab, rows), false);
    const o = buildCrossRefOverview({ parts, rows, itemsById: items, onHandOf });
    assert.equal(o.relationships, 3);
    assert.equal(o.needsReview, 1);
    assert.equal(o.oneWay, 1);
    assert.deepEqual(o.isolated.map((p) => p.id), ["d"]);
    assert.equal(o.coveredParts, 3);
  });

  it("offers the strongest in-stock alternative when the original is out", () => {
    const o = buildCrossRefOverview({ parts, rows, itemsById: items, onHandOf });
    assert.equal(o.substitutions.length, 1);
    const s = o.substitutions[0]!;
    assert.equal(s.original.id, "a");
    // b is exact (stronger) even though c has more stock.
    assert.equal(s.best.alternativeId, "b");
    assert.equal(s.availableCount, 2);
    const ranked = rankAvailableAlternatives(rows.filter((r) => r.originalId === "a"), items, onHandOf);
    assert.deepEqual(ranked.map((r) => r.row.alternativeId), ["b", "c"]);
  });

  it("builds a two-directional part profile", () => {
    const p = buildPartProfile(parts[0]!, rows, items);
    assert.equal(p.outgoing.length, 2);
    assert.equal(p.incoming.length, 1);
    assert.equal(p.bestDegree, "exact");
    assert.deepEqual([...p.linkedPartIds].sort(), ["b", "c"]);
  });

  it("compares engines, numbers and price", () => {
    const x = part("x", [], { compatibleEngineIds: ["e1", "e2"], oemNumber: "OEM 1" });
    const y = part("y", [], { compatibleEngineIds: ["e2", "e3"], typedReferences: [{ id: "r", type: "oem", value: "oem  1", manufacturer: "", notes: "" }] });
    const c = compareParts(x, y, item("x", 1, 100), item("y", 1, 90));
    assert.deepEqual(c.sharedEngineIds, ["e2"]);
    assert.deepEqual(c.originalOnlyEngineIds, ["e1"]);
    assert.deepEqual(c.alternativeOnlyEngineIds, ["e3"]);
    assert.deepEqual(c.sharedNumbers, ["OEM 1"]);
    assert.equal(c.priceDeltaPct, -10);
  });
});
