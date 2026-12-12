// bl-a P60 (Annex 02, NOT in approved denominator): price-change approvals, cost visibility, containers.
import "@/lib/test-support/install-local-storage";
import { check, info, tryCode, summary } from "./hh";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { __resetPriceListsStoreForTests, createPriceList, setPriceListItemPrice, savePriceListLine, getPriceListById } from "@/lib/price-lists-store";
import { __resetPriceHistoryStoreForTests } from "@/lib/price-history-store";
import * as AP from "@/lib/approvals-store";
import * as BP from "@/lib/bulk-price-updates-store";
import * as AR from "@/lib/automatic-repricing-store";
import { EMPTY_SCOPE } from "@/lib/bulk-price-updates-overview";
import { reportDelayedShipments } from "@/lib/container-ops";

const fxRow = (rate: number, d: string, id: string) => ({ id, egpPerUsd: rate, effectiveDate: d, source: "manual" as const, notes: "", createdAt: d + "T00:00:00Z", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" });
localStorage.clear();
__resetItemsStoreForTests([]); __resetPriceListsStoreForTests([]); __resetPriceHistoryStoreForTests([]); AP.__resetApprovalsStoreForTests(); BP.__resetBulkPriceUpdatesStoreForTests([]); AR.__resetAutomaticRepricingStoreForTests([]);
__resetExchangeRatesStoreForTests([fxRow(50, "2026-01-01", "fx-50")]);
const A = createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-AP1", nameEn: "a", nameAr: "a", manufacturer: "m", countryCode: "EG", costUsd: "10", sellUsd: "20", status: "active" }).id;
const pl = createPriceList({ code: "PL-A", nameEn: "A", nameAr: "A", currency: "USD", status: "active" } as any);
setPriceListItemPrice(pl.id, A, 100, "USD", "2026-01-01", null);
AP.createAnnexExampleRules();
const rule = AP.listApprovalRules().find((r) => r.operationType === "selling_price_change");
info("APW", "selling_price_change rule threshold", rule?.threshold);
const res = savePriceListLine({ listId: pl.id, itemId: A, price: 150, currency: "USD", effectiveFrom: "2026-01-01", effectiveTo: null, reason: "supplier increase" } as any);
check("TA2-APW (price)", "manual +50% price change held for approval", "pending", (res as any).kind === "applied" ? "applied" : "pending");
check("TA2-APW (price)", "price unchanged while pending", 100, getPriceListById(pl.id)!.items.find((i) => i.itemId === A)!.price);
const req = AP.listApprovalRequests().find((r) => r.operationType === "selling_price_change");
const self = tryCode(() => AP.approveRequest(req!.id));
check("TA2-APW (SoD)", "requester cannot approve own price change", "throw:*", self);
// bulk bypass: +50% via bulk job on another line
const B = createItem({ ...EMPTY_ITEM_FORM, itemCode: "ITM-AP2", nameEn: "b", nameAr: "b", manufacturer: "m", countryCode: "EG", costUsd: "10", sellUsd: "20", status: "active" }).id;
setPriceListItemPrice(pl.id, B, 100, "USD", "2026-01-01", null);
const job = BP.createBulkPriceUpdateJob({ priceListId: pl.id, mode: "percent", direction: "raise", magnitude: 50, currency: "USD", rounding: "none", scope: { ...EMPTY_SCOPE, kind: "items", itemIds: [B] }, exclusions: { itemIds: [], honorItemFlag: true, skipInactive: false }, reason: "x" });
BP.applyBulkPriceUpdate(job.id);
check("TA2-APW (price, DEC-TA2-APW-OPS)", "bulk +50% subject to same price-change approval", 100, getPriceListById(pl.id)!.items.find((i) => i.itemId === B)!.price);
// containers: delayed list
info("TA2-CSM", "delayed shipments fn returns", reportDelayedShipments("2099-01-01").length);
summary();
