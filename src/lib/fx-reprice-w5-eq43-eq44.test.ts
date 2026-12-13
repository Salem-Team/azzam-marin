/**
 * W5 (FX update → repricing) — ERP_QUALITY_2026 EQ-43 / EQ-44.
 *  EQ-43: in the browser run, raising the rate 48.50 → 50.00 and applying the
 *         FX rule repriced PL-EGP ITM-0001 850 → 875, but the price-history row
 *         said old FX 50.00 / new FX 50.00 / "rate unchanged". The seeded line
 *         carried no FX stamp and the history fell back to today's rate.
 *  EQ-44: the confirm dialog said "1 will change" while confirming also rewrote
 *         16 catalog EGP sell prices, which it never counted.
 */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import * as AR from "@/lib/automatic-repricing-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  countCatalogSellEgpFxChanges,
  createItem,
  getItemById,
  syncCatalogSellEgpFromApprovedFx,
} from "@/lib/items-store";
import { __resetPriceHistoryStoreForTests, listPriceHistory } from "@/lib/price-history-store";
import { __resetPriceListsStoreForTests, setPriceListItemPrice } from "@/lib/price-lists-store";
import type { ItemFormValues } from "@/types/catalog";

const rate = (id: string, egpPerUsd: number, effectiveDate: string) =>
  ({ id, egpPerUsd, effectiveDate, source: "manual", notes: "", createdAt: `${effectiveDate}T08:00:00.000Z`, createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" }) as never;

const form = (o: Partial<ItemFormValues>): ItemFormValues => ({
  ...EMPTY_ITEM_FORM,
  nameEn: "x", nameAr: "x", itemType: "spare_part", mainCategory: "oils_supplies", manufacturer: "T",
  countryCode: "EG", countryOfOrigin: "Egypt", unitOfMeasure: "pcs", status: "active",
  ...o,
});

function setup() {
  __resetPriceHistoryStoreForTests([]);
  __resetPriceListsStoreForTests(); // seed PL-EGP: item-001 at 850 EGP from 2026-01-01, no FX stamp
  __resetItemsStoreForTests(); // seed item-001 sells USD 17.5
  __resetExchangeRatesStoreForTests([rate("fx-old", 48.5, "2026-01-01"), rate("fx-new", 50, "2026-02-01")]);
  AR.__resetAutomaticRepricingStoreForTests([
    { id: "fx-egp", nameEn: "fx", nameAr: "fx", ruleType: "fx_linked", priceListId: "pl-002", currency: "EGP", marginPct: 0, active: true, createdAt: "x", updatedAt: "x", syncCatalogEgp: false } as never,
  ]);
}

describe("EQ-43: price history records the rate the old price was set under", () => {
  it("an unstamped line falls back to the rate on its effective date, not today's", () => {
    setup();
    AR.applyAutoReprice("fx-egp");
    const entry = listPriceHistory().find((h) => h.priceListId === "pl-002" && h.itemId === "item-001")!;
    assert.equal(entry.previousPrice, 850);
    assert.equal(entry.newPrice, 875);
    assert.equal(entry.previousFxEgpPerUsd, 48.5);
    assert.equal(entry.newFxEgpPerUsd, 50);
  });

  it("a line stamped with its FX keeps that stamp as the old rate", () => {
    setup();
    __resetExchangeRatesStoreForTests([rate("fx-a", 49, "2026-01-01")]);
    setPriceListItemPrice("pl-002", "item-001", 857.5, "EGP", "2026-01-01", null); // stamped 49
    __resetExchangeRatesStoreForTests([rate("fx-a", 49, "2026-01-01"), rate("fx-b", 50, "2026-02-01")]);
    AR.applyAutoReprice("fx-egp");
    const [last] = listPriceHistory().filter((h) => h.itemId === "item-001" && h.source === "auto_reprice");
    assert.equal(last!.previousFxEgpPerUsd, 49);
    assert.equal(last!.newFxEgpPerUsd, 50);
  });
});

describe("EQ-44: the FX confirm step counts the catalog prices it will rewrite", () => {
  it("the dry-run count equals what the sync changes and skips excluded items", () => {
    setup();
    const kept = createItem(form({ itemCode: "ITM-KEEP", costUsd: "10", sellUsd: "20", sellEgp: "970", excludeFromFxReprice: true }));
    const n = countCatalogSellEgpFxChanges({ egpPerUsd: 50 });
    assert.ok(n > 0);
    const changed = syncCatalogSellEgpFromApprovedFx({ egpPerUsd: 50 });
    assert.equal(changed, n);
    assert.equal(getItemById(kept.id)!.sellEgp, 970);
    assert.equal(countCatalogSellEgpFxChanges({ egpPerUsd: 50 }), 0, "nothing left once synced");
  });

  it("a rule that syncs the catalog itself is still counted in the total", () => {
    setup();
    AR.__resetAutomaticRepricingStoreForTests([
      { id: "fx-egp", nameEn: "fx", nameAr: "fx", ruleType: "fx_linked", priceListId: "pl-002", currency: "EGP", marginPct: 0, active: true, createdAt: "x", updatedAt: "x", syncCatalogEgp: true } as never,
    ]);
    const before = countCatalogSellEgpFxChanges({ egpPerUsd: 50 });
    AR.applyAutoReprice("fx-egp"); // syncs item-001 in the catalog on its own
    const lastStep = syncCatalogSellEgpFromApprovedFx({ egpPerUsd: 50 });
    assert.equal(lastStep, before - 1, "the last step alone undercounts by the rule's own sync");
    assert.equal(before - countCatalogSellEgpFxChanges({ egpPerUsd: 50 }), before);
  });

  it("the dialog shows that count and the toast reports both totals, in EN and AR", () => {
    const dialog = readFileSync(join(process.cwd(), "src/components/pricing/exchange-rates/reprice-confirm-dialog.tsx"), "utf8");
    assert.match(dialog, /countCatalogSellEgpFxChanges\(/);
    assert.match(dialog, /catalogBefore - countCatalogSellEgpFxChanges\(/, "toast counts the whole apply");
    assert.match(dialog, /"fx\.reprice\.catalogCount"/);
    const i18n = readFileSync(join(process.cwd(), "src/i18n/exchange-rates-hub.ts"), "utf8").split("\n");
    assert.equal(i18n.filter((l) => l.includes('"fx.reprice.catalogCount"') && l.includes("{n}")).length, 2);
    assert.equal(i18n.filter((l) => l.includes('"fx.reprice.done"') && l.includes("{c}")).length, 2);
  });
});
