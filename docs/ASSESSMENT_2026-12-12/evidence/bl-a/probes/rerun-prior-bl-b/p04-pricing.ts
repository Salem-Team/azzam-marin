// AM-06, AM-19 (price history FX), AM-20 (bulk/auto repricing), AM-47 (item price history cap/source)
import "@/lib/test-support/install-local-storage";
import * as AR from "@/lib/automatic-repricing-store";
import * as BP from "@/lib/bulk-price-updates-store";
import { __resetExchangeRatesStoreForTests, addExchangeRate, getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { __resetItemsStoreForTests, getItemById, listItems, syncCatalogSellEgpFromApprovedFx, updateItem, itemToFormValues } from "@/lib/items-store";
import { __resetPriceHistoryStoreForTests, listPriceHistory } from "@/lib/price-history-store";
import { __resetPriceListsStoreForTests, getPriceListById, setPriceListItemPrice } from "@/lib/price-lists-store";
const fxRow = (rate: number, d: string) => ({ id: "fx-" + d, egpPerUsd: rate, effectiveDate: d, source: "manual" as const, notes: "", createdAt: d + "T00:00:00Z", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" });
__resetPriceHistoryStoreForTests([]); __resetPriceListsStoreForTests(); BP.__resetBulkPriceUpdatesStoreForTests([]); __resetItemsStoreForTests();
__resetExchangeRatesStoreForTests([fxRow(48.5, "2026-01-01")]);
const rule = (o: any) => ({ id: "r1", nameEn: "r", nameAr: "r", priceListId: "pl-002", ruleType: "margin_on_cost", marginPct: 45, currency: "EGP", active: true, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", ...o });
const eng = getItemById("item-eng-001")!;
console.log("engine costUsd", eng.costUsd, "costEgp", eng.costEgp, "targetMargin", eng.targetMarginPct);
setPriceListItemPrice("pl-002", "item-eng-001", 900000, "EGP", "2026-01-01", null);
AR.__resetAutomaticRepricingStoreForTests([rule({})]);
const l = AR.dryRunAutoReprice("r1", { itemIds: ["item-eng-001"] })[0];
console.log("AM-06 EGP margin engine: expected", Math.round(eng.costUsd * 48.5 * 1.45 * 100) / 100, "actual", l?.proposedPrice);
// zero-cost: item with costUsd 0 and costEgp null in a USD margin rule
const zero = listItems().find((i) => !(i.costUsd > 0) && i.costEgp == null) ?? listItems().find((i) => !(i.costUsd > 0));
console.log("zero-cost candidate:", zero?.id, zero?.costUsd, zero?.costEgp);
if (zero) {
  setPriceListItemPrice("pl-001", zero.id, 77, "USD", "2026-01-01", null);
  AR.__resetAutomaticRepricingStoreForTests([rule({ id: "r2", priceListId: "pl-001", currency: "USD" })]);
  try { const z = AR.dryRunAutoReprice("r2", { itemIds: [zero.id] }); console.log("NEW? USD margin on zero/absent USD cost proposes:", z.map((x) => `${x.previousPrice}->${x.proposedPrice}`)); } catch (e: any) { console.log("zero-cost refused", e.code); }
}
// item target margin honoured?
const withTarget = listItems().find((i) => i.targetMarginPct > 0 && i.costUsd > 0 && i.targetMarginPct !== 45)!;
setPriceListItemPrice("pl-001", withTarget.id, 1, "USD", "2026-01-01", null);
AR.__resetAutomaticRepricingStoreForTests([rule({ id: "r3", priceListId: "pl-001", currency: "USD" })]);
const t = AR.dryRunAutoReprice("r3", { itemIds: [withTarget.id] })[0];
console.log(`AM-20 target margin: item ${withTarget.itemCode} target ${withTarget.targetMarginPct}% cost ${withTarget.costUsd} -> proposed ${t?.proposedPrice} (rule 45% => ${Math.round(withTarget.costUsd * 1.45 * 100) / 100})`);
// blank margin => 0
AR.__resetAutomaticRepricingStoreForTests([rule({ id: "r4", priceListId: "pl-001", currency: "USD" })]);
let upd: any = {marginPct:"REFUSED"}; try { upd = AR.updateAutoRepriceRule("r4", { marginPct: "" as any }); } catch (e: any) { console.log("blank margin refused", e.message); }
console.log("AM-20 blank margin stored as:", upd.marginPct, "(expected rejection, not 45 kept / 0)");
// bulk: empty item filter
const nAll = getPriceListById("pl-001")!.items.filter((i) => i.currency === "USD").length;
const job = BP.previewBulkPriceUpdate({ priceListId: "pl-001", mode: "percent", value: 10, itemIds: [] });
console.log(`AM-20 bulk with empty selection [] -> ${job.previewLines.length} lines (list has ${nAll}); expected error`);
// bulk: stale preview applied
const j2 = BP.previewBulkPriceUpdate({ priceListId: "pl-001", mode: "percent", value: 10, itemIds: ["item-001"] });
setPriceListItemPrice("pl-001", "item-001", 100, "USD", "2026-01-01", null);
try { BP.applyBulkPriceUpdate(j2.id); } catch (e: any) { console.log("stale apply refused", e.code); }
console.log("AM-20 stale preview: price changed to 100 after preview; +10% applied =>", getPriceListById("pl-001")!.items.find((i) => i.itemId === "item-001")!.price, "(expected 110)");
// AM-19 price history previous FX
__resetExchangeRatesStoreForTests([fxRow(48.5, "2026-01-01")]);
setPriceListItemPrice("pl-002", "item-eng-001", 1, "EGP", "2026-01-01", null);
addExchangeRate({ egpPerUsd: "52", effectiveDate: "2026-02-01", notes: "" } as any);
setPriceListItemPrice("pl-002", "item-eng-001", 2, "EGP", "2026-01-01", null);
const h = listPriceHistory()[0]!;
console.log("AM-19 price history after FX 48.5->52: previousFx", h.previousFxEgpPerUsd, "newFx", h.newFxEgpPerUsd, "(expected 48.5 vs 52 if FX-driven; manual edit both = current is debatable)");
// future-dated rate: auto reprice uses today's rate, catalog sync uses entered rate
const fut = addExchangeRate({ egpPerUsd: "60", effectiveDate: "2099-01-01", notes: "" } as any);
console.log("future-dated 60 added; getLatestExchangeRate() today =", getLatestExchangeRate()?.egpPerUsd, "; UI confirmReprice passes pendingRate =", fut.egpPerUsd, "to syncCatalogSellEgpFromApprovedFx");
syncCatalogSellEgpFromApprovedFx({ egpPerUsd: fut.egpPerUsd });
const e2 = getItemById("item-eng-001")!;
console.log("  catalog sellEgp", e2.sellEgp, "= sellUsd", e2.sellUsd, "x 60 (future rate applied today); priceHistory[0].exchangeRateSource =", e2.priceHistory?.[0]?.exchangeRateSource);
// AM-47 cap
for (let i = 0; i < 60; i++) syncCatalogSellEgpFromApprovedFx({ egpPerUsd: 50 + i * 0.01, itemIds: ["item-001"] });
console.log("AM-47 item-001 priceHistory length after 60 FX syncs:", getItemById("item-001")!.priceHistory?.length, "(cap 50 => truncation)");
