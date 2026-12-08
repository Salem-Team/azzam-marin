import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildInventoryMovementTrend,
  pickInventoryTrendGranularity,
} from "@/lib/inventory-reports-analytics";
import type { DateRangeValue } from "@/lib/date-range";
import type { StockMovement } from "@/lib/inventory-stock-store";

function period(
  start: string,
  end: string,
  preset: DateRangeValue["preset"] = "custom",
): DateRangeValue {
  return {
    start: new Date(`${start}T00:00:00`),
    end: new Date(`${end}T23:59:59.999`),
    preset,
  };
}

describe("inventory-reports-analytics", () => {
  it("picks granularity from period span", () => {
    assert.equal(
      pickInventoryTrendGranularity(period("2026-12-01", "2026-12-10")),
      "daily",
    );
    assert.equal(
      pickInventoryTrendGranularity(period("2026-10-01", "2026-12-01")),
      "weekly",
    );
    assert.equal(
      pickInventoryTrendGranularity(period("2026-01-01", "2026-12-31")),
      "monthly",
    );
  });

  it("builds monthly inbound/outbound trend", () => {
    const movements: StockMovement[] = [
      {
        id: "m1",
        type: "receipt",
        warehouseId: "wh-main",
        itemId: "item-1",
        qty: 10,
        reason: "receipt",
        createdAt: "2026-01-05T10:00:00.000Z",
      },
      {
        id: "m2",
        type: "issue",
        warehouseId: "wh-main",
        itemId: "item-1",
        qty: 3,
        reason: "issue",
        createdAt: "2026-01-20T10:00:00.000Z",
      },
      {
        id: "m3",
        type: "receipt",
        warehouseId: "wh-main",
        itemId: "item-2",
        qty: 5,
        reason: "receipt",
        createdAt: "2026-02-02T10:00:00.000Z",
      },
    ];
    const series = buildInventoryMovementTrend(
      movements,
      period("2026-01-01", "2026-02-28"),
      "en",
      { granularity: "monthly" },
    );
    assert.equal(series.points.length, 2);
    assert.equal(series.points[0]?.inbound, 10);
    assert.equal(series.points[0]?.outbound, 3);
    assert.equal(series.points[0]?.net, 7);
    assert.equal(series.points[1]?.inbound, 5);
    assert.equal(series.points[1]?.outbound, 0);
  });
});
