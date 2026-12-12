/** BL-B NEW-01 — margin repricing never writes a price computed from a zero / missing cost. */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as AR from "@/lib/automatic-repricing-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { __resetPriceHistoryStoreForTests } from "@/lib/price-history-store";
import { __resetPriceListsStoreForTests, getPriceListById, setPriceListItemPrice } from "@/lib/price-lists-store";
import type { ItemFormValues } from "@/types/catalog";

describe("auto-reprice with no cost (BL-B NEW-01)", () => {
  it("skips items whose cost in the rule currency is zero or missing, leaving the price untouched", () => {
    __resetPriceHistoryStoreForTests([]);
    __resetPriceListsStoreForTests();
    __resetItemsStoreForTests();
    __resetExchangeRatesStoreForTests([
      { id: "fx", egpPerUsd: 50, effectiveDate: "2026-01-01", source: "manual", notes: "", createdAt: "x", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" } as never,
    ]);
    const form = (o: Partial<ItemFormValues>): ItemFormValues => ({
      ...EMPTY_ITEM_FORM,
      nameEn: "x",
      nameAr: "x",
      itemType: "spare_part",
      mainCategory: "oils_supplies",
      manufacturer: "T",
      countryCode: "EG",
      countryOfOrigin: "Egypt",
      unitOfMeasure: "pcs",
      status: "active",
      ...o,
    });
    const egpOnly = createItem(form({ itemCode: "ITM-EGPONLY", costEgp: "500", sellEgp: "800", sellUsd: "20" }));
    const noCost = createItem(form({ itemCode: "ITM-NOCOST", sellEgp: "800", sellUsd: "20" }));
    setPriceListItemPrice("pl-001", egpOnly.id, 20, "USD", "2026-01-01", null);
    setPriceListItemPrice("pl-002", noCost.id, 800, "EGP", "2026-01-01", null);
    const base = { nameEn: "r", nameAr: "r", ruleType: "margin_on_cost", marginPct: 45, active: true, createdAt: "x", updatedAt: "x" };
    AR.__resetAutomaticRepricingStoreForTests([
      { ...base, id: "usd", priceListId: "pl-001", currency: "USD" } as never,
      { ...base, id: "egp", priceListId: "pl-002", currency: "EGP" } as never,
    ]);

    const preview = AR.previewAutoRepriceDetailed("usd", { itemIds: [egpOnly.id] });
    assert.equal(preview.lines.length, 0);
    assert.ok(preview.skipped.some((s) => s.reason === "missing_cost"));

    for (const [rid, iid, list, price] of [
      ["usd", egpOnly.id, "pl-001", 20],
      ["egp", noCost.id, "pl-002", 800],
    ] as const) {
      try {
        AR.applyAutoReprice(rid, { itemIds: [iid] });
      } catch {
        /* refusing is fine; writing 0 is not */
      }
      assert.equal(getPriceListById(list)!.items.find((i) => i.itemId === iid)!.price, price);
    }
  });
});
