// AM-05 / AM-19 / AM-28 / AM-62: inventory valuation incl. USD-only items; dashboard vs hub; missing FX.
import "@/lib/test-support/install-local-storage";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import * as S from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { buildInventoryHubReport, readInventoryData } from "@/lib/inventory-reports-hub";
import { buildInventoryValueReport } from "@/lib/inventory-reports";
import { listItems } from "@/lib/items-store";
import { listWarehouses } from "@/lib/warehouses-store";

const fx = (rate: number | null) => __resetExchangeRatesStoreForTests(rate == null ? [] : [{ id: "fx-t", egpPerUsd: rate, effectiveDate: "2020-01-01", source: "manual", notes: "", createdAt: "2020-01-01T00:00:00Z", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" }]);
const f = (o: any) => ({ ...EMPTY_ITEM_FORM, nameEn: "x", nameAr: "x", itemType: "spare_part", mainCategory: "oils_supplies", manufacturer: "T", countryCode: "EG", countryOfOrigin: "Egypt", unitOfMeasure: "pcs", minStock: "0", status: "active", ...o });
__resetItemsStoreForTests([]); __resetWarehousesStoreForTests(INITIAL_WAREHOUSES); S.__resetInventoryStockStoreForTests();
const eng = createItem(f({ itemCode: "ITM-ENG1", costUsd: "18500", sellUsd: "25000" }));           // USD-only cost
const oil = createItem(f({ itemCode: "ITM-OIL1", costEgp: "500", sellEgp: "800" }));              // EGP-only cost
const both = createItem(f({ itemCode: "ITM-BOTH", costUsd: "10", costEgp: "480", sellEgp: "900" })); // both
console.log("created costs:", listItems().map((i) => `${i.itemCode} usd=${i.costUsd} egp=${i.costEgp}`).join(" | "));
S.receiveStock({ warehouseId: "wh-main", itemId: eng.id, qty: 2 });
S.receiveStock({ warehouseId: "wh-main", itemId: oil.id, qty: 10 });
S.receiveStock({ warehouseId: "wh-main", itemId: both.id, qty: 4 });
for (const rate of [50, null]) {
  fx(rate);
  const kpi = buildDashboardKpis().find((k) => k.id === "inventory-value")!;
  const egpPer = rate ?? NaN;
  const expectedEgp = 2 * 18500 * egpPer + 10 * 500 + 4 * 480;
  const hub = buildInventoryHubReport({ from: "2020-01-01", to: "2099-12-31", currency: "EGP" }, undefined, readInventoryData());
  const rep = buildInventoryValueReport(S.listStockBalances(), listWarehouses(), listItems()).summary;
  console.log(`\nFX=${rate}: expected EGP value=${expectedEgp} | dashboard KPI=${kpi.value} | hub EGP value=${hub.totals.value} (fxMissing=${hub.totals.fxMissingLines}) | legacy report EGP=${rep.totalValueEgp} USD=${rep.totalValueUsd}`);
}
// Case: all items USD-only and no FX → does dashboard show USD number as EGP?
__resetItemsStoreForTests([]); S.__resetInventoryStockStoreForTests();
const e2 = createItem(f({ itemCode: "ITM-ENG2", costUsd: "1000" }));
S.receiveStock({ warehouseId: "wh-main", itemId: e2.id, qty: 3 });
fx(null);
console.log("\nUSD-only stock 3x1000 USD, no FX rate: dashboard inventory KPI (labelled EGP) =", buildDashboardKpis().find((k) => k.id === "inventory-value")!.value, "(expected null/unavailable, not 3000)");
