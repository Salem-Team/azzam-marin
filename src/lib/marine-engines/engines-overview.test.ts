import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  alternativesOf,
  buildEngineSummaries,
  buildEnginesOverview,
  engineAgeYears,
  engineModelKey,
  engineSalesTrend,
  hpToKw,
  modelPartsForEngine,
  salesDocumentsOf,
} from "@/lib/marine-engines/engines-overview";
import type { SpareSalesRow } from "@/lib/spare-parts-overview";
import type { CatalogItem, MarineEngineRecord, SparePartRecord } from "@/types/catalog";

function engine(id: string, patch: Partial<MarineEngineRecord> = {}): MarineEngineRecord {
  return {
    id,
    itemId: null,
    manufacturer: "Yanmar",
    model: "6LY3",
    year: 2020,
    horsepower: 400,
    serialNumber: `SN-${id}`,
    countryOfOrigin: "Japan",
    countryCode: "JP",
    status: "active",
    notes: "",
    specs: [],
    compatibleSparePartIds: [],
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...patch,
  };
}

function part(id: string, engines: string[], alts: SparePartRecord["alternativeLinks"] = []): SparePartRecord {
  return {
    id,
    itemId: `item-${id}`,
    partNumber: id.toUpperCase(),
    oemNumber: "",
    manufacturerPartNumber: "",
    manufacturer: "OEM",
    countryOfOrigin: "",
    countryCode: "",
    partCategory: "filters",
    compatibleEngineIds: engines,
    alternativeLinks: alts,
    crossReferenceCodes: [],
  };
}

function item(id: string, minStock: number): CatalogItem {
  return { id, minStock } as CatalogItem;
}

function sales(partId: string, revenueEgp: number, netQty: number, date: string): SpareSalesRow {
  return {
    partId,
    itemId: `item-${partId}`,
    qtySold: netQty,
    qtyReturned: 0,
    netQty,
    revenueEgp,
    cogsEgp: 0,
    grossProfitEgp: revenueEgp,
    grossMarginPct: null,
    markupPct: null,
    costIncomplete: false,
    fxIncomplete: false,
    documents: [{ kind: "invoice", id: `inv-${partId}`, number: `SI-${partId}`, date, qty: netQty, revenueEgp }],
  };
}

describe("engines overview", () => {
  const engines = [
    engine("e1"),
    engine("e2", { serialNumber: "SN-2" }),
    engine("e3", { manufacturer: "Volvo Penta", model: "D4", countryCode: "SE", horsepower: 300 }),
    engine("e4", { manufacturer: "Volvo Penta", model: "D6", status: "inactive", horsepower: 0 }),
  ];
  const parts = [
    part("p1", ["e1", "e2"], [{ partId: "p3", degree: "exact", notes: "", relationshipType: "alternative" }]),
    part("p2", ["e2"], [{ partId: "p1", degree: "exact", notes: "" }]),
    part("p3", []),
    part("p4", ["e3"], [{ partId: "p3", degree: "partial", notes: "", relationshipType: "compatible" }]),
  ];
  const itemsById = new Map([
    ["item-p1", item("item-p1", 2)],
    ["item-p2", item("item-p2", 5)],
    ["item-p4", item("item-p4", 1)],
  ]);
  const qty: Record<string, number> = { "item-p1": 10, "item-p2": 3, "item-p4": 0 };
  const onHandOf = (it: CatalogItem | undefined) => ({ qty: it ? (qty[it.id] ?? 0) : 0, source: "ledger" as const });
  const salesRows = [sales("p1", 1000, 4, "2026-03-10"), sales("p2", 500, 1, "2026-04-02"), sales("p3", 99, 1, "2026-04-03")];

  const summaries = buildEngineSummaries({
    engines,
    spareParts: parts,
    itemsById,
    onHandOf,
    salesRows,
    compatibilityLinks: [
      { id: "c1", engineId: "e1", sparePartId: "p2", status: "pending_review" } as never,
      { id: "c2", engineId: "e1", sparePartId: "p4", status: "verified" } as never,
    ],
  });
  const byId = new Map(summaries.map((s) => [s.engine.id, s]));

  it("derives compatibility, availability and sales per engine", () => {
    const e2 = byId.get("e2")!;
    assert.deepEqual(e2.compatible.map((p) => p.id), ["p1", "p2"]);
    assert.equal(e2.availability.ok, 1);
    assert.equal(e2.availability.below_min, 1);
    assert.equal(e2.inStock, 2);
    assert.equal(e2.availabilityPct, 100);
    assert.equal(e2.sales.revenueEgp, 1500);
    assert.equal(e2.sales.netQty, 5);
    assert.equal(e2.sales.lastSaleDate, "2026-04-02");
    assert.equal(byId.get("e1")!.pendingReviews, 1);
    assert.equal(byId.get("e4")!.availabilityPct, null);
  });

  it("alternatives skip compatible-typed links and parts already compatible", () => {
    // e2: p2 → p1 is already compatible, p1 → p3 is a real alternative.
    assert.deepEqual(byId.get("e2")!.alternatives.map((a) => a.part.id), ["p3"]);
    // e3: p4 → p3 is typed `compatible`, not an alternative.
    assert.equal(byId.get("e3")!.alternatives.length, 0);
    const lookup = new Map(parts.map((p) => [p.id, p]));
    assert.equal(alternativesOf([parts[0]!], lookup)[0]!.viaPartId, "p1");
  });

  it("aggregates the hub without double-counting shared parts", () => {
    const o = buildEnginesOverview(summaries, salesRows);
    assert.equal(o.total, 4);
    assert.equal(o.active, 3);
    assert.equal(o.manufacturers, 2);
    assert.equal(o.countries, 2);
    assert.equal(o.covered, 3);
    assert.equal(o.coveragePct, 75);
    assert.deepEqual(o.uncoveredActive.map((s) => s.engine.id), []);
    // e3's only part is out of stock.
    assert.deepEqual(o.atRisk.map((s) => s.engine.id), ["e3"]);
    assert.equal(o.distinctCompatibleParts, 3);
    assert.equal(o.distinctAlternatives, 1);
    // p1 is shared by e1+e2 but counted once; p3 is not compatible with any engine.
    assert.equal(o.revenueEgp, 1500);
    assert.equal(o.netQty, 5);
    assert.equal(o.pendingReviews, 1);
    assert.deepEqual(o.manufacturerMix, [
      { name: "Volvo Penta", count: 2 },
      { name: "Yanmar", count: 2 },
    ]);
    assert.equal(o.averageHp, 367);
  });

  it("lists model-level parts and flags sibling-only gaps", () => {
    const m = modelPartsForEngine(engines[0]!, engines, parts);
    assert.deepEqual(m.siblings.map((e) => e.id), ["e2"]);
    assert.deepEqual(
      m.rows.map((r) => [r.part.id, r.linkedHere]),
      [
        ["p2", false],
        ["p1", true],
      ],
    );
    assert.equal(m.gapCount, 1);
    assert.equal(engineModelKey({ manufacturer: " YANMAR ", model: "6ly3" }), "yanmar|6ly3");
  });

  it("flattens sales documents and buckets them by month", () => {
    const docs = salesDocumentsOf(byId.get("e2")!.compatible, salesRows);
    assert.deepEqual(docs.map((d) => d.number), ["SI-p2", "SI-p1"]);
    const trend = engineSalesTrend(docs, ["2026-03", "2026-04"]);
    assert.deepEqual(trend, [
      { month: "2026-03", revenueEgp: 1000, qty: 4 },
      { month: "2026-04", revenueEgp: 500, qty: 1 },
    ]);
  });

  it("converts power and age", () => {
    assert.equal(hpToKw(480), 357.9);
    assert.equal(engineAgeYears(2019, new Date(2026, 5, 1)), 7);
    assert.equal(engineAgeYears(0), null);
  });
});
