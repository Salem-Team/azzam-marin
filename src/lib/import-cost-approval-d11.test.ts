/**
 * REM-B / D11 — the store must not approve (allocate + apply to catalog) a
 * landed-cost worksheet that was never submitted for review; nothing may change.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { approveImportCostAllocation, getImportCostByShipmentId, submitImportCostForReview, upsertImportCost } from "@/lib/import-costs-store";
import { createImportShipment, getImportShipmentById } from "@/lib/import-shipments-store";
import { setup, tryCode } from "@/lib/test-support/finance-fixture";

describe("import cost approval requires review (D11)", () => {
  it("refuses a draft worksheet and leaves the shipment unallocated", () => {
    const c = setup();
    const s = createImportShipment({
      supplierId: c.sup, purchaseOrderId: "", status: "in_transit", shipDate: "2026-02-01", expectedArrivalDate: "2026-02-20",
      actualArrivalDate: "", containerNumber: "D11", sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "",
      lines: [{ itemId: c.itemA, quantity: "10", unitCost: "50", weightKg: "1" }],
    } as never);
    upsertImportCost({ shipmentId: s.id, allocationMethod: "value", charges: [{ kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "100" }] } as never);

    assert.equal(tryCode(() => approveImportCostAllocation(s.id)), "throw:not-submitted");
    assert.equal(getImportCostByShipmentId(s.id)!.allocatedAt, null);
    assert.equal(getImportShipmentById(s.id)!.lines[0]!.allocatedUnitCost, null);

    submitImportCostForReview(getImportCostByShipmentId(s.id)!.id);
    const ok = approveImportCostAllocation(s.id);
    assert.ok(ok.allocatedAt);
    assert.equal(getImportShipmentById(s.id)!.lines[0]!.allocatedUnitCost, 60);
  });
});
