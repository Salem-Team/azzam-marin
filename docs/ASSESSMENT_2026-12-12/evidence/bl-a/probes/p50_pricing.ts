// bl-a P50: multi-currency pricing, FX screen, auto reprice, bulk updates, price history (TA-27..31, AUD-PRC).
import "@/lib/test-support/install-local-storage";
import { check, info, tryCode, summary } from "./hh";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem, updateItem, itemToFormValues, getItemById, syncCatalogSellEgpFromApprovedFx } from "@/lib/items-store";
import { __resetExchangeRatesStoreForTests, addExchangeRate, getLatestExchangeRate, listExchangeRates, updateExchangeRate } from "@/lib/exchange-rates-store";
import { __resetPriceListsStoreForTests, createPriceList, setPriceListItemPrice, getPriceListById } from "@/lib/price-lists-store";
import { __resetPriceHistoryStoreForTests, listPriceHistory } from "@/lib/price-history-store";
import * as AR from "@/lib/automatic-repricing-store";
import * as BP from "@/lib/bulk-price-updates-store";
import { EMPTY_SCOPE } from "@/lib/bulk-price-updates-overview";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";

const today = new Date().toISOString().slice(0, 10);
const fxRow = (rate: number, d: string, id: string) => ({ id, egpPerUsd: rate, effectiveDate: d, source: "manual" as const, notes: "", createdAt: d + "T00:00:00Z", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" });
localStorage.clear(); __resetClientActivityStoreForTests();
__resetItemsStoreForTests([]); __resetPriceListsStoreForTests([]); __resetPriceHistoryStoreForTests([]); AR.__resetAutomaticRepricingStoreForTests([]); BP.__resetBulkPriceUpdatesStoreForTests([]);
__resetExchangeRatesStoreForTests([fxRow(50, "2026-01-01", "fx-50")]);
const mk = (code: string, o: any) => createItem({ ...EMPTY_ITEM_FORM, itemCode: code, nameEn: code, nameAr: code, countryCode: "EG", unitOfMeasure: "PCS", minStock: "0", status: "active", ...o }).id;
const A = mk("ITM-PA", { manufacturer: "Yanmar", mainCategory: "filters", itemType: "spare_part", costUsd: "100", sellUsd: "140", sellEgp: "7000", targetMarginPct: "40", exchangeRate: "50" });
const B = mk("ITM-PB", { manufacturer: "Volvo", mainCategory: "filters", itemType: "spare_part", costUsd: "50", sellUsd: "80", sellEgp: "4000", targetMarginPct: "60", exchangeRate: "50" });
const C = mk("ITM-PC", { manufacturer: "Yanmar", mainCategory: "engines", itemType: "marine_engine", costUsd: "1000", sellUsd: "1300", sellEgp: "65000", targetMarginPct: "30", exchangeRate: "50", excludeFromFxReprice: true });
const Z = mk("ITM-PZ", { manufacturer: "Volvo", mainCategory: "filters", itemType: "spare_part", costEgp: "2000", sellEgp: "3000" }); // EGP cost only
const usd = createPriceList({ code: "PL-USD", nameEn: "USD", nameAr: "USD", currency: "USD", status: "active" } as any);
const egp = createPriceList({ code: "PL-EGP", nameEn: "EGP", nameAr: "EGP", currency: "EGP", status: "active" } as any);
for (const [id, p] of [[A, 140], [B, 80], [C, 1300], [Z, 60]] as const) setPriceListItemPrice(usd.id, id, p, "USD", "2026-01-01", null);
for (const [id, p] of [[A, 7000], [B, 4000], [C, 65000], [Z, 3000]] as const) setPriceListItemPrice(egp.id, id, p, "EGP", "2026-01-01", null);
const hist0 = listPriceHistory().length;

// --- TA-28 FX screen ---
const rec = addExchangeRate({ egpPerUsd: "52", effectiveDate: today, notes: "CBE" } as any);
check("TA-28-02", "current approved rate = 52", 52, getLatestExchangeRate()?.egpPerUsd);
check("TA-28-04", "rate stamped with user + ISO datetime", [true, true], [!!rec.createdByUserId && !!rec.createdByNameEn, /T\d\d:\d\d/.test(rec.createdAt)]);
check("TA-28-05", "previous rate kept in history", [52, 50], listExchangeRates().map((r) => r.egpPerUsd));
check("TA-28-03", "invalid rate 0 refused", "throw:invalid-rate", tryCode(() => addExchangeRate({ egpPerUsd: "0", effectiveDate: today, notes: "" } as any)));
check("TA-28-03", "impossible date 2026-13-45 refused", "throw:*", tryCode(() => addExchangeRate({ egpPerUsd: "53", effectiveDate: "2026-13-45", notes: "" } as any)));
check("TA-28-05", "used rate value cannot be rewritten (valueLocked)", "throw:rate-locked", tryCode(() => updateExchangeRate("fx-50", { egpPerUsd: "49", effectiveDate: "2026-01-01", notes: "" } as any, { valueLocked: true })));
const fut = tryCode(() => addExchangeRate({ egpPerUsd: "60", effectiveDate: "2099-01-01", notes: "" } as any));
check("TA-28-02", "future-dated rate does not become current", 52, getLatestExchangeRate()?.egpPerUsd);
info("TA-28", "future add", fut);

// --- TA-29 / TA-28-06/07: fx_linked EGP reprice on FX 52 ---
const fxRule = AR.createAutoRepriceRule({ nameEn: "FX EGP", nameAr: "FX", priceListId: egp.id, ruleType: "fx_linked", currency: "EGP", marginPct: "", rounding: "none", minChangePct: "0", active: true, notes: "" } as any);
const prev = AR.previewAutoRepriceDetailed(fxRule.id);
const pl = (id: string) => prev.lines.find((l) => l.itemId === id);
// hand: A 140*52 = 7280 ; B 80*52 = 4160 ; C excluded (flag) ; Z sellUsd 0 -> 0? (should skip)
check("TA-29-02/TA-27-10", "preview EGP A=7280, B=4160", [7280, 4160], [pl(A)?.proposedPrice, pl(B)?.proposedPrice]);
check("TA-30-07/AUD-PRC-02", "FX-protected item C skipped by fx_linked", "excluded", prev.skipped.find((s) => s.itemId === C)?.reason);
info("TA-29-02", "Z (no USD sell) handling", pl(Z) ?? prev.skipped.find((s) => s.itemId === Z));
check("TA-29-02", "item with no USD sell is not repriced to 0", true, (pl(Z)?.proposedPrice ?? 1) !== 0);
check("TA-29-06", "preview does not mutate list", 7000, getPriceListById(egp.id)!.items.find((i) => i.itemId === A)!.price);
const applied = AR.applyAutoReprice(fxRule.id, { itemIds: [A] });
check("TA-29-05", "apply only selected item A", [7280, 4000], [getPriceListById(egp.id)!.items.find((i) => i.itemId === A)!.price, getPriceListById(egp.id)!.items.find((i) => i.itemId === B)!.price]);
check("TA-29-03", "USD sell untouched", 140, getItemById(A)!.sellUsd);
const hA = listPriceHistory().find((h) => h.itemId === A && h.source === "auto_reprice")!;
check("TA-28-06/TA-31-02d,e", "history old FX 50 -> new FX 52 on auto reprice", [50, 52], [hA?.previousFxEgpPerUsd, hA?.newFxEgpPerUsd]);
check("TA-31-02a-c", "history old 7000 new 7280", [7000, 7280], [hA?.previousPrice, hA?.newPrice]);
check("TA-31-03b/TA-31-04b", "history user + source auto_reprice + reason", [true, "auto_reprice", true], [!!hA?.userId, hA?.source, !!hA?.reason]);
check("TA-27-10", "catalog sellEgp synced A = 140*52 = 7280; exchangeRate 52", [7280, 52], [getItemById(A)!.sellEgp, getItemById(A)!.exchangeRate]);
check("TA-27-09", "FX source on synced catalog row is not 'manual'", "not-manual", getItemById(A)!.exchangeRateSource === "manual" ? "manual" : "not-manual");
const h1 = listPriceHistory().length; AR.applyAutoReprice(fxRule.id, { itemIds: [A] }); const h2 = listPriceHistory().length;
check("AUD-PRC-01", "re-applying same reprice adds no history and no price change", [h1, 7280], [h2, getPriceListById(egp.id)!.items.find((i) => i.itemId === A)!.price]);
// NEW: apply fx_linked without itemIds (the FX-confirmation dialog path) on EGP-only item Z
AR.applyAutoReprice(fxRule.id);
check("NEW-BLA-01", "FX-confirmation path (apply all 'change' lines) does not write EGP price 0 for EGP-only item Z", 3000, getPriceListById(egp.id)!.items.find((i) => i.itemId === Z)!.price);
setPriceListItemPrice(egp.id, Z, 3000, "EGP", "2026-01-01", null);
syncCatalogSellEgpFromApprovedFx({ egpPerUsd: 52 }); // what the FX-confirmation dialog calls for all items
check("NEW-BLA-01b", "catalog FX sync keeps EGP-only item Z sellEgp 3000 (no USD sell)", 3000, getItemById(Z)!.sellEgp);
// --- TA-29-04 / TA-27-11 margin per item ---
const mRule = AR.createAutoRepriceRule({ nameEn: "Margin", nameAr: "M", priceListId: egp.id, ruleType: "margin_on_cost", currency: "EGP", marginPct: "45", marginSource: "item", rounding: "none", minChangePct: "0", active: true, notes: "" } as any);
const mp = AR.previewAutoRepriceDetailed(mRule.id);
// hand: A cost 100 USD*52*1.40 = 7280 ; B 50*52*1.60 = 4160 ; Z costEgp 2000 * 1.45 (no item margin) = 2900
check("TA-27-11/TA-29-04", "item margin used: A 7280, B 4160, Z 2900", [7280, 4160, 2900], [mp.lines.find((l) => l.itemId === A)?.proposedPrice, mp.lines.find((l) => l.itemId === B)?.proposedPrice, mp.lines.find((l) => l.itemId === Z)?.proposedPrice]);
check("TA-30-06/AUD-PRC-02", "item protected from automatic update (C) skipped by margin rule", true, mp.skipped.some((s) => s.itemId === C) || !mp.lines.some((l) => l.itemId === C));
// zero cost USD rule
const uRule = AR.createAutoRepriceRule({ nameEn: "MU", nameAr: "MU", priceListId: usd.id, ruleType: "margin_on_cost", currency: "USD", marginPct: "45", rounding: "none", minChangePct: "0", active: true, notes: "" } as any);
check("NEW-B01", "USD margin rule skips EGP-cost-only item Z (no 0 price)", "missing_cost", AR.previewAutoRepriceDetailed(uRule.id).skipped.find((s) => s.itemId === Z)?.reason);

// --- TA-30 bulk ---
const cfg = (o: any) => ({ priceListId: usd.id, mode: "percent", direction: "raise", magnitude: 10, currency: "USD", rounding: "none", scope: { ...EMPTY_SCOPE }, exclusions: { itemIds: [], honorItemFlag: true, skipInactive: false }, reason: "Q3 increase", ...o });
const jCat = BP.createBulkPriceUpdateJob(cfg({ scope: { ...EMPTY_SCOPE, kind: "category", categories: ["filters"] } }));
check("TA-30-03", "category=filters raises A,B,Z: 154, 88, 66", [[A, 154], [B, 88], [Z, 66]].map(([i, p]) => [i, p]), jCat.previewLines.map((l) => [l.itemId, l.newPrice]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))));
BP.cancelBulkPriceUpdate(jCat.id);
const jBr = BP.createBulkPriceUpdateJob(cfg({ direction: "lower", magnitude: 5, scope: { ...EMPTY_SCOPE, kind: "brand", brands: ["yanmar"] }, exclusions: { itemIds: [], honorItemFlag: false, skipInactive: false } }));
check("TA-30-04/AUD-PRC-03", "brand=Yanmar lower 5%: A 133, C 1235", [[A, 133], [C, 1235]], jBr.previewLines.map((l) => [l.itemId, l.newPrice]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))));
BP.cancelBulkPriceUpdate(jBr.id);
const jTy = BP.createBulkPriceUpdateJob(cfg({ scope: { ...EMPTY_SCOPE, kind: "item_type", itemTypes: ["marine_engine"] }, exclusions: { itemIds: [], honorItemFlag: false, skipInactive: false } }));
check("AUD-PRC-08", "product type marine_engine: only C 1430", [[C, 1430]], jTy.previewLines.map((l) => [l.itemId, l.newPrice]));
BP.cancelBulkPriceUpdate(jTy.id);
check("AUD-PRC-07", "selected items scope with empty selection refused", "throw:incomplete-scope", tryCode(() => BP.createBulkPriceUpdateJob(cfg({ scope: { ...EMPTY_SCOPE, kind: "items", itemIds: [] } }))));
const jSel = BP.createBulkPriceUpdateJob(cfg({ scope: { ...EMPTY_SCOPE, kind: "items", itemIds: [A, B] }, exclusions: { itemIds: [B], honorItemFlag: true, skipInactive: false } }));
check("AUD-PRC-07/TA-30-05", "selected A,B with B manually excluded: only A 154; B reason manual", [[[A, 154]], "manual"], [jSel.previewLines.map((l) => [l.itemId, l.newPrice]), jSel.excludedLines.find((x) => x.itemId === B)?.reason]);
check("AUD-PRC-04", "invalid % (0 / lower 100) refused", ["throw:invalid-value", "throw:invalid-value"], [tryCode(() => BP.createBulkPriceUpdateJob(cfg({ magnitude: 0 }))), tryCode(() => BP.createBulkPriceUpdateJob(cfg({ direction: "lower", magnitude: 100 })))]);
const jAll = BP.createBulkPriceUpdateJob(cfg({}));
check("TA-30-07", "bulk honours item flag: C excluded 'flagged'", "flagged", jAll.excludedLines.find((x) => x.itemId === C)?.reason);
// stale preview then apply
setPriceListItemPrice(usd.id, B, 100, "USD", "2026-01-01", null);
check("AUD-PRC-05", "apply of a stale preview refused", "throw:stale-preview", tryCode(() => BP.applyBulkPriceUpdate(jAll.id)));
const fresh = BP.refreshBulkPriceUpdateJob(jAll.id);
BP.applyBulkPriceUpdate(fresh.id);
check("AUD-PRC-06/TA-30-02", "after refresh+apply: A 154, B 110 (from 100), Z 66, C unchanged 1300", [154, 110, 66, 1300], [A, B, Z, C].map((i) => getPriceListById(usd.id)!.items.find((x) => x.itemId === i)!.price));
check("AUD-PRC-06", "second apply refused", "throw:already-applied", tryCode(() => BP.applyBulkPriceUpdate(fresh.id)));
const hb = listPriceHistory().filter((h) => h.source === "bulk_update");
check("TA-31-04b/TA-31-03c", "bulk history rows 3, source bulk_update, reason in summary", [3, true], [hb.length, hb.every((h) => h.summaryEn.includes("Q3 increase"))]);
info("TA-31-02c", "history % change field present?", Object.keys(hb[0] ?? {}));

// --- TA-31 catalog item history (manual edit) ---
const before = getItemById(B)!;
updateItem(B, { ...itemToFormValues(before), sellUsd: "90" });
const ih = getItemById(B)!.priceHistory?.[0] as any;
check("TA-31-01", "manual catalog price edit appears in the central price history", true, listPriceHistory().some((h) => h.itemId === B && h.newPrice === 90));
check("TA-31-03a/b", "catalog item history has time + user", [true, true], [/T\d\d:/.test(ih?.at ?? ""), !!(ih?.userId ?? ih?.user)]);
check("TA-31-02a", "catalog item history keeps old price", true, ih && ("previousSellUsd" in ih || "oldSellUsd" in ih));
for (let i = 0; i < 60; i++) syncCatalogSellEgpFromApprovedFx({ egpPerUsd: 50 + i * 0.01, itemIds: [B] });
check("TA-31-01/AM-47", "catalog item history not truncated (61 changes kept)", true, (getItemById(B)!.priceHistory?.length ?? 0) > 50);
info("final", "history rows added", listPriceHistory().length - hist0);
summary();
