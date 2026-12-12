// NEW: margin_on_cost reprice on an item with no cost proposes and applies price 0.
import "@/lib/test-support/install-local-storage";
import * as AR from "@/lib/automatic-repricing-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { __resetItemsStoreForTests, createItem, getItemById } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetPriceHistoryStoreForTests } from "@/lib/price-history-store";
import { __resetPriceListsStoreForTests, getPriceListById, setPriceListItemPrice } from "@/lib/price-lists-store";
__resetPriceHistoryStoreForTests([]); __resetPriceListsStoreForTests(); __resetItemsStoreForTests();
__resetExchangeRatesStoreForTests([{ id: "fx", egpPerUsd: 50, effectiveDate: "2026-01-01", source: "manual", notes: "", createdAt: "x", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" }]);
const f = (o: any) => ({ ...EMPTY_ITEM_FORM, nameEn: "x", nameAr: "x", itemType: "spare_part", mainCategory: "oils_supplies", manufacturer: "T", countryCode: "EG", countryOfOrigin: "Egypt", unitOfMeasure: "pcs", status: "active", ...o });
const egpOnly = createItem(f({ itemCode: "ITM-EGPONLY", costEgp: "500", sellEgp: "800", sellUsd: "20" }));
const noCost = createItem(f({ itemCode: "ITM-NOCOST", sellEgp: "800", sellUsd: "20" }));
console.log("egpOnly costUsd", getItemById(egpOnly.id)!.costUsd, "costEgp", getItemById(egpOnly.id)!.costEgp, "| noCost costUsd", getItemById(noCost.id)!.costUsd, "costEgp", getItemById(noCost.id)!.costEgp);
setPriceListItemPrice("pl-001", egpOnly.id, 20, "USD", "2026-01-01", null);
setPriceListItemPrice("pl-002", noCost.id, 800, "EGP", "2026-01-01", null);
const base = { nameEn: "r", nameAr: "r", ruleType: "margin_on_cost", marginPct: 45, active: true, createdAt: "x", updatedAt: "x" };
AR.__resetAutomaticRepricingStoreForTests([{ ...base, id: "usd", priceListId: "pl-001", currency: "USD" } as any, { ...base, id: "egp", priceListId: "pl-002", currency: "EGP" } as any]);
for (const [rid, iid, list] of [["usd", egpOnly.id, "pl-001"], ["egp", noCost.id, "pl-002"]] as const) {
  try {
    const p = AR.applyAutoReprice(rid, { itemIds: [iid] });
    console.log(`${rid} rule on ${iid}: preview ${p.map((x) => `${x.previousPrice}->${x.proposedPrice} (${x.reasonEn})`)}; list price now`, getPriceListById(list)!.items.find((i) => i.itemId === iid)!.price);
  } catch (e: any) { console.log(rid, "refused", e.code ?? e.message); }
}
