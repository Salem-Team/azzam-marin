import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  commitCatalogCsvPreview,
  getCatalogCsvTemplate,
  previewCatalogCsv,
} from "@/lib/catalog-excel-import";
import { __resetItemsStoreForTests, getItemByCode, listItems } from "@/lib/items-store";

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

describe("catalog-excel-import", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
  });

  it("exports template with required headers", () => {
    const tpl = getCatalogCsvTemplate();
    assert.match(tpl, /itemCode,nameEn,nameAr/);
  });

  it("preview distinguishes skip update reject policies", () => {
    const base = getCatalogCsvTemplate();
    const first = previewCatalogCsv(base, "en", "update", listItems);
    assert.equal(first.creates, 1);
    commitCatalogCsvPreview(first);

    const dupRow =
      "ITM-IMPORT-001,New Name,اسم,TestCo,EG,PCS,1,1,,2,100,active,,,,uncategorized";
    const csv = `${getCatalogCsvTemplate().split("\n")[0]}\n${dupRow}`;

    const skip = previewCatalogCsv(csv, "en", "skip", listItems);
    assert.equal(skip.skips, 1);
    assert.equal(skip.updates, 0);

    const reject = previewCatalogCsv(csv, "en", "reject", listItems);
    assert.equal(reject.rejects, 1);

    const update = previewCatalogCsv(csv, "en", "update", listItems);
    assert.equal(update.updates, 1);
    commitCatalogCsvPreview(update);
    assert.equal(getItemByCode("ITM-IMPORT-001")?.nameEn, "New Name");
  });
});