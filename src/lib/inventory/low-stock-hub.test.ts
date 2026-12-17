import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { buildLowStockHub, lowStockSeverity } from "@/lib/inventory/low-stock-hub";
import {
  __resetInventoryStockStoreForTests,
  issueStock,
  listStockBalances,
  listStockMovements,
  receiveStock,
  transferStock,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { __resetWarehousesStoreForTests, createWarehouse } from "@/lib/warehouses-store";
import type { ItemFormValues } from "@/types/catalog";
import type { WarehouseFormValues } from "@/types/warehouse";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function itemForm(overrides: Partial<ItemFormValues> = {}): ItemFormValues {
  return {
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-RPT-1",
    nameEn: "Report Part",
    nameAr: "قطعة تقرير",
    itemType: "spare_part",
    unitOfMeasure: "pcs",
    minStock: "5",
    costUsd: "10",
    costEgp: "500",
    status: "active",
    ...overrides,
  };
}

function whForm(overrides: Partial<WarehouseFormValues> = {}): WarehouseFormValues {
  return {
    code: "WH-R1",
    nameEn: "Report WH A",
    nameAr: "مخزن تقرير أ",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}
const PERIOD = { from: "2020-01-01", to: "2099-12-31" };

describe("low-stock-hub", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests([]);
  });

  it("classifies severity: out, critical (<50% of min), low", () => {
    assert.equal(lowStockSeverity(0, 10), "out");
    assert.equal(lowStockSeverity(-2, 10), "out");
    assert.equal(lowStockSeverity(4, 10), "critical");
    assert.equal(lowStockSeverity(5, 10), "low");
    assert.equal(lowStockSeverity(9, 10), "low");
  });

  it("totals deficit, reorder value and warehouses affected", () => {
    const a = createWarehouse(whForm({ code: "WH-A", nameEn: "A", nameAr: "أ" }));
    const b = createWarehouse(whForm({ code: "WH-B", nameEn: "B", nameAr: "ب" }));
    const item = createItem(itemForm({ minStock: "10", costUsd: "10" }));
    const cheap = createItem(itemForm({ itemCode: "ITM-2", minStock: "4", costUsd: "0" }));
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 3 });
    receiveStock({ warehouseId: b.id, itemId: item.id, qty: 8 });
    receiveStock({ warehouseId: a.id, itemId: cheap.id, qty: 1 });

    const hub = buildLowStockHub({
      balances: listStockBalances(),
      warehouses: [a, b],
      items: [item, cheap],
      movements: listStockMovements(),
      period: PERIOD,
    });
    assert.equal(hub.totals.lines, 3);
    assert.equal(hub.totals.items, 2);
    assert.equal(hub.totals.warehouses, 2);
    assert.equal(hub.totals.critical, 2); // 3/10 and 1/4
    assert.equal(hub.totals.low, 1); // 8/10
    assert.equal(hub.totals.deficit, 7 + 2 + 3);
    assert.equal(hub.totals.reorderValueUsd, (7 + 2) * 10);
    assert.equal(hub.totals.unpricedLines, 1);
    assert.equal(hub.rows[0]!.severity, "critical");
    assert.equal(hub.byWarehouse[0]!.warehouseId, a.id);
  });

  it("measures period outbound per warehouse line and days of cover", () => {
    const a = createWarehouse(whForm({ code: "WH-A", nameEn: "A", nameAr: "أ" }));
    const b = createWarehouse(whForm({ code: "WH-B", nameEn: "B", nameAr: "ب" }));
    const item = createItem(itemForm({ minStock: "20" }));
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 15 });
    issueStock({ warehouseId: a.id, itemId: item.id, qty: 4 });
    transferStock({ fromWarehouseId: a.id, toWarehouseId: b.id, itemId: item.id, qty: 1 });

    const today = new Date().toISOString().slice(0, 10);
    const hub = buildLowStockHub({
      balances: listStockBalances(),
      warehouses: [a, b],
      items: [item],
      movements: listStockMovements(),
      period: { from: today, to: today },
    });
    const rowA = hub.rows.find((r) => r.warehouseId === a.id)!;
    assert.equal(rowA.qty, 10);
    assert.equal(rowA.periodOutbound, 5);
    assert.equal(rowA.daysOfCover, 2);
    assert.ok(rowA.lastMovementAt);
    const rowB = hub.rows.find((r) => r.warehouseId === b.id)!;
    assert.equal(rowB.periodOutbound, 0);
    assert.equal(rowB.daysOfCover, null);
  });

  it("includes company rows for items with no warehouse balance", () => {
    const wh = createWarehouse(whForm());
    const item = createItem(itemForm({ minStock: "5" }));
    const hub = buildLowStockHub({ balances: [], warehouses: [wh], items: [item], movements: [], period: PERIOD });
    assert.equal(hub.rows.length, 1);
    assert.equal(hub.rows[0]!.warehouseId, "");
    assert.equal(hub.rows[0]!.severity, "out");
    assert.equal(hub.totals.warehouses, 0);
  });
});
