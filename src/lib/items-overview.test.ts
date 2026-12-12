import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildItemsOverview, classifyItemStock, itemListPricing } from "@/lib/items-overview";
import type { CatalogItem } from "@/types/catalog";

function item(partial: Partial<CatalogItem>): CatalogItem {
  return {
    id: "i1",
    itemCode: "ITM-1",
    nameEn: "A",
    nameAr: "أ",
    descriptionEn: "",
    descriptionAr: "",
    itemType: "operating_supplies",
    mainCategory: "other",
    subCategoryEn: "",
    subCategoryAr: "",
    manufacturer: "M",
    countryOfOrigin: "EG",
    countryCode: "EG",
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
  };
}

describe("items-overview", () => {
  it("classifies stock from the ledger only", () => {
    assert.equal(classifyItemStock({ minStock: 5 }, { qty: 99, source: "catalog-demo" }), "no_ledger");
    assert.equal(classifyItemStock({ minStock: 5 }, { qty: 0, source: "ledger" }), "out");
    assert.equal(classifyItemStock({ minStock: 5 }, { qty: 3, source: "ledger" }), "below_min");
    assert.equal(classifyItemStock({ minStock: 5 }, { qty: 5, source: "ledger" }), "ok");
  });

  it("labels list margin and markup distinctly (cost 100, sell 140)", () => {
    const p = itemListPricing(item({}), 50);
    assert.ok(Math.abs(p.listMarginPct! - 28.5714) < 0.001);
    assert.equal(p.listMarkupPct, 40);
    assert.equal(p.expectedSellEgp, 7000);
    assert.equal(p.egpDrift, false);
  });

  it("does not invent profit when cost is missing", () => {
    const p = itemListPricing(item({ costUsd: 0, lastLandedCostUsd: null }), 50);
    assert.equal(p.costBasis, "missing");
    assert.equal(p.listMarginPct, null);
    assert.equal(p.listMarkupPct, null);
  });

  it("flags EGP drift vs approved rate unless FX-protected", () => {
    assert.equal(itemListPricing(item({ sellEgp: 6000 }), 50).egpDrift, true);
    assert.equal(itemListPricing(item({ sellEgp: 6000, excludeFromFxReprice: true }), 50).egpDrift, false);
    assert.equal(itemListPricing(item({ sellEgp: 6000 }), null).egpDrift, false);
  });

  it("aggregates counts, averages and ledger stock value", () => {
    const rows = [
      item({ id: "a" }),
      item({ id: "b", costUsd: 0, status: "inactive", itemType: "raw_materials" }),
      item({ id: "c", status: "discontinued", excludeFromFxReprice: true }),
    ];
    const qty: Record<string, { qty: number; source: "ledger" | "catalog-demo" }> = {
      a: { qty: 10, source: "ledger" },
      b: { qty: 2, source: "ledger" },
      c: { qty: 0, source: "catalog-demo" },
    };
    const o = buildItemsOverview(rows, (i) => qty[i.id]!, 50);
    assert.equal(o.total, 3);
    assert.equal(o.active, 1);
    assert.equal(o.inactive, 1);
    assert.equal(o.discontinued, 1);
    assert.deepEqual(o.stock, { ok: 1, below_min: 1, out: 0, no_ledger: 1 });
    assert.equal(o.costMissing, 1);
    assert.equal(o.fxProtected, 1);
    assert.equal(o.avgListMarkupPct, 40);
    assert.equal(o.stockValueUsd, 1000);
    assert.equal(o.byType[0]!.type, "operating_supplies");
  });
});
