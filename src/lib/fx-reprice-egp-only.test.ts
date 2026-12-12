/**
 * REM-A4 / NEW-BLA-01/02 — FX-linked repricing and the catalog FX sync must never
 * zero the EGP price of an item that has no USD sell price (EGP-only item).
 *
 * Hand-calculated expectations (FX 52 EGP/USD):
 *  - USD-priced item: sellUsd 140 → sellEgp 140 × 52 = 7,280 (still converts).
 *  - EGP-only item:   sellUsd 0, sellEgp 3,000, list price 3,000 → unchanged (skipped `no_usd_sell`).
 */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import * as AR from "@/lib/automatic-repricing-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  createItem,
  getItemById,
  syncCatalogSellEgpFromApprovedFx,
} from "@/lib/items-store";
import { __resetPriceHistoryStoreForTests } from "@/lib/price-history-store";
import { __resetPriceListsStoreForTests, getPriceListById, setPriceListItemPrice } from "@/lib/price-lists-store";
import type { ItemFormValues } from "@/types/catalog";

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

function setup() {
  __resetPriceHistoryStoreForTests([]);
  __resetPriceListsStoreForTests();
  __resetItemsStoreForTests();
  __resetExchangeRatesStoreForTests([
    { id: "fx", egpPerUsd: 52, effectiveDate: "2026-01-01", source: "manual", notes: "", createdAt: "x", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" } as never,
  ]);
  const usd = createItem(form({ itemCode: "ITM-USD", costUsd: "100", sellUsd: "140", sellEgp: "7000" }));
  const egpOnly = createItem(form({ itemCode: "ITM-EGPONLY", costEgp: "2000", sellEgp: "3000", sellUsd: "0" }));
  setPriceListItemPrice("pl-002", usd.id, 7000, "EGP", "2026-01-01", null);
  setPriceListItemPrice("pl-002", egpOnly.id, 3000, "EGP", "2026-01-01", null);
  const base = { nameEn: "fx", nameAr: "fx", ruleType: "fx_linked", marginPct: 0, active: true, createdAt: "x", updatedAt: "x", syncCatalogEgp: true };
  AR.__resetAutomaticRepricingStoreForTests([
    { ...base, id: "fx-egp", priceListId: "pl-002", currency: "EGP" } as never,
  ]);
  return { usd, egpOnly };
}

describe("FX-linked reprice on EGP-only items (NEW-BLA-01)", () => {
  it("skips items with no USD sell price instead of proposing 0", () => {
    const { usd, egpOnly } = setup();
    const preview = AR.previewAutoRepriceDetailed("fx-egp");
    assert.equal(preview.lines.find((l) => l.itemId === egpOnly.id), undefined);
    assert.ok(preview.skipped.some((s) => s.itemId === egpOnly.id && s.reason === "no_usd_sell"));
    const usdLine = preview.lines.find((l) => l.itemId === usd.id);
    assert.equal(usdLine?.proposedPrice, 7280);
  });

  it("apply leaves the EGP-only list price and catalog price untouched", () => {
    const { usd, egpOnly } = setup();
    AR.applyAutoReprice("fx-egp");
    const list = getPriceListById("pl-002")!;
    assert.equal(list.items.find((i) => i.itemId === egpOnly.id)!.price, 3000);
    assert.equal(list.items.find((i) => i.itemId === usd.id)!.price, 7280);
    assert.equal(getItemById(egpOnly.id)!.sellEgp, 3000);
  });
});

describe("catalog FX sync on EGP-only items (NEW-BLA-02)", () => {
  it("never overwrites a valid EGP sell price with 0", () => {
    const { usd, egpOnly } = setup();
    const changed = syncCatalogSellEgpFromApprovedFx({ egpPerUsd: 52 });
    assert.equal(getItemById(egpOnly.id)!.sellEgp, 3000);
    assert.equal(getItemById(usd.id)!.sellEgp, 7280);
    assert.ok(changed >= 1);
  });

  it("rejects an invalid FX rate without touching prices", () => {
    const { usd } = setup();
    assert.equal(syncCatalogSellEgpFromApprovedFx({ egpPerUsd: 0 }), 0);
    assert.equal(syncCatalogSellEgpFromApprovedFx({ egpPerUsd: Number.NaN }), 0);
    assert.equal(getItemById(usd.id)!.sellEgp, 7000);
  });
});
