// AM-37: shortage counts across dashboard KPI, /low-stock hub, inventory hub
import "@/lib/test-support/install-local-storage";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import * as S from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests, createItem, listItems } from "@/lib/items-store";
import { __resetWarehousesStoreForTests, listWarehouses } from "@/lib/warehouses-store";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { buildLowStockHub } from "@/lib/inventory/low-stock-hub";
import { buildInventoryHubReport, readInventoryData } from "@/lib/inventory-reports-hub";
__resetItemsStoreForTests([]); __resetWarehousesStoreForTests(INITIAL_WAREHOUSES); S.__resetInventoryStockStoreForTests();
const f = (o: any) => ({ ...EMPTY_ITEM_FORM, nameEn: "x", nameAr: "x", itemType: "spare_part", mainCategory: "oils_supplies", manufacturer: "T", countryCode: "EG", countryOfOrigin: "Egypt", unitOfMeasure: "pcs", costUsd: "1", status: "active", ...o });
const split = createItem(f({ itemCode: "ITM-SPLIT", minStock: "10" }));   // 8 + 8 across two warehouses
const atMin = createItem(f({ itemCode: "ITM-ATMIN", minStock: "5" }));    // exactly 5
const zeroMin = createItem(f({ itemCode: "ITM-ZMIN", minStock: "0" }));   // qty 0 with balance row
S.receiveStock({ warehouseId: "wh-main", itemId: split.id, qty: 8 });
S.receiveStock({ warehouseId: "wh-new-parts", itemId: split.id, qty: 8 });
S.receiveStock({ warehouseId: "wh-main", itemId: atMin.id, qty: 5 });
S.receiveStock({ warehouseId: "wh-main", itemId: zeroMin.id, qty: 2 }); S.issueStock({ warehouseId: "wh-main", itemId: zeroMin.id, qty: 2 });
const kpi = buildDashboardKpis().find((k) => k.id === "shortages")!;
const t = new Date().toISOString().slice(0, 10);
const ls = buildLowStockHub({ balances: S.listStockBalances(), warehouses: listWarehouses(), items: listItems(), movements: S.listStockMovements(), period: { from: t, to: t } });
const hub = buildInventoryHubReport({ from: t, to: t, currency: "USD" }, undefined, readInventoryData());
console.log("dashboard shortages KPI:", kpi.value, "| basis:", kpi.basisEn);
console.log("/low-stock hub lines:", ls.totals.lines, "items:", ls.totals.items, "rows:", ls.rows.map((r) => `${r.itemCode}@${r.warehouseCode}:${r.qty}/${r.minStock}`).join(", "));
console.log("inventory hub lowCount:", hub.totals.lowCount, "outCount:", hub.totals.outCount, "health:", JSON.stringify(hub.totals.health));
