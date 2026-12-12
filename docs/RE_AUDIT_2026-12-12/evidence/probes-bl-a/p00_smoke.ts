import { setup, check, summary } from "./h";
import { getStockQty } from "@/lib/inventory-stock-store";
import { getCashboxById } from "@/lib/cashboxes-store";
const c = setup({ cashUsd: 1000 });
check("SMOKE", "stock A", 100, getStockQty(c.wh, c.itemA));
check("SMOKE", "cash USD", 1000, getCashboxById("cb-main")!.balance);
summary();
