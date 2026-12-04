import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { searchGlobalProducts } from "@/lib/global-product-search";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { __resetMarineEnginesStoreForTests } from "@/lib/marine-engines-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";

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

describe("global-product-search", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetMarineEnginesStoreForTests([]);
    createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-GPS-1",
      nameEn: "Impeller Kit",
      nameAr: "طقم دفاعة",
      partNumber: "PN-9988",
      oemNumber: "OEM-4411",
      barcode: "6281234567890",
      manufacturer: "Yamaha",
      costUsd: "10",
      sellUsd: "25",
      sellEgp: "1250",
      status: "active",
    });
  });

  it("matches code, names, part, OEM, barcode, manufacturer", () => {
    assert.equal(searchGlobalProducts("Impeller", "en").length, 1);
    assert.equal(searchGlobalProducts("دفاعة", "ar").length, 1);
    assert.equal(searchGlobalProducts("ITM-GPS", "en").length, 1);
    assert.equal(searchGlobalProducts("PN-9988", "en").length, 1);
    assert.equal(searchGlobalProducts("OEM-4411", "en").length, 1);
    assert.equal(searchGlobalProducts("6281234567890", "en").length, 1);
    assert.equal(searchGlobalProducts("Yamaha", "en").length, 1);
    assert.equal(searchGlobalProducts("no-such", "en").length, 0);
  });
});
