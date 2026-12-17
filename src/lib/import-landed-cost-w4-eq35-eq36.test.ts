/**
 * W4 (landed cost → item cost) — ERP_QUALITY_2026 EQ-35 / EQ-36.
 *  EQ-35: per-unit USD costs on item pages were shown whole-dollar
 *         (landed 7.6667 → "USD 8", catalog 3.20 → "USD 3"), and the item
 *         activity line printed the raw float "7.666666666666666".
 *  EQ-36: the item price history / activity named the shipment by its internal
 *         store id ("ish-0001") instead of its number (SHP-0001), and the
 *         pricing tab showed that id with no link.
 * Mixed per-charge methods mirror the browser run: freight 30 USD by quantity,
 * customs 970 EGP @ 48.5 (= 20 USD) by value, on 10 × 5 USD + 5 × 20 USD.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import {
  approveImportCostAllocation,
  submitImportCostForReview,
  upsertImportCost,
} from "@/lib/import-costs-store";
import { createImportShipment, getImportShipmentById } from "@/lib/import-shipments-store";
import { getItemById } from "@/lib/items-store";
import { setup } from "@/lib/test-support/finance-fixture";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

function approvedRun() {
  const c = setup();
  const shipment = createImportShipment({
    supplierId: c.sup, purchaseOrderId: "", status: "in_transit", shipDate: "2026-02-01", expectedArrivalDate: "2026-02-20",
    actualArrivalDate: "", containerNumber: "C1", sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "",
    lines: [
      { itemId: c.itemA, quantity: "10", unitCost: "5", weightKg: "1" },
      { itemId: c.itemB, quantity: "5", unitCost: "20", weightKg: "4" },
    ],
  } as never);
  const draft = upsertImportCost({
    shipmentId: shipment.id,
    allocationMethod: "value",
    charges: [
      { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "30", allocationMethod: "quantity" },
      { kind: "customs", descriptionEn: "C", descriptionAr: "ج", amount: "970", currency: "EGP", fxRate: "48.5", allocationMethod: "value" },
    ],
  } as never);
  submitImportCostForReview(draft.id);
  approveImportCostAllocation(shipment.id);
  return { c, shipment: getImportShipmentById(shipment.id)! };
}

describe("W4 landed cost reaches the item (annex §33)", () => {
  it("mixed methods: freight by quantity + EGP customs by value", () => {
    const { c, shipment } = approvedRun();
    const unit = (id: string) => Math.round(shipment.lines.find((l) => l.itemId === id)!.allocatedUnitCost! * 10000) / 10000;
    // A: 5 + (30×10/15 + 20×50/150)/10 = 7.6667 · B: 20 + (30×5/15 + 20×100/150)/5 = 24.6667
    assert.equal(unit(c.itemA), 7.6667);
    assert.equal(unit(c.itemB), 24.6667);
    const a = getItemById(c.itemA)!;
    assert.equal(Math.round(a.lastLandedCostUsd! * 10000) / 10000, 7.6667);
    assert.equal(a.costUsd, 10, "catalog cost is not overwritten (COST-01 open)");
  });

  it("EQ-35/36: history + activity read 7.6667 and the shipment number", () => {
    const { c, shipment } = approvedRun();
    const a = getItemById(c.itemA)!;
    const ph = a.priceHistory![0]!;
    const act = a.activity![0]!;
    for (const text of [ph.reasonEn, ph.reasonAr, act.summaryEn, act.summaryAr]) {
      assert.match(text, /7\.6667/, text);
      assert.doesNotMatch(text, /7\.66666/, text);
      assert.ok(text.includes(shipment.number), `${text} should name ${shipment.number}`);
      assert.ok(!text.includes(shipment.id), `${text} should not show the store id ${shipment.id}`);
    }
  });
});

describe("EQ-35: item pages keep cents on per-unit USD amounts", () => {
  const unitCostSites: Array<[string, RegExp]> = [
    ["src/components/items/item-record-hub.tsx", /formatMoney\(pricing\.unitCostUsd/],
    ["src/components/items/items-table.tsx", /formatMoney\(pricing\.unitCostUsd/],
    ["src/components/items/item-details-view.tsx", /formatMoney\(item\.(costUsd|lastLandedCostUsd|sellUsd)/],
    ["src/components/items/item-purchase-history-panel.tsx", /formatMoney\(row\.(lastLandedCostUsd|unitPrice)/],
    ["src/components/items/items-table.tsx", /formatMoney\(item\.sellUsd/],
    ["src/components/items/item-record-hub.tsx", /formatMoney\(item\.sellUsd/],
  ];
  for (const [file, rounded] of unitCostSites) {
    it(`${file} does not round ${rounded.source} to whole dollars`, () => {
      assert.doesNotMatch(read(file), rounded);
    });
  }

  it("the landed shipment on the pricing tab is a link to the shipment record", () => {
    const src = read("src/components/items/item-details-view.tsx");
    assert.match(src, /importShipmentDetailsHref\(landedShipment\.id\)/);
    assert.match(src, /\{landedShipment\.number\}/);
  });
});

/**
 * EQ-37 (W4): the items / spare-parts directories value stock at landed → catalog
 * cost (USD 185 in the run) while the inventory report and dashboard use catalog
 * cost (USD 108). Which basis is right is DEC-TA2-COST-01 (open) — not decided
 * here. Annex 02 only requires each figure to state its cost field and be marked
 * an estimate, which the directory KPI did not ("Ledger qty × unit cost").
 */
describe("EQ-37: directory stock value states its cost basis", () => {
  const cases: Array<[string, string]> = [
    ["src/i18n/items-hub.ts", "ih.kpi.stockValueFoot"],
    ["src/i18n/spare-hub.ts", "sp.kpi.valueFoot"],
  ];
  for (const [file, key] of cases) {
    it(`${key} names landed → catalog and says estimate (EN + AR)`, () => {
      const lines = read(file).split("\n").filter((l) => l.includes(`"${key}"`));
      assert.equal(lines.length, 2, `${key} should exist in EN and AR`);
      const [en, ar] = lines as [string, string];
      assert.match(en, /Estimate/);
      assert.match(en, /landed/);
      assert.match(en, /catalog/);
      assert.match(ar, /تقديري/);
      assert.match(ar, /واصلة/);
      assert.match(ar, /الكتالوج/);
    });
  }

  it("the directories really use the landed → catalog unit cost they now name", () => {
    for (const f of ["src/lib/items-overview.ts", "src/lib/spare-parts-overview.ts"]) {
      assert.match(read(f), /stockValueUsd \+= onHand\.qty \* pricing\.unitCostUsd/, f);
    }
    assert.match(read("src/lib/items-overview.ts"), /resolveItemUnitCost|resolveUnitCostEstimate/);
  });
});

describe("EQ-37: dashboard inventory hint names catalog cost in both languages", () => {
  it("hintEn and hintAr both say catalog", () => {
    const src = read("src/lib/dashboard-metrics.ts");
    assert.match(src, /hintEn: "ledger × catalog cost"/);
    assert.match(src, /hintAr: "كمية الدفتر × تكلفة الكتالوج"/);
  });
});
