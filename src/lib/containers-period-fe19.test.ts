/**
 * REM-F / FE-19 — the Containers / Shipments board period ("This year") must
 * include a shipment that is active during the period, even when its ETA falls
 * after the period end. Boundaries (period 2026-01-01 … 2026-12-31):
 *  A ship 2026-12-12, ETA 2027-01-11 (default +30) → included (was excluded)
 *  B ship 2025-03-01, arrived 2025-04-01            → excluded
 *  C ship 2027-02-01, ETA 2027-03-01                → excluded
 *  D ship 2025-12-20, ETA 2026-01-05 (crosses start) → included
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createImportShipment, listImportShipments } from "@/lib/import-shipments-store";
import { buildImportShipmentsHub } from "@/lib/import-shipments-overview";
import { setup } from "@/lib/test-support/finance-fixture";

describe("shipments board period (FE-19)", () => {
  it("includes shipments whose loading → arrival window overlaps the period", () => {
    const c = setup();
    const mk = (container: string, shipDate: string, eta: string, actual = "", status = "in_transit") =>
      createImportShipment({
        supplierId: c.sup, purchaseOrderId: "", status, shipDate, expectedArrivalDate: eta, actualArrivalDate: actual,
        containerNumber: container, sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "",
        lines: [{ itemId: c.itemA, quantity: "1", unitCost: "10", weightKg: "1" }],
      } as never);
    const a = mk("A", "2026-12-12", "2027-01-11");
    const b = mk("B", "2025-03-01", "2025-04-01", "2025-04-01", "arrived");
    const cc = mk("C", "2027-02-01", "2027-03-01");
    const d = mk("D", "2025-12-20", "2026-01-05");
    const hub = buildImportShipmentsHub(listImportShipments(), [], [], { from: "2026-01-01", to: "2026-12-31" }, "2026-12-12");
    const ids = new Set(hub.rows.map((r) => r.shipment.id));
    assert.ok(ids.has(a.id), "December shipment with January ETA is on the board");
    assert.ok(ids.has(d.id), "shipment crossing the period start is on the board");
    assert.ok(!ids.has(b.id), "shipment finished last year is not");
    assert.ok(!ids.has(cc.id), "shipment starting after the period is not");
  });
});
