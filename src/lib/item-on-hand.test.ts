import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import {
  __resetInventoryStockStoreForTests,
  getStockQty,
  listStockBalances,
  receiveStock,
  transferStock,
} from "@/lib/inventory-stock-store";
import {
  availableQtyInWarehouse,
  effectiveItemOnHandQty,
  resolveItemOnHand,
} from "@/lib/item-on-hand";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  createItem,
} from "@/lib/items-store";
import {
  __resetWarehousesStoreForTests,
  listWarehouses,
} from "@/lib/warehouses-store";
import type { ItemFormValues } from "@/types/catalog";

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

describe("item-on-hand source-of-truth", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
  });

  it("uses catalog-demo when no ledger rows exist", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-OH-1",
      nameEn: "Demo Qty Item",
      nameAr: "صنف تجريبي",
      unitOfMeasure: "EA",
      minStock: "1",
      sellEgp: "10",
      costEgp: "5",
    } satisfies ItemFormValues);
    const resolved = resolveItemOnHand(item);
    assert.equal(resolved.source, "catalog-demo");
    assert.equal(resolved.qty, 0);
    assert.equal(resolved.catalogSeedQty, item.qtyOnHand);
    assert.equal(listStockBalances().length, 0);
  });

  it("switches to ledger including zero after a warehouse row exists", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-OH-2",
      nameEn: "Ledger Item",
      nameAr: "صنف دفتر",
      unitOfMeasure: "EA",
      minStock: "5",
      sellEgp: "20",
      costEgp: "10",
    } satisfies ItemFormValues);
    const wh = listWarehouses()[0]!;
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 4 });
    assert.equal(resolveItemOnHand(item).source, "ledger");
    assert.equal(effectiveItemOnHandQty(item), 4);

    const before = JSON.stringify(listStockBalances());
    assert.equal(resolveItemOnHand(item).qty, 4);
    assert.equal(JSON.stringify(listStockBalances()), before);
  });

  it("ITM-0001 catalog seed 48 is not warehouse available until posted", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-0001",
      nameEn: "Oil",
      nameAr: "زيت",
      unitOfMeasure: "L",
      minStock: "20",
      sellEgp: "10",
      costEgp: "5",
    } satisfies ItemFormValues);
    const seeded = { ...item, qtyOnHand: 48 };
    __resetItemsStoreForTests([seeded]);
    const warehouses = listWarehouses();
    const main = warehouses[0]!;
    const other = warehouses[1]!;
    const before = resolveItemOnHand(seeded);
    assert.equal(before.source, "catalog-demo");
    assert.equal(before.catalogSeedQty, 48);
    assert.equal(before.qty, 0);
    assert.equal(availableQtyInWarehouse(main.id, item.id), before.qty);

    receiveStock({
      warehouseId: main.id,
      itemId: item.id,
      qty: 10.5,
      operationId: "itm-0001-recv",
    });
    receiveStock({
      warehouseId: main.id,
      itemId: item.id,
      qty: 10.5,
      operationId: "itm-0001-recv",
    });
    assert.equal(getStockQty(main.id, item.id), 10.5);
    assert.equal(resolveItemOnHand(seeded).qty, 10.5);

    transferStock({
      fromWarehouseId: main.id,
      toWarehouseId: other.id,
      itemId: item.id,
      qty: 2.25,
      operationId: "itm-0001-xfer",
    });
    transferStock({
      fromWarehouseId: main.id,
      toWarehouseId: other.id,
      itemId: item.id,
      qty: 2.25,
      operationId: "itm-0001-xfer",
    });
    assert.equal(availableQtyInWarehouse(main.id, item.id), 8.25);
    assert.equal(availableQtyInWarehouse(other.id, item.id), 2.25);
    assert.equal(resolveItemOnHand(seeded).qty, 10.5);
    assert.equal(resolveItemOnHand(seeded).catalogSeedQty, 48);
  });
});
