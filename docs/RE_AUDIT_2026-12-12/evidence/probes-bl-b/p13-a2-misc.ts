// AM-48: alert dismissal recurrence, attachment MIME (svg / empty), supplier price history recorded-by on PI
import "@/lib/test-support/install-local-storage";
import { validateItemDocumentFile } from "@/lib/item-documents-store";
import * as SA from "@/lib/smart-alerts";
import * as S from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
const file = (name: string, type: string) => ({ name, type, size: 100 }) as any as File;
for (const [n, t] of [["evil.svg", "image/svg+xml"], ["payload.exe", ""], ["x.html", "image/x-anything"], ["ok.pdf", "application/pdf"]]) console.log(`attachment ${n} (${t || "empty MIME"}):`, JSON.stringify(validateItemDocumentFile(file(n, t))));
__resetItemsStoreForTests(); __resetWarehousesStoreForTests(INITIAL_WAREHOUSES); S.__resetInventoryStockStoreForTests();
const lowKey = () => SA.listSmartAlertFeed({ includeDismissed: true }).find((a) => a.key.startsWith("low_stock:item-001"));
const k = lowKey(); console.log("low-stock alert for item-001 (no stock):", k?.key, k?.disposition);
if (k) {
  SA.dismissSmartAlert(k.key);
  S.receiveStock({ warehouseId: "wh-main", itemId: "item-001", qty: 1000 });
  console.log("after restock, alert present:", Boolean(lowKey()));
  S.issueStock({ warehouseId: "wh-main", itemId: "item-001", qty: 1000 });
  const again = SA.listSmartAlertFeed().find((a) => a.key.startsWith("low_stock:item-001"));
  console.log("stock runs out again (new episode): visible in default feed?", Boolean(again), "disposition", lowKey()?.disposition);
}
