import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  confirmPostCatalogOpenings,
  listReadyOpeningCandidates,
  previewCatalogOpeningCandidates,
} from "@/lib/opening-balance-reconciliation";
import {
  getStockQty,
  hasOpeningBalance,
  receiveStock,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createWarehouse,
  __resetWarehousesStoreForTests,
} from "@/lib/warehouses-store";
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
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
  } as Storage;
}

function whForm(overrides: Partial<WarehouseFormValues> = {}): WarehouseFormValues {
  return {
    code: "WH-OB",
    nameEn: "Opening WH",
    nameAr: "مخزن افتتاحي",
    kind: "main",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

function itemForm(overrides: Partial<ItemFormValues> = {}): ItemFormValues {
  return {
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-OB-1",
    nameEn: "Seed Oil",
    nameAr: "زيت بذرة",
    itemType: "operating_supplies",
    unitOfMeasure: "L",
    minStock: "5",
    costUsd: "1",
    status: "active",
    ...overrides,
  };
}

describe("opening-balance-reconciliation", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests();
    __resetItemsStoreForTests();
  });

  it("previews catalog seed as ready only when ledger is empty", () => {
    const wh = createWarehouse(whForm());
    // createItem sets qtyOnHand 0 — simulate seed by receiving nothing and
    // reading catalogSeed from item; set via create then mutate store is hard.
    // Use receive then issue to empty? Better: create item, no ledger → seed 0 → zero-seed.
    const emptySeed = createItem(itemForm({ itemCode: "ITM-ZERO" }));
    const previewEmpty = previewCatalogOpeningCandidates(wh.id, [emptySeed]);
    assert.equal(previewEmpty[0]?.status, "zero-seed");

    // Post a GR-like receive so item has ledger — not ready for seed migrate.
    const withLedger = createItem(itemForm({ itemCode: "ITM-LED" }));
    receiveStock({
      warehouseId: wh.id,
      itemId: withLedger.id,
      qty: 3,
      reason: "gr",
    });
    const previewLedger = previewCatalogOpeningCandidates(wh.id, [withLedger]);
    assert.equal(previewLedger[0]?.status, "has-ledger");
    assert.equal(listReadyOpeningCandidates(wh.id, [withLedger]).length, 0);
  });

  it("confirm posts opening once and skips duplicates", () => {
    const wh = createWarehouse(whForm());
    // Items with catalog seed: mock by using postOpeningBalance path with
    // suggested qty from a synthetic candidate — createItem qtyOnHand is 0.
    // Drive seed via items-store: after create, we cannot set qtyOnHand easily.
    // Instead test confirm against ready list by posting opening manually first
    // detection, and for ready path use receive+clear? 
    // Practical approach: use preview on items from createItem; for ready we
    // need catalogSeedQty > 0. Check createItem preserves form qty if any.
    const item = createItem({
      ...itemForm({ itemCode: "ITM-SEED" }),
    });
    // If seed is 0, inject via confirm only when ready — seed the ledger empty
    // and call postOpeningBalance through confirm with a patched preview by
    // temporarily receiving 0 is impossible. Use direct postOpeningBalance
    // duplicate guard + confirm skip path.

    assert.equal(hasOpeningBalance(wh.id, item.id), false);
    const first = confirmPostCatalogOpenings({
      warehouseId: wh.id,
      items: [{ ...item, qtyOnHand: 48 }],
      itemIds: [item.id],
      notes: "test-confirm",
    });
    assert.equal(first.posted.length, 1);
    assert.equal(getStockQty(wh.id, item.id), 48);
    assert.equal(hasOpeningBalance(wh.id, item.id), true);

    const second = confirmPostCatalogOpenings({
      warehouseId: wh.id,
      items: [{ ...item, qtyOnHand: 48 }],
      itemIds: [item.id],
    });
    assert.equal(second.posted.length, 0);
    assert.deepEqual(second.skipped, [item.id]);
    assert.equal(getStockQty(wh.id, item.id), 48);
  });

  it("preview reports before/after suggestion without posting", () => {
    const wh = createWarehouse(whForm({ code: "WH-OB-PRE" }));
    const item = createItem(itemForm({ itemCode: "ITM-OB-PRE" }));
    const seeded = { ...item, qtyOnHand: 12 };
    const beforeQty = getStockQty(wh.id, item.id);
    assert.equal(beforeQty, 0);

    const preview = previewCatalogOpeningCandidates(wh.id, [seeded]);
    assert.equal(preview[0]?.status, "ready");
    assert.equal(preview[0]?.suggestedQty, 12);
    assert.equal(preview[0]?.ledgerQty, 0);
    // Preview must not mutate stock
    assert.equal(getStockQty(wh.id, item.id), beforeQty);

    const { posted } = confirmPostCatalogOpenings({
      warehouseId: wh.id,
      items: [seeded],
      itemIds: [item.id],
    });
    assert.equal(posted.length, 1);
    assert.equal(getStockQty(wh.id, item.id), beforeQty + 12);
    assert.equal(hasOpeningBalance(wh.id, item.id), true);
  });
});
