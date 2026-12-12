// J4 Warehouse transfer -> dispatch -> receiving -> source/destination balances
// UI trace: stock-transfers/page.tsx -> StockTransfersHub -> TransferFormDialog (transfer-form-dialog.tsx:212 transferStockBatch).
// Hub/report: lib/inventory/stock-transfers-hub.ts buildTransferDocuments/buildTransfersHub; inventory-reports.ts buildTransferReport;
//             inventory-reports-hub.ts buildInventoryHubReport.
import { setDay } from "./setup";
import { check, expectThrow, info, report } from "./lib";
import { fx, warehouse, item, customer } from "./common";
import { receiveStock, transferStockBatch, getStockQty, sumStockQtyForItem, listStockMovements, listStockBalances } from "@/lib/inventory-stock-store";
import { setWarehouseStatus, listWarehouses } from "@/lib/warehouses-store";
import { listItems, updateItem, getItemById } from "@/lib/items-store";
import { buildTransferDocuments, buildTransfersHub } from "@/lib/inventory/stock-transfers-hub";
import { buildTransferReport, buildInventoryValueReport } from "@/lib/inventory-reports";
import { buildInventoryHubReport } from "@/lib/inventory-reports-hub";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";

setDay("2026-11-01");
fx(50, "2026-11-01");
const WA = warehouse("WH-J4A");
const WB = warehouse("WH-J4B");
const WC = warehouse("WH-J4C");
const J = item("ITM-J4-J", 10, 25);
const K = item("ITM-J4-K", 40, 90);
const C = customer("CUS-J4");
receiveStock({ warehouseId: WA.id, itemId: J.id, qty: 50, reason: "s", type: "receipt", operationId: "j4-r1" });
receiveStock({ warehouseId: WA.id, itemId: K.id, qty: 10, reason: "s", type: "receipt", operationId: "j4-r2" });
const valBefore = buildInventoryValueReport(listStockBalances(), listWarehouses(), listItems()).rows.filter((r: any) => [J.id, K.id].includes(r.itemId)).reduce((s: number, r: any) => s + r.valueUsd, 0);
info("transfer model", "one-step: transferStockBatch writes transfer_out + transfer_in together (no dispatched/in-transit state, no receiving confirmation). Annex 01 §5 lists 'transfer between warehouses' without a two-step requirement");

// step 1: multi-line transfer
setDay("2026-11-03");
transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WB.id, lines: [{ itemId: J.id, qty: 20 }, { itemId: K.id, qty: 4 }], reason: "rebalance", operationId: "ui-batch-j4-1" });
check("source WA: J 30 / K 6", "30/6", `${getStockQty(WA.id, J.id)}/${getStockQty(WA.id, K.id)}`);
check("destination WB: J 20 / K 4", "20/4", `${getStockQty(WB.id, J.id)}/${getStockQty(WB.id, K.id)}`);
transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WB.id, lines: [{ itemId: J.id, qty: 20 }, { itemId: K.id, qty: 4 }], reason: "rebalance", operationId: "ui-batch-j4-1" });
check("duplicate submission (same operationId) ignored", "30/20", `${getStockQty(WA.id, J.id)}/${getStockQty(WB.id, J.id)}`);
check("totals conserved: J 50 / K 10", "50/10", `${sumStockQtyForItem(J.id)}/${sumStockQtyForItem(K.id)}`);
const movs = listStockMovements().filter((m) => m.referenceId === "ui-batch-j4-1");
check("4 movements (out+in per line), directions stamped", "4:out,out,in,in", `${movs.length}:${movs.map((m) => (m as any).direction).sort().reverse().join(",")}`);

// failure paths
expectThrow("batch with one over-quantity line refused", () => transferStockBatch({ fromWarehouseId: WB.id, toWarehouseId: WC.id, lines: [{ itemId: J.id, qty: 5 }, { itemId: K.id, qty: 9 }], reason: "x", operationId: "ui-batch-j4-2" }), "insufficient-stock");
check("refused batch is atomic: WB J 20 / K 4, WC 0", "20/4/0/0", `${getStockQty(WB.id, J.id)}/${getStockQty(WB.id, K.id)}/${getStockQty(WC.id, J.id)}/${getStockQty(WC.id, K.id)}`);
expectThrow("same source/destination refused", () => transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WA.id, lines: [{ itemId: J.id, qty: 1 }], reason: "x", operationId: "ui-batch-j4-3" }), "same-warehouse");
expectThrow("duplicate item lines refused", () => transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WB.id, lines: [{ itemId: J.id, qty: 1 }, { itemId: J.id, qty: 1 }], reason: "x", operationId: "ui-batch-j4-4" }), "duplicate-item");
expectThrow("zero qty refused", () => transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WB.id, lines: [{ itemId: J.id, qty: 0 }], reason: "x", operationId: "ui-batch-j4-5" }));
setWarehouseStatus(WC.id, "inactive");
expectThrow("transfer into inactive warehouse refused", () => transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WC.id, lines: [{ itemId: J.id, qty: 1 }], reason: "x", operationId: "ui-batch-j4-6" }));
setWarehouseStatus(WC.id, "active");
check("failed transfers leave WA 30/6", "30/6", `${getStockQty(WA.id, J.id)}/${getStockQty(WA.id, K.id)}`);

// step 2: onward use at destination + return leg
setDay("2026-11-04");
postSalesInvoice(createSalesInvoice({ customerId: C.id, warehouseId: WB.id, invoiceDate: "2026-11-04", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: K.id, quantity: "3", unitPrice: "90", discount: "0" }] } as any).id);
check("sale from destination: WB K 1", 1, getStockQty(WB.id, K.id));
const oversell = createSalesInvoice({ customerId: C.id, warehouseId: WB.id, invoiceDate: "2026-11-04", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: K.id, quantity: "2", unitPrice: "90", discount: "0" }] } as any);
expectThrow("destination cannot sell more than transferred (2 > 1)", () => postSalesInvoice(oversell.id), "insufficient-stock");
setDay("2026-11-05");
transferStockBatch({ fromWarehouseId: WB.id, toWarehouseId: WA.id, lines: [{ itemId: J.id, qty: 5 }], reason: "return leg", operationId: "ui-batch-j4-7" });
check("return leg: WA J 35 / WB J 15", "35/15", `${getStockQty(WA.id, J.id)}/${getStockQty(WB.id, J.id)}`);
info("transfer cancellation", "no cancel/reverse action on a posted transfer; correction = a new opposite transfer (as above)");

// reports agree
const docs = buildTransferDocuments(listStockMovements(), listItems());
const d1 = docs.find((d) => d.referenceId === "ui-batch-j4-1");
check("transfer document: 2 lines, 24 units, all paired, WA->WB", "2/24/0/WA>WB", `${d1?.lines.length}/${d1?.units}/${d1?.unpairedLines}/${d1?.fromWarehouseId === WA.id ? "WA" : "?"}>${d1?.toWarehouseId === WB.id ? "WB" : "?"}`);
check("transfer documents total 2", 2, docs.filter((d) => d.referenceId.startsWith("ui-batch-j4")).length);
const hub = buildTransfersHub({ documents: docs, warehouses: listWarehouses(), period: { from: "2026-11-01", to: "2026-11-30" } });
const byWh = (id: string) => (hub as any).byWarehouse?.find?.((w: any) => w.warehouseId === id) ?? (hub as any).warehouses?.find?.((w: any) => w.warehouseId === id);
info("transfers hub keys", Object.keys(hub).join(","));
const wa = byWh(WA.id), wb = byWh(WB.id);
check("hub: WA sent 24 received 5; WB received 24 sent 5", "24/5/24/5", `${wa?.sent}/${wa?.received}/${wb?.received}/${wb?.sent}`);
const tr = buildTransferReport(listStockMovements(), listWarehouses(), listItems());
check("transfer report rows: 3 complete", "3/3", `${tr.filter((r) => r.referenceId.startsWith("ui-batch-j4")).length}/${tr.filter((r) => r.referenceId.startsWith("ui-batch-j4") && r.status === "complete").length}`);
const F = { from: "2026-11-01", to: "2026-11-30", currency: "USD" as const };
const rA = buildInventoryHubReport({ ...F, warehouseId: WA.id }).items.find((i) => i.itemId === J.id)!;
const rB = buildInventoryHubReport({ ...F, warehouseId: WB.id }).items.find((i) => i.itemId === J.id)!;
check("inventory hub WA J: in 55 (50 receipt + 5 return) out 20 closing 35", "55/20/35", `${rA.inQty}/${rA.outQty}/${rA.opening + rA.inQty - rA.outQty}`);
check("inventory hub WB J: in 20 out 5 closing 15", "20/5/15", `${rB.inQty}/${rB.outQty}/${rB.opening + rB.inQty - rB.outQty}`);
const all = buildInventoryHubReport(F).items.find((i) => i.itemId === J.id)!;
check("inventory hub all warehouses J: closing 50 = live", 50, all.opening + all.inQty - all.outQty);
const valAfter = buildInventoryValueReport(listStockBalances(), listWarehouses(), listItems()).rows.filter((r: any) => [J.id, K.id].includes(r.itemId)).reduce((s: number, r: any) => s + r.valueUsd, 0);
check("valuation: transfers do not change value (only the sale of 3 K: -120)", valBefore - 120, valAfter);
report("J4");
