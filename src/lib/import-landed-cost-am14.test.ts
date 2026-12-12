/**
 * REM-B / AM-14 — landed-cost allocation.
 *  (b) A manual worksheet honours its shares (70/10/10 of 90) even when a charge
 *      still carries a stale per-charge method (was 30/30/30). A per-charge
 *      "manual" under a value worksheet is refused instead of computed by value.
 *  (c) Shipment lines carry their currency (USD by contract).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { computeImportCostAllocation, previewImportCostAllocation, upsertImportCost } from "@/lib/import-costs-store";
import { createImportShipment, getImportShipmentById } from "@/lib/import-shipments-store";
import { setup, tryCode } from "@/lib/test-support/finance-fixture";

function ship(c: ReturnType<typeof setup>) {
  return createImportShipment({
    supplierId: c.sup, purchaseOrderId: "", status: "in_transit", shipDate: "2026-02-01", expectedArrivalDate: "2026-02-20",
    actualArrivalDate: "", containerNumber: "C1", sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "",
    lines: [c.itemA, c.itemB, c.itemC].map((itemId) => ({ itemId, quantity: "1", unitCost: "100", weightKg: "1" })),
  } as never);
}
const charge = (kind: string, amount: number, o: Record<string, unknown> = {}) =>
  ({ kind, descriptionEn: kind, descriptionAr: kind, amount: String(amount), ...o }) as never;
const shares = (c: ReturnType<typeof setup>) => [
  { itemId: c.itemA, amount: "70" }, { itemId: c.itemB, amount: "10" }, { itemId: c.itemC, amount: "10" },
];
const round = (n: number) => Math.round(n * 100) / 100;

describe("manual allocation (AM-14b)", () => {
  it("honours manual shares despite a stale per-charge method", () => {
    const c = setup();
    const s = ship(c);
    upsertImportCost({ shipmentId: s.id, allocationMethod: "manual", charges: [charge("freight", 60), charge("customs", 30, { allocationMethod: "quantity" })], manualShares: shares(c) } as never);
    const pv = previewImportCostAllocation(s.id);
    assert.deepEqual(pv.lines.map((l) => round(l.shareTotal)), [70, 10, 10]);
    assert.deepEqual(pv.lines.map((l) => round(l.allocatedUnitCost)), [170, 110, 110]);
  });

  it("refuses a per-charge manual method under a value worksheet", () => {
    const c = setup();
    const s = getImportShipmentById(ship(c).id)!;
    const r = tryCode(() => computeImportCostAllocation(s, {
      charges: [{ id: "x", amount: 90, allocationMethod: "manual" }], allocationMethod: "value",
      manualShares: [{ itemId: c.itemA, amount: 70 }, { itemId: c.itemB, amount: 10 }, { itemId: c.itemC, amount: 10 }],
    }));
    assert.equal(r, "throw:manual-needs-manual-worksheet");
  });
});

describe("shipment line currency (AM-14c)", () => {
  it("every line carries currency USD", () => {
    const c = setup();
    const s = getImportShipmentById(ship(c).id)!;
    assert.ok(s.lines.every((l) => l.currency === "USD"));
  });
});
