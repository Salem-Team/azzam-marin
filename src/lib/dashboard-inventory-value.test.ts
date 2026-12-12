/** AM-05 — dashboard inventory value matches the inventory report basis. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

if (typeof globalThis.localStorage === "undefined") {
  const mem = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  } as Storage;
}

import { dashboardInventoryValue } from "@/lib/dashboard-metrics";
import { buildInventoryHubReport, type InventoryData } from "@/lib/inventory-reports-hub";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord } from "@/types/warehouse";

const T = "2026-01-01T00:00:00.000Z";
const item = (id: string, costUsd: number | null, costEgp: number | null) =>
  ({ id, itemCode: id, nameEn: id, nameAr: id, minStock: 0, costUsd, costEgp, status: "active" }) as unknown as CatalogItem;
const wh = { id: "wh-a", code: "A", nameEn: "A", nameAr: "A", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "", createdAt: T, updatedAt: T } as WarehouseRecord;
const bal = (itemId: string, qty: number) => ({ warehouseId: "wh-a", itemId, qty, updatedAt: T });

function data(egpPerUsd: number | null, extra: InventoryData["balances"] = []): InventoryData {
  return {
    items: [item("engine", 18500, null), item("filter", null, 500), item("belt", null, 480), item("nocost", null, null)],
    warehouses: [wh],
    balances: [bal("engine", 2), bal("filter", 10), bal("belt", 4), ...extra],
    movements: [],
    sessions: [],
    egpPerUsd,
    today: "2026-06-01",
  } as unknown as InventoryData;
}

describe("dashboard inventory value (AM-05)", () => {
  it("includes USD-cost items converted at the stored rate", () => {
    const r = dashboardInventoryValue(data(50));
    assert.equal(r.value, 2 * 18500 * 50 + 10 * 500 + 4 * 480); // 1,856,920
  });

  it("equals the inventory report hub total (EGP)", () => {
    const d = data(50);
    const hub = buildInventoryHubReport({ from: "2026-01-01", to: "2026-06-01", currency: "EGP" } as never, undefined, d);
    assert.equal(dashboardInventoryValue(d).value, hub.totals.value);
  });

  it("never presents USD as EGP: no rate → unavailable", () => {
    const r = dashboardInventoryValue(data(null));
    assert.equal(r.value, null);
    assert.equal(r.fxMissingLines, 1);
  });

  it("excludes lines with no cost and counts them", () => {
    const r = dashboardInventoryValue(data(50, [bal("nocost", 3)]));
    assert.equal(r.value, 1856920);
    assert.equal(r.unpricedLines, 1);
  });
});
