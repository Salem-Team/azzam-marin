import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  AutoRepriceError,
  applyAutoReprice,
  dryRunAutoReprice,
  __resetAutomaticRepricingStoreForTests,
} from "@/lib/automatic-repricing-store";
import {
  applyBulkPriceUpdate,
  previewBulkPriceUpdate,
  __resetBulkPriceUpdatesStoreForTests,
} from "@/lib/bulk-price-updates-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import {
  __resetPriceHistoryStoreForTests,
  filterPriceHistory,
  listPriceHistory,
} from "@/lib/price-history-store";
import {
  __resetPriceListsStoreForTests,
  getPriceListById,
  setPriceListItemPrice,
} from "@/lib/price-lists-store";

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

describe("pricing stores", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetPriceHistoryStoreForTests([]);
    __resetPriceListsStoreForTests();
    __resetBulkPriceUpdatesStoreForTests([]);
    __resetAutomaticRepricingStoreForTests();
    __resetExchangeRatesStoreForTests();
    __resetItemsStoreForTests();
  });

  it("setPriceListItemPrice appends price history", () => {
    setPriceListItemPrice("pl-001", "item-001", 18.25, "USD", "2026-02-01", null);
    const list = getPriceListById("pl-001");
    assert.ok(list);
    const line = list.items.find((i) => i.itemId === "item-001");
    assert.equal(line?.price, 18.25);
    const rows = filterPriceHistory({ priceListId: "pl-001", itemId: "item-001" });
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.previousPrice, 17.5);
    assert.equal(rows[0]!.newPrice, 18.25);
    assert.equal(rows[0]!.source, "price_list_manual");
  });

  it("bulk preview and apply writes history", () => {
    const job = previewBulkPriceUpdate({
      priceListId: "pl-001",
      mode: "percent",
      value: 10,
    });
    assert.ok(job.previewLines.length > 0);
    const before = listPriceHistory().length;
    const applied = applyBulkPriceUpdate(job.id);
    assert.equal(applied.status, "applied");
    const after = listPriceHistory().length;
    assert.ok(after > before);
    const bulkRows = filterPriceHistory({ source: "bulk_update", priceListId: "pl-001" });
    assert.ok(bulkRows.length >= job.previewLines.length);
    const list = getPriceListById("pl-001");
    const line = list?.items.find((i) => i.itemId === "item-001");
    assert.ok(line);
    assert.equal(line.price, 19.25);
  });

  it("auto reprice dry-run returns proposals without mutating list", () => {
    const listBefore = getPriceListById("pl-001");
    const priceBefore = listBefore?.items.find((i) => i.itemId === "item-001")?.price;
    const preview = dryRunAutoReprice("ar-001");
    assert.ok(preview.length > 0);
    const line = preview.find((p) => p.itemId === "item-001");
    assert.ok(line);
    assert.ok(line.proposedPrice > 0);
    const listAfter = getPriceListById("pl-001");
    const priceAfter = listAfter?.items.find((i) => i.itemId === "item-001")?.price;
    assert.equal(priceAfter, priceBefore);
  });

  it("converts USD cost before applying an EGP margin", () => {
    setPriceListItemPrice("pl-002", "item-eng-001", 900_000, "EGP", "2026-01-01", null);
    __resetAutomaticRepricingStoreForTests([
      {
        id: "ar-egp-margin-test",
        nameEn: "EGP margin test",
        nameAr: "اختبار هامش الجنيه",
        priceListId: "pl-002",
        ruleType: "margin_on_cost",
        marginPct: 45,
        currency: "EGP",
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);

    const line = dryRunAutoReprice("ar-egp-margin-test", {
      itemIds: ["item-eng-001"],
    }).find((candidate) => candidate.itemId === "item-eng-001");

    assert.ok(line);
    assert.equal(line.proposedPrice, 1_301_012.5);
    assert.match(line.reasonEn, /18,?500.*48\.5 EGP\/USD/);
  });

  it("refuses EGP margin repricing when USD cost has no effective FX rate", () => {
    setPriceListItemPrice("pl-002", "item-eng-001", 900_000, "EGP", "2026-01-01", null);
    __resetAutomaticRepricingStoreForTests([
      {
        id: "ar-egp-margin-test",
        nameEn: "EGP margin test",
        nameAr: "اختبار هامش الجنيه",
        priceListId: "pl-002",
        ruleType: "margin_on_cost",
        marginPct: 45,
        currency: "EGP",
        active: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    __resetExchangeRatesStoreForTests([]);
    const before = getPriceListById("pl-002")?.items.find(
      (line) => line.itemId === "item-eng-001",
    )?.price;

    assert.throws(
      () =>
        dryRunAutoReprice("ar-egp-margin-test", {
          itemIds: ["item-eng-001"],
        }),
      (error: unknown) =>
        error instanceof AutoRepriceError && error.code === "missing-cost-fx",
    );
    assert.throws(
      () =>
        applyAutoReprice("ar-egp-margin-test", {
          itemIds: ["item-eng-001"],
        }),
      (error: unknown) =>
        error instanceof AutoRepriceError && error.code === "missing-cost-fx",
    );
    assert.equal(
      getPriceListById("pl-002")?.items.find(
        (line) => line.itemId === "item-eng-001",
      )?.price,
      before,
    );
  });
});
