import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  adjustReasonId,
  balanceAfterByMovement,
  buildAdjustmentsHub,
  classifyAdjustmentMode,
  displayReason,
  enrichAdjustmentRows,
  isAdjustmentsHubMovement,
  parseStockOpMode,
} from "@/lib/inventory/stock-adjustments-hub";
import type { AdjustmentReportRow } from "@/lib/inventory-operations";

function row(p: Partial<AdjustmentReportRow> & Pick<AdjustmentReportRow, "movementId" | "direction" | "qty">): AdjustmentReportRow {
  return {
    key: p.movementId,
    createdAt: "2026-03-10T09:00:00.000Z",
    warehouseId: "wh-a",
    warehouseCode: "A",
    warehouseNameEn: "A",
    warehouseNameAr: "A",
    itemId: "it-1",
    itemCode: "IT-1",
    nameEn: "Item",
    nameAr: "صنف",
    reason: "",
    referenceType: "",
    referenceId: "",
    operationId: "",
    balanceAfter: null,
    ...p,
  };
}

describe("stock adjustments hub", () => {
  it("parses deep-link modes with legacy aliases", () => {
    assert.equal(parseStockOpMode("adjust"), "adjust");
    assert.equal(parseStockOpMode("in"), "receive");
    assert.equal(parseStockOpMode("out"), "issue");
    assert.equal(parseStockOpMode("transfer"), null);
    assert.equal(parseStockOpMode(null), null);
  });

  it("includes opening balances and excludes transfers and goods receipts", () => {
    assert.equal(isAdjustmentsHubMovement({ type: "receipt", referenceType: "opening-balance", operationId: "opening:wh:it" }), true);
    assert.equal(isAdjustmentsHubMovement({ type: "transfer_in", referenceType: "", operationId: "ui-x" }), false);
    assert.equal(isAdjustmentsHubMovement({ type: "receipt", referenceType: "goods-receipt", operationId: "gr-1" }), false);
    assert.equal(isAdjustmentsHubMovement({ type: "adjustment", referenceType: "stocktaking", operationId: "st-1" }), true);
    assert.equal(isAdjustmentsHubMovement({ type: "issue", referenceType: undefined, operationId: "ui-issue-1" }), true);
  });

  it("classifies modes", () => {
    assert.equal(classifyAdjustmentMode({ referenceType: "opening-balance", operationId: "opening:a:b", type: "receipt" }, "increase"), "opening");
    assert.equal(classifyAdjustmentMode({ referenceType: "stocktaking", operationId: "x", type: "adjustment" }, "decrease"), "count");
    assert.equal(classifyAdjustmentMode({ referenceType: "adjust-down", operationId: "ui-adjust-1", type: "adjustment" }, "decrease"), "adjust");
    assert.equal(classifyAdjustmentMode({ referenceType: "", operationId: "ui-receive-1", type: "receipt" }, "increase"), "receive");
    assert.equal(classifyAdjustmentMode({ referenceType: "manual-issue", operationId: "ui-issue-1", type: "issue" }, "decrease"), "issue");
  });

  it("maps reasons back to presets in both languages", () => {
    assert.equal(adjustReasonId("Damaged stock diff=-2", "adjust"), "damaged");
    assert.equal(adjustReasonId("تالف diff=-2", "adjust"), "damaged");
    assert.equal(adjustReasonId("broke during handling diff=-1", "adjust"), "other");
    assert.equal(adjustReasonId("Stocktaking ST-1 line=1 diff=+2", "count"), "count");
  });

  it("strips machine metadata from display reasons", () => {
    assert.equal(displayReason("Found stock diff=+3"), "Found stock");
    assert.equal(displayReason("opening-balance unitCost=12 — first load"), "first load");
    assert.equal(displayReason("opening-balance"), "");
  });

  it("aggregates totals, modes, reasons, warehouses and trend", () => {
    const rows = enrichAdjustmentRows(
      [
        row({ movementId: "m1", direction: "increase", qty: 10, referenceType: "opening-balance", operationId: "opening:wh-a:it-1" }),
        row({ movementId: "m2", direction: "decrease", qty: 2, reason: "Damaged stock diff=-2", referenceType: "adjust-down", operationId: "ui-adjust-1" }),
        row({ movementId: "m3", direction: "increase", qty: 3, reason: "Found stock diff=+3", referenceType: "adjust-up", operationId: "ui-adjust-2", warehouseId: "wh-b", itemId: "it-2", createdAt: "2026-04-02T10:00:00.000Z" }),
        row({ movementId: "m4", direction: "decrease", qty: 4, operationId: "ui-issue-1", createdAt: "2026-04-03T10:00:00.000Z" }),
      ],
      new Map([
        ["m1", { type: "receipt" as const }],
        ["m2", { type: "adjustment" as const }],
        ["m3", { type: "adjustment" as const }],
        ["m4", { type: "issue" as const }],
      ]),
    );
    const hub = buildAdjustmentsHub(rows, { from: "2026-01-01", to: "2026-12-31" });
    assert.equal(hub.totals.operations, 4);
    assert.equal(hub.totals.increaseQty, 13);
    assert.equal(hub.totals.decreaseQty, 6);
    assert.equal(hub.totals.net, 7);
    assert.equal(hub.totals.openings, 1);
    assert.equal(hub.totals.itemsAffected, 2);
    assert.equal(hub.totals.warehousesAffected, 2);
    assert.equal(hub.byMode.adjust.count, 2);
    assert.equal(hub.byMode.issue.qty, 4);
    assert.deepEqual(hub.byReason.map((r) => r.id), ["found", "damaged"]);
    assert.equal(hub.byWarehouse[0]!.warehouseId, "wh-a");
    assert.equal(hub.trendBucket, "month");
    const apr = hub.trend.find((p) => p.key === "2026-04")!;
    assert.equal(apr.increase, 3);
    assert.equal(apr.decrease, 4);
    assert.equal(apr.net, -1);
    assert.equal(hub.rows[0]!.movementId, "m4");
    assert.equal(rows[1]!.signedQty, -2);
  });

  it("walks balance-after back from the current ledger balance", () => {
    const mv = (id: string, type: "receipt" | "issue" | "adjustment", qty: number, at: string, referenceType?: string) => ({
      id,
      type,
      warehouseId: "wh-a",
      itemId: "it-1",
      qty,
      reason: "",
      referenceType,
      createdAt: at,
    });
    const map = balanceAfterByMovement(
      [
        mv("a", "receipt", 10, "2026-01-01T00:00:00.000Z"),
        mv("b", "adjustment", 3, "2026-01-02T00:00:00.000Z", "adjust-down"),
        mv("c", "issue", 2, "2026-01-03T00:00:00.000Z"),
      ],
      [{ warehouseId: "wh-a", itemId: "it-1", qty: 25 }],
    );
    // 20 seeded without movements + 10 − 3 − 2 = 25.
    assert.equal(map.get("c"), 25);
    assert.equal(map.get("b"), 27);
    assert.equal(map.get("a"), 30);
  });
});
