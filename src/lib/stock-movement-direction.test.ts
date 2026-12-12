/**
 * AM-08 / NEW-02 — every stock movement carries a definite sign, so all ledger
 * replays agree with the stored balance (no text-guessed adjustment direction).
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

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

import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import { adjustmentDirectionFromMovement } from "@/lib/inventory-operations";
import { signedQtyFromMovement } from "@/lib/inventory-overview";
import { computeBalanceAfterByMovementIdStrict } from "@/lib/inventory-reports";
import { buildLedger, signedMovementQty } from "@/lib/inventory-reports-hub";
import {
  __resetInventoryStockStoreForTests,
  getStockQty,
  issueStock,
  listStockBalances,
  listStockMovements,
  movementDirection,
  receiveStock,
  type StockMovement,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { __resetWarehousesStoreForTests, createWarehouse } from "@/lib/warehouses-store";

function setup() {
  globalThis.localStorage.clear();
  __resetClientActivityStoreForTests();
  __resetItemsStoreForTests([]);
  __resetWarehousesStoreForTests([]);
  __resetInventoryStockStoreForTests();
  const item = createItem({
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-DIR-1",
    nameEn: "Direction Part",
    nameAr: "قطعة اتجاه",
    itemType: "spare_part",
    mainCategory: "oils_supplies",
    manufacturer: "TestCo",
    countryCode: "EG",
    countryOfOrigin: "Egypt",
    unitOfMeasure: "pcs",
    minStock: "0",
    costUsd: "10",
    sellEgp: "500",
    status: "active",
  });
  const wh = createWarehouse({
    code: "WH-DIR",
    nameEn: "Dir WH",
    nameAr: "مخزن",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
  });
  return { itemId: item.id, warehouseId: wh.id };
}

describe("stock movement direction (AM-08)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
  });

  it("stamps in/out on every written movement", () => {
    const { itemId, warehouseId } = setup();
    receiveStock({ warehouseId, itemId, qty: 10 });
    issueStock({ warehouseId, itemId, qty: 2 });
    receiveStock({ warehouseId, itemId, qty: 1, type: "adjustment", reason: "x" });
    issueStock({ warehouseId, itemId, qty: 1, type: "adjustment", reason: "x" });
    const dirs = listStockMovements().map((m) => m.direction).reverse();
    assert.deepEqual(dirs, ["in", "out", "in", "out"]);
  });

  it("goods-receipt reversal and misleading reason text replay to the stored balance", () => {
    const { itemId, warehouseId } = setup();
    receiveStock({ warehouseId, itemId, qty: 20, referenceType: "goods-receipt" });
    issueStock({ warehouseId, itemId, qty: 4, referenceType: "sales-invoice" });
    // Same shape as reverseGoodsReceipt: adjustment, no diff= in the reason.
    issueStock({
      warehouseId,
      itemId,
      qty: 3,
      type: "adjustment",
      reason: "Reversal of goods receipt GR-1: wrong supplier",
      referenceType: "goods-receipt-reversal",
    });
    // Wording that the old heuristic read as an increase.
    issueStock({ warehouseId, itemId, qty: 2, type: "adjustment", reason: "found during audit, removed" });
    // Wording that the old heuristic read as a decrease.
    receiveStock({ warehouseId, itemId, qty: 1, type: "adjustment", reason: "damaged box repaired" });

    const balance = getStockQty(warehouseId, itemId);
    assert.equal(balance, 12);
    const movements = listStockMovements();

    for (const fn of [signedQtyFromMovement, (m: StockMovement) => signedMovementQty(m).signed]) {
      assert.equal(movements.reduce((s, m) => s + fn(m), 0), balance);
    }

    const ledger = buildLedger({ balances: listStockBalances(), movements });
    const earliest = ledger[ledger.length - 1];
    assert.equal(earliest.balanceBefore, 0, "opening before first movement is 0");
    assert.ok(ledger.every((r) => !r.inferred));

    const strict = computeBalanceAfterByMovementIdStrict(movements);
    const latest = movements[0];
    assert.equal(strict.get(latest.id), balance);
    assert.ok([...strict.values()].every((v) => v != null));
  });

  it("legacy unsigned rows: known reversal refs are decreases; ambiguous text is not trusted by the strict replay", () => {
    const legacy = (p: Partial<StockMovement>): StockMovement => ({
      id: "m",
      type: "adjustment",
      warehouseId: "w",
      itemId: "i",
      qty: 3,
      reason: "",
      createdAt: "2026-01-01T00:00:00.000Z",
      ...p,
    });
    assert.equal(movementDirection(legacy({ referenceType: "goods-receipt-reversal" })), "out");
    assert.equal(adjustmentDirectionFromMovement(legacy({ referenceType: "goods-receipt-reversal" })), "decrease");
    assert.equal(movementDirection(legacy({ reason: "Stocktaking ST-1 diff=-3" })), "out");
    assert.equal(movementDirection(legacy({ reason: "Stocktaking ST-1 diff=+3" })), "in");
    assert.equal(movementDirection(legacy({ referenceType: "adjust-up" })), "in");
    assert.equal(movementDirection(legacy({ reason: "found" })), null);
    // A stamped direction always wins over wording.
    assert.equal(adjustmentDirectionFromMovement(legacy({ reason: "found", direction: "out" })), "decrease");
  });
});
