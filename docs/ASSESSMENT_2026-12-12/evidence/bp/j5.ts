// J5 Stock adjustment -> movement ledger -> inventory reports; stocktake -> variance posting (variance at count, client decision 2026-12-12)
// UI trace: stock-adjustments/stock-op-dialog.tsx:318-353 receiveStock/issueStock (adjust/receive/issue);
//           stocktaking components -> stocktaking-store create/count/complete/submit/approve/apply. Adapted from prior B2.
import { setDay, setInstant } from "./setup";
import { check, expectThrow, info, report, tryRun } from "./lib";
import { fx, warehouse, item, customer } from "./common";
import { receiveStock, issueStock, transferStockBatch, getStockQty, listStockMovements, listStockBalances, sumStockQtyForItem, postOpeningBalance } from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { createStocktakingSession, getStocktakingSession, setStocktakingLineCount, completeStocktakingCounting, submitStocktakingSession, approveStocktakingSession, applyStocktakingSession, cancelStocktakingSession } from "@/lib/stocktaking-store";
import { createSalesInvoice, postSalesInvoice } from "@/lib/sales-invoices-store";
import { buildInventoryHubReport, buildInventoryItemReport, readInventoryData } from "@/lib/inventory-reports-hub";
import { buildStockMovementReport, buildInventoryValueReport, buildQtyPerItemReport } from "@/lib/inventory-reports";
import { buildStocktakingVarianceReport } from "@/lib/stocktaking-reports";
import { listItems, getItemById } from "@/lib/items-store";
import { listWarehouses } from "@/lib/warehouses-store";
import { buildAdjustmentReport } from "@/lib/inventory-operations";

type Op = { date: string; wh: string; signed: number; kind: string };
const ops: Op[] = [];
const rec = (date: string, wh: string, signed: number, kind: string) => ops.push({ date, wh, signed, kind });

setDay("2026-11-01");
fx(50, "2026-11-01");
const WA = warehouse("WH-B2A");
const WB = warehouse("WH-B2B");
const J = item("ITM-B2-J", 10, 25, 5);
const C = customer("CUS-B2");

// receive (stock-op-dialog "receive" mode call shape)
setDay("2026-11-02");
receiveStock({ warehouseId: WA.id, itemId: J.id, qty: 50, reason: "initial", type: "receipt", referenceType: "manual-receive", referenceId: "DN-1", operationId: "ui-receive-1" });
rec("2026-11-02", WA.id, 50, "receipt");
receiveStock({ warehouseId: WA.id, itemId: J.id, qty: 50, reason: "initial", type: "receipt", referenceType: "manual-receive", referenceId: "DN-1", operationId: "ui-receive-1" });
check("receive 50 into WA (duplicate op id ignored)", 50, getStockQty(WA.id, J.id));
check("stock inquiry: item on hand (ledger) 50", 50, resolveItemOnHand(getItemById(J.id)).qty);
check("stock inquiry: on-hand source = ledger", "ledger", resolveItemOnHand(getItemById(J.id)).source);
expectThrow("opening balance after receipts: allowed? (one-per wh/item)", () => postOpeningBalance({ warehouseId: WB.id, itemId: J.id, qty: 0 }), "invalid-qty", "zero qty");

// transfer (transfer-form-dialog call shape)
setDay("2026-11-03");
transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WB.id, lines: [{ itemId: J.id, qty: 20 }], reason: "rebalance", operationId: "ui-batch-1" });
rec("2026-11-03", WA.id, -20, "transfer_out"); rec("2026-11-03", WB.id, 20, "transfer_in");
transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WB.id, lines: [{ itemId: J.id, qty: 20 }], reason: "rebalance", operationId: "ui-batch-1" });
check("transfer 20: WA 30", 30, getStockQty(WA.id, J.id));
check("transfer 20: WB 20 (duplicate submission ignored)", 20, getStockQty(WB.id, J.id));
check("transfer conserves total 50", 50, sumStockQtyForItem(J.id));
expectThrow("transfer more than available (WB 25 > 20) refused", () => transferStockBatch({ fromWarehouseId: WB.id, toWarehouseId: WA.id, lines: [{ itemId: J.id, qty: 25 }], reason: "x", operationId: "ui-batch-2" }), "insufficient-stock");
expectThrow("transfer to same warehouse refused", () => transferStockBatch({ fromWarehouseId: WA.id, toWarehouseId: WA.id, lines: [{ itemId: J.id, qty: 1 }], reason: "x", operationId: "ui-batch-3" }));
check("failed transfers leave WA 30 / WB 20", "30/20", `${getStockQty(WA.id, J.id)}/${getStockQty(WB.id, J.id)}`);

// issue (stock-op-dialog "issue" mode)
setDay("2026-11-04");
issueStock({ warehouseId: WA.id, itemId: J.id, qty: 5, reason: "workshop", type: "issue", operationId: "ui-issue-1" });
rec("2026-11-04", WA.id, -5, "issue");
issueStock({ warehouseId: WA.id, itemId: J.id, qty: 5, reason: "workshop", type: "issue", operationId: "ui-issue-1" });
check("issue 5: WA 25 (duplicate ignored)", 25, getStockQty(WA.id, J.id));
expectThrow("over-issue 26 > 25 refused", () => issueStock({ warehouseId: WA.id, itemId: J.id, qty: 26, reason: "x", type: "issue", operationId: "ui-issue-2" }), "insufficient-stock");
expectThrow("negative qty issue refused", () => issueStock({ warehouseId: WA.id, itemId: J.id, qty: -1, reason: "x", type: "issue", operationId: "ui-issue-3" }));

// stocktaking on WB: count 18 (system 20), then a sale of 3 BEFORE posting
setDay("2026-11-05");
const stk = createStocktakingSession({ kind: "periodic", warehouseId: WB.id, scopeMode: "selected", itemIds: [J.id], notes: "", operationId: "ui-stk-1" } as any);
check("stocktaking snapshot systemQty 20", 20, stk.lines[0]!.systemQty);
setStocktakingLineCount(stk.id, stk.lines[0]!.id, 18);
completeStocktakingCounting(stk.id);
submitStocktakingSession(stk.id);
approveStocktakingSession(stk.id);
expectThrow("approve already-approved session refused", () => approveStocktakingSession(stk.id), "invalid-transition");
check("approval does not move stock (WB 20)", 20, getStockQty(WB.id, J.id));
setDay("2026-11-06");
const si = createSalesInvoice({ customerId: C.id, warehouseId: WB.id, invoiceDate: "2026-11-06", paymentMethod: "credit", currency: "USD", notes: "", lines: [{ itemId: J.id, quantity: "3", unitPrice: "25", discount: "0" }] } as any);
postSalesInvoice(si.id);
rec("2026-11-06", WB.id, -3, "issue(sale)");
check("sale between count and post: WB 17", 17, getStockQty(WB.id, J.id));
setDay("2026-11-07");
const applied = applyStocktakingSession(stk.id);
check("stocktaking applied", "applied", applied.status);
// counted 18 when system was 20 (shrinkage -2); 3 sold afterwards => physical now 15
const wbAfter = getStockQty(WB.id, J.id);
check("variance at count: WB after post = live 17 + (18 − 20) = 15 (post-count sale kept)", 15, wbAfter);
rec("2026-11-07", WB.id, wbAfter - 17, "stocktaking adj");
applyStocktakingSession(stk.id);
check("re-apply idempotent", wbAfter, getStockQty(WB.id, J.id));
expectThrow("cancel applied session refused", () => cancelStocktakingSession(stk.id), "invalid-transition");
const vr: any[] = buildStocktakingVarianceReport() as any;
const vline = vr.find((r: any) => r.itemId === J.id);
check("variance report: snapshot 20 / physical 18", "20/18", `${vline?.snapshotQty}/${vline?.physicalQty}`);
check("variance report: posted adjustment of applied session = −2 (as posted)", -2, vline?.finalAdjustmentQty, "stocktaking-integration buildLineReconciliationBreakdown");
check("variance report: posting status applied", "applied", vline?.postingStatus);
info("variance report line", JSON.stringify(vline)?.slice(0, 400));

// surprise stocktake on WA: count above system, then cancelled second session
setDay("2026-11-07");
const stk2 = createStocktakingSession({ kind: "surprise", warehouseId: WA.id, scopeMode: "selected", itemIds: [J.id], notes: "", operationId: "ui-stk-2" } as any);
check("surprise session snapshot WA 25", 25, stk2.lines[0]!.systemQty);
setStocktakingLineCount(stk2.id, stk2.lines[0]!.id, 26);
completeStocktakingCounting(stk2.id); submitStocktakingSession(stk2.id); approveStocktakingSession(stk2.id);
applyStocktakingSession(stk2.id);
rec("2026-11-07", WA.id, 1, "stocktaking adj +1");
check("surprise count +1 posted: WA 26", 26, getStockQty(WA.id, J.id));
const stk3 = createStocktakingSession({ kind: "periodic", warehouseId: WA.id, scopeMode: "selected", itemIds: [J.id], notes: "", operationId: "ui-stk-3" } as any);
setStocktakingLineCount(stk3.id, stk3.lines[0]!.id, 0);
cancelStocktakingSession(stk3.id);
expectThrow("apply cancelled session refused", () => applyStocktakingSession(stk3.id));
check("cancelled session moves nothing: WA 26", 26, getStockQty(WA.id, J.id));

// adjustment (stock-op-dialog "adjust": counted 22 vs available 26 => adjust-down 4)
setDay("2026-11-08");
const avail = getStockQty(WA.id, J.id);
const diff = 22 - avail;
issueStock({ warehouseId: WA.id, itemId: J.id, qty: Math.abs(diff), reason: `damaged diff=${diff}`, type: "adjustment", referenceType: "adjust-down", operationId: "ui-adjust-1" });
rec("2026-11-08", WA.id, diff, "adjust-down");
check("adjust WA to counted 22", 22, getStockQty(WA.id, J.id));
expectThrow("adjust-down below zero refused", () => issueStock({ warehouseId: WA.id, itemId: J.id, qty: 23, reason: "x diff=-23", type: "adjustment", referenceType: "adjust-down", operationId: "ui-adjust-neg" }), "insufficient-stock");
setDay("2026-11-09");
receiveStock({ warehouseId: WB.id, itemId: J.id, qty: 2, reason: `found diff=+2`, type: "adjustment", referenceType: "adjust-up", operationId: "ui-adjust-2" });
rec("2026-11-09", WB.id, 2, "adjust-up");

// timezone probe: local 2026-11-10 01:00 Cairo (UTC+2) = 2026-11-09T23:00Z
setInstant("2026-11-09T23:00:00.000Z");
const tzMov = receiveStock({ warehouseId: WA.id, itemId: J.id, qty: 1, reason: "tz probe", type: "receipt", operationId: "ui-receive-tz" });
const tzRep = buildInventoryHubReport({ from: "2026-11-10", to: "2026-11-10", currency: "USD", warehouseId: WA.id });
check("timezone: receipt at local 2026-11-10 01:00 appears in report day 2026-11-10", 1, tzRep.items.find((i) => i.itemId === J.id)?.inQty ?? 0, "inventory-reports-hub buildLedger: date = createdAt.slice(0,10) (UTC day), not local day");
rec("2026-11-10", WA.id, 1, "receipt tz");

// --- expected independent ledger ---
const expWh = (wh: string, from?: string, to?: string) => ops.filter((o) => o.wh === wh && (!from || o.date >= from) && (!to || o.date <= to)).reduce((s, o) => s + o.signed, 0);
const closeA = expWh(WA.id), closeB = expWh(WB.id);
check("item-level ledger: live WA equals Σ independent ops", closeA, getStockQty(WA.id, J.id));
check("item-level ledger: live WB equals Σ independent ops", closeB, getStockQty(WB.id, J.id));
const sumMov = listStockMovements().filter((m) => m.itemId === J.id).reduce((s, m) => s + ({ receipt: 1, transfer_in: 1, issue: -1, transfer_out: -1 } as any)[m.type] * m.qty || s + (/diff=([+-]?\d+)/.exec(m.reason)?.[1] ? (Number(/diff=([+-]?\d+)/.exec(m.reason)![1]) < 0 ? -m.qty : m.qty) : 0), 0);
check("ledger level: Σ signed movements = Σ balances", sumMov, sumStockQtyForItem(J.id));

// --- reports: period 11-04..11-08 (opening = ops before 11-04) ---
const F = { from: "2026-11-04", to: "2026-11-08", currency: "USD" as const };
for (const [name, wh] of [["WA", WA.id], ["WB", WB.id]] as const) {
  const r = buildInventoryHubReport({ ...F, warehouseId: wh });
  const row = r.items.find((i) => i.itemId === J.id)!;
  const expOpen = expWh(wh, undefined, "2026-11-03");
  const expIn = ops.filter((o) => o.wh === wh && o.date >= F.from && o.date <= F.to && o.signed > 0).reduce((s, o) => s + o.signed, 0);
  const expOut = -ops.filter((o) => o.wh === wh && o.date >= F.from && o.date <= F.to && o.signed < 0).reduce((s, o) => s + o.signed, 0);
  const expClose = expWh(wh, undefined, F.to);
  check(`hub report ${name}: opening ${expOpen}`, expOpen, row?.opening);
  check(`hub report ${name}: in ${expIn}`, expIn, row?.inQty);
  check(`hub report ${name}: out ${expOut}`, expOut, row?.outQty);
  check(`hub report ${name}: opening+in−out = expected closing ${expClose}`, expClose, (row?.opening ?? 0) + (row?.inQty ?? 0) - (row?.outQty ?? 0));
  const wrow = r.warehouses.find((w) => w.warehouseId === wh);
  check(`hub report ${name}: warehouse in/out`, `${expIn}/${expOut}`, `${wrow?.inQty}/${wrow?.outQty}`);
}
const ir = buildInventoryItemReport(J.id, F);
const expOpenAll = ops.filter((o) => o.date < F.from).reduce((s, o) => s + o.signed, 0);
const expCloseAll = ops.filter((o) => o.date <= F.to).reduce((s, o) => s + o.signed, 0);
check("item report (all WH) opening", expOpenAll, ir.opening);
check("item report (all WH) closing", expCloseAll, ir.closing);
check("item report opening + in − out = closing", ir.closing, ir.opening + ir.flows.inQty - ir.flows.outQty);
check("item report issues in period (5 manual + 3 sale)", 8, ir.flows.issues);
const all = buildInventoryHubReport({ from: "2026-11-01", to: "2026-11-30", currency: "USD" });
const allRow = all.items.find((i) => i.itemId === J.id)!;
check("hub (all WH, month) opening 0", 0, allRow.opening);
check("hub (all WH, month) qty = live total", sumStockQtyForItem(J.id), allRow.qty);
check("hub (all WH, month) opening+in−out = live total", sumStockQtyForItem(J.id), allRow.opening + allRow.inQty - allRow.outQty);
const vrep = buildInventoryValueReport(listStockBalances(), listWarehouses(), listItems());
const myVal = vrep.rows.filter((r: any) => r.itemId === J.id).reduce((s: number, r: any) => s + (r.valueUsd ?? 0), 0);
check("value report: qty × cost 10 USD", (sumStockQtyForItem(J.id) ?? 0) * 10, myVal);
const mv = buildStockMovementReport(listStockMovements(), listWarehouses(), listItems(), { warehouseId: WB.id } as any);
info("movement report WB rows", mv.length);
const last = mv.filter((m: any) => m.itemId === J.id)[0] as any;
check("movement report newest WB balanceAfter = live WB", getStockQty(WB.id, J.id), last?.balanceAfter);
const adj = buildAdjustmentReport(listStockMovements(), listWarehouses(), listItems(), { itemId: J.id });
check("adjustment report: 4 adjustments (stk −2, stk +1, adj −4, adj +2)", 4, adj.length);
check("adjustment report: decreases 6 / increases 3", "6/3", `${adj.filter((a) => a.direction === "decrease").reduce((s, a) => s + a.qty, 0)}/${adj.filter((a) => a.direction === "increase").reduce((s, a) => s + a.qty, 0)}`);
const adjWb = adj.filter((a) => a.warehouseId === WB.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
check("adjustment report newest WB row balanceAfter = 17", 17, adjWb?.balanceAfter);
report("J5");
