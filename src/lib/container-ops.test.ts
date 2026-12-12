import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  canTransitionImportShipmentStatus,
  reportContainersByStatus,
  reportDelayedShipments,
  resolveContainerProfitability,
} from "@/lib/container-ops";
import { __resetImportShipmentsStoreForTests } from "@/lib/import-shipments-store";
import type { ImportShipmentRecord } from "@/types/import-shipment";

function sampleShipment(
  partial: Partial<ImportShipmentRecord> & Pick<ImportShipmentRecord, "id">,
): ImportShipmentRecord {
  const status = partial.status ?? "in_transit";
  const now = "2026-06-01T12:00:00.000Z";
  return {
    id: partial.id,
    number: partial.number ?? partial.id,
    supplierId: partial.supplierId ?? "sup-1",
    purchaseOrderId: partial.purchaseOrderId ?? null,
    status,
    statusHistory: partial.statusHistory ?? [{ status, at: now }],
    shipDate: partial.shipDate ?? "",
    expectedArrivalDate: partial.expectedArrivalDate ?? "",
    actualArrivalDate: partial.actualArrivalDate ?? "",
    container: partial.container ?? {
      containerNumber: "MSKU1",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      shippingCompany: "",
      loadingPort: "",
      arrivalPort: "",
    },
    documentNotes: "",
    lines: partial.lines ?? [
      {
        itemId: "item-1",
        quantity: 10,
        unitCost: 5,
        currency: "USD" as const, allocatedUnitCost: null,
        weightKg: 0,
      },
    ],
    grDraftRef: null,
    stockPostedAt: partial.stockPostedAt ?? null,
    stockPostedWarehouseId: partial.stockPostedWarehouseId ?? null,
    createdAt: partial.createdAt ?? now,
    updatedAt: partial.updatedAt ?? now,
  };
}

describe("container-ops", () => {
  beforeEach(() => {
    __resetImportShipmentsStoreForTests();
  });

  it("blocks invalid status transitions", () => {
    assert.equal(canTransitionImportShipmentStatus("draft", "in_transit"), true);
    assert.equal(canTransitionImportShipmentStatus("draft", "closed"), false);
    assert.equal(canTransitionImportShipmentStatus("closed", "draft"), false);
  });

  it("aggregates containers by status", () => {
    __resetImportShipmentsStoreForTests([
      sampleShipment({ id: "a", status: "in_transit" }),
      sampleShipment({ id: "b", status: "in_transit" }),
      sampleShipment({ id: "c", status: "arrived" }),
    ]);
    const rows = reportContainersByStatus();
    const inTransit = rows.find((r) => r.status === "in_transit");
    assert.equal(inTransit?.count, 2);
    assert.equal(inTransit?.goodsValueUsd, 100);
  });

  it("lists delayed in-transit shipments past expected arrival", () => {
    __resetImportShipmentsStoreForTests([
      sampleShipment({
        id: "late",
        expectedArrivalDate: "2026-05-01",
        status: "in_transit",
      }),
    ]);
    const delayed = reportDelayedShipments("2026-06-10");
    assert.equal(delayed.length, 1);
    assert.equal(delayed[0]?.shipmentId, "late");
    assert.ok((delayed[0]?.daysLate ?? 0) > 0);
  });

  it("does not fabricate container profitability (DEC-TA2-CSM-TRACE)", () => {
    __resetImportShipmentsStoreForTests([
      sampleShipment({
        id: "posted",
        stockPostedAt: "2026-06-02T00:00:00.000Z",
      }),
    ]);
    const result = resolveContainerProfitability("posted");
    assert.equal(result.available, false);
    if (!result.available) {
      assert.equal(result.reason, "DEC-TA2-CSM-TRACE");
    }
  });
});