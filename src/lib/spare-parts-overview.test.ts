import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildSpareMovementTrend,
  buildSparePartsOverview,
  buildSpareSalesPerformance,
  classifySpareStock,
  monthsInRange,
  spareListPricing,
  spareSalesTotals,
} from "@/lib/spare-parts-overview";
import type { DateRangeValue } from "@/lib/date-range";
import type { CatalogItem, SparePartRecord } from "@/types/catalog";
import type { SalesInvoiceRecord, SalesReturnRecord } from "@/types/sales";

function item(partial: Partial<CatalogItem>): CatalogItem {
  return {
    id: "i1",
    itemCode: "ITM-1",
    nameEn: "Filter",
    nameAr: "فلتر",
    descriptionEn: "",
    descriptionAr: "",
    itemType: "spare_parts",
    mainCategory: "other",
    subCategoryEn: "",
    subCategoryAr: "",
    manufacturer: "M",
    countryOfOrigin: "JP",
    countryCode: "JP",
    oemNumber: null,
    partNumber: null,
    unitOfMeasure: "PCS",
    barcode: null,
    serialTracked: false,
    imageSrc: null,
    costUsd: 100,
    costEgp: null,
    sellUsd: 140,
    sellEgp: 140 * 50,
    targetMarginPct: 40,
    exchangeRate: 50,
    exchangeRateSource: "manual",
    priceUpdatedAt: "2026-01-01",
    status: "active",
    minStock: 5,
    qtyOnHand: 0,
    updatedAt: "2026-01-01",
    ...partial,
  } as CatalogItem;
}

function part(partial: Partial<SparePartRecord>): SparePartRecord {
  return {
    id: "sp-1",
    itemId: "i1",
    partNumber: "PN-1",
    oemNumber: "OEM-1",
    manufacturerPartNumber: "",
    manufacturer: "Yanmar",
    countryOfOrigin: "Japan",
    countryCode: "JP",
    partCategory: "filters",
    compatibleEngineIds: [],
    alternativeLinks: [],
    crossReferenceCodes: [],
    ...partial,
  };
}

const rate = () => 50;

describe("spare-parts-overview", () => {
  it("classifies stock from the ledger only", () => {
    assert.equal(classifySpareStock({ minStock: 5 }, { qty: 99, source: "catalog-demo" }), "no_ledger");
    assert.equal(classifySpareStock(undefined, { qty: 3, source: "ledger" }), "no_ledger");
    assert.equal(classifySpareStock({ minStock: 5 }, { qty: 0, source: "ledger" }), "out");
    assert.equal(classifySpareStock({ minStock: 5 }, { qty: 4, source: "ledger" }), "below_min");
    assert.equal(classifySpareStock({ minStock: 5 }, { qty: 5, source: "ledger" }), "ok");
  });

  it("labels list margin and markup apart (cost 100, sell 140)", () => {
    const p = spareListPricing(item({}), 50);
    assert.ok(Math.abs(p.listMarginPct! - 28.5714) < 0.001);
    assert.equal(p.listMarkupPct, 40);
    assert.equal(p.expectedSellEgp, 7000);
    assert.equal(p.egpDrift, false);
    assert.equal(spareListPricing(item({ sellEgp: 6000 }), 50).egpDrift, true);
    assert.equal(spareListPricing(item({ sellEgp: 6000, excludeFromFxReprice: true }), 50).egpDrift, false);
  });

  it("never invents profit when cost is missing", () => {
    const p = spareListPricing(item({ costUsd: 0, lastLandedCostUsd: null }), 50);
    assert.equal(p.costBasis, "missing");
    assert.equal(p.listMarginPct, null);
    assert.equal(p.listMarkupPct, null);
  });

  it("builds stock health, value and a reorder queue", () => {
    const items = new Map([
      ["i1", item({ id: "i1", minStock: 5 })],
      ["i2", item({ id: "i2", minStock: 5, costUsd: 0 })],
      ["i3", item({ id: "i3", minStock: 2 })],
      ["i4", item({ id: "i4", minStock: 2, status: "inactive" })],
    ]);
    const onHand: Record<string, { qty: number; source: "ledger" | "catalog-demo" }> = {
      i1: { qty: 2, source: "ledger" },
      i2: { qty: 0, source: "ledger" },
      i3: { qty: 10, source: "ledger" },
      i4: { qty: 50, source: "catalog-demo" },
    };
    const o = buildSparePartsOverview(
      [
        part({ id: "a", itemId: "i1", compatibleEngineIds: ["e1"] }),
        part({ id: "b", itemId: "i2", partCategory: "fuel" }),
        part({ id: "c", itemId: "i3", alternativeLinks: [{ partId: "a", degree: "exact", notes: "" }] }),
        part({ id: "d", itemId: "i4" }),
      ],
      items,
      (it) => (it ? onHand[it.id]! : { qty: 0, source: "catalog-demo" }),
      50,
      ["filters", "fuel", "cooling"],
    );
    assert.deepEqual(o.stock, { ok: 1, below_min: 1, out: 1, no_ledger: 1 });
    assert.equal(o.active, 3);
    assert.equal(o.inactive, 1);
    assert.equal(o.engineLinked, 1);
    assert.equal(o.withAlternatives, 1);
    assert.equal(o.costMissing, 1);
    // Ledger qty × cost only: 2×100 + 10×100 (i2 has no cost, i4 no ledger)
    assert.equal(o.stockValueUsd, 1200);
    assert.deepEqual(o.reorder.map((r) => r.partId), ["b", "a"]);
    assert.equal(o.reorder[1]!.shortfall, 3);
    assert.deepEqual(
      o.byCategory.find((c) => c.category === "cooling"),
      { category: "cooling", count: 0 },
    );
  });

  it("normalises sales to EGP and reverses sellable returns", () => {
    const items = new Map([["i1", item({ id: "i1" })]]);
    const invoices = [
      {
        id: "si-1",
        number: "SI-1",
        invoiceDate: "2026-03-01",
        status: "posted",
        currency: "USD",
        lines: [{ itemId: "i1", quantity: 2, unitPrice: 140, discount: 0 }],
      },
      {
        id: "si-2",
        number: "SI-2",
        invoiceDate: "2026-03-05",
        status: "draft",
        currency: "EGP",
        lines: [{ itemId: "i1", quantity: 9, unitPrice: 1, discount: 0 }],
      },
    ] as unknown as SalesInvoiceRecord[];
    const returns = [
      {
        id: "sr-1",
        number: "SR-1",
        invoiceId: "si-1",
        returnDate: "2026-03-10",
        status: "posted",
        lines: [{ itemId: "i1", quantity: 1, condition: "sellable" }],
      },
    ] as unknown as SalesReturnRecord[];
    const rows = buildSpareSalesPerformance({
      parts: [part({ id: "a", itemId: "i1" })],
      itemsById: items,
      invoices,
      returns,
      rateAsOf: rate,
    });
    assert.equal(rows.length, 1);
    const r = rows[0]!;
    assert.equal(r.qtySold, 2);
    assert.equal(r.netQty, 1);
    assert.equal(r.revenueEgp, 7000); // (280 − 140) × 50
    assert.equal(r.cogsEgp, 5000); // (2 − 1) × 100 × 50
    assert.equal(r.grossProfitEgp, 2000);
    assert.equal(r.markupPct, 40);
    assert.equal(r.documents.length, 2);
    const totals = spareSalesTotals(rows);
    assert.ok(Math.abs(totals.grossMarginPct! - 28.5714) < 0.001);
  });

  it("flags FX-incomplete instead of mixing currencies", () => {
    const rows = buildSpareSalesPerformance({
      parts: [part({ id: "a", itemId: "i1" })],
      itemsById: new Map([["i1", item({ id: "i1" })]]),
      invoices: [
        {
          id: "si-1",
          number: "SI-1",
          invoiceDate: "2026-03-01",
          status: "posted",
          currency: "USD",
          lines: [{ itemId: "i1", quantity: 1, unitPrice: 140, discount: 0 }],
        },
      ] as unknown as SalesInvoiceRecord[],
      returns: [],
      rateAsOf: () => null,
    });
    assert.equal(rows[0]!.fxIncomplete, true);
    assert.equal(rows[0]!.revenueEgp, 0);
  });

  it("buckets inbound and outbound units by month", () => {
    const months = monthsInRange({ start: new Date(2026, 0, 15), end: new Date(2026, 2, 2), preset: "custom" } as DateRangeValue);
    assert.deepEqual(months, ["2026-01", "2026-02", "2026-03"]);
    const trend = buildSpareMovementTrend(
      [
        { type: "receipt", itemId: "i1", qty: 10, createdAt: "2026-01-04T10:00:00Z" },
        { type: "issue", itemId: "i1", qty: 3, createdAt: "2026-02-04T10:00:00Z" },
        { type: "transfer_out", itemId: "i1", qty: 5, createdAt: "2026-02-04T10:00:00Z" },
        { type: "adjustment", itemId: "i1", qty: -2, createdAt: "2026-03-01T10:00:00Z" },
        { type: "receipt", itemId: "other", qty: 99, createdAt: "2026-03-01T10:00:00Z" },
      ],
      new Set(["i1"]),
      months,
    );
    assert.deepEqual(trend, [
      { month: "2026-01", inQty: 10, outQty: 0 },
      { month: "2026-02", inQty: 0, outQty: 3 },
      { month: "2026-03", inQty: 0, outQty: 2 },
    ]);
  });
});
