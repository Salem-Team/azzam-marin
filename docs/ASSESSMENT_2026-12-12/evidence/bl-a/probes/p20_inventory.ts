// bl-a P20: inventory scenario — mixed USD/EGP items, partial receipts, GR reversal, transfer,
// issue, adjustment, surprise stocktake with post-count movement, valuation at two FX rates, reports.
import "@/lib/test-support/install-local-storage";
import { check, info, tryCode, summary } from "./hh";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem, listItems } from "@/lib/items-store";
import { __resetWarehousesStoreForTests, createWarehouse, listWarehouses, deleteWarehouse } from "@/lib/warehouses-store";
import * as S from "@/lib/inventory-stock-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetPurchaseOrdersStoreForTests, createPurchaseOrder, setPurchaseOrderStatus, getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { __resetGoodsReceiptsStoreForTests, createGoodsReceipt, reverseGoodsReceipt } from "@/lib/goods-receipts-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import * as T from "@/lib/stocktaking-store";
import { buildInventoryHubReport, readInventoryData, signedMovementQty } from "@/lib/inventory-reports-hub";
import { dashboardInventoryValue } from "@/lib/dashboard-metrics";
import { buildStockMovementReport, buildTransferReport, buildQtyPerItemConsolidated, buildSlowMovingReport, buildFastMovingReport } from "@/lib/inventory-reports";
import { listLowStockRows } from "@/lib/inventory-low-stock";

const sleep = (ms: number) => { const t = Date.now(); while (Date.now() - t < ms) {} };
const today = new Date().toISOString().slice(0, 10);
const fxRow = (rate: number, d: string, id: string) => ({ id, egpPerUsd: rate, effectiveDate: d, source: "manual" as const, notes: "", createdAt: d + "T00:00:00Z", createdByUserId: "u", createdByNameEn: "u", createdByNameAr: "u" });
const sup: any = { id: "sup-t", code: "SUP-T", origin: "user", nameEn: "S", nameAr: "S", countryCode: "EG", category: "spareParts", taxId: "", phone: "", email: "", whatsapp: "", bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" }, status: "active", totalPurchases: 0, totalPayments: 0, balance: 0, lastTransactionDate: "2026-01-01", purchaseOrderIds: [], purchaseIds: [], paymentIds: [] };
localStorage.clear();
__resetClientActivityStoreForTests(); __resetSuppliersStoreForTests([sup]); __resetItemsStoreForTests([]); __resetWarehousesStoreForTests([]);
S.__resetInventoryStockStoreForTests(); __resetPurchaseOrdersStoreForTests([]); __resetGoodsReceiptsStoreForTests(); __resetPurchaseInvoicesStoreForTests(); T.__resetStocktakingStoreForTests();
__resetExchangeRatesStoreForTests([fxRow(50, "2026-01-01", "fx-50")]);
const W1 = createWarehouse({ code: "WH-1", nameEn: "Main", nameAr: "رئيسي", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "" } as any).id;
const W2 = createWarehouse({ code: "WH-2", nameEn: "Used", nameAr: "مستعمل", kind: "used_parts", status: "active", addressEn: "", addressAr: "", notes: "" } as any).id;
const mk = (code: string, o: any) => createItem({ ...EMPTY_ITEM_FORM, itemCode: code, nameEn: code, nameAr: code, manufacturer: "M", countryCode: "EG", itemType: "spare_part", unitOfMeasure: "PCS", minStock: "12", status: "active", ...o }).id;
const U = mk("ITM-USD1", { costUsd: "20" });       // USD-costed
const E = mk("ITM-EGP1", { costEgp: "300" });      // EGP-costed
const step = (label: string, f: () => unknown) => { sleep(3); const r = tryCode(f); info("step", `${label} -> ${r} | U@W1=${S.getStockQty(W1, U)} U@W2=${S.getStockQty(W2, U)} E@W1=${S.getStockQty(W1, E)}`); return r; };

step("opening U 10 @W1", () => S.postOpeningBalance({ warehouseId: W1, itemId: U, qty: 10 }));
step("opening E 40 @W1", () => S.postOpeningBalance({ warehouseId: W1, itemId: E, qty: 40 }));
const poU = createPurchaseOrder({ supplierId: "sup-t", orderDate: "2026-03-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: U, quantity: "10", unitPrice: "22" }] } as any);
setPurchaseOrderStatus(poU.id, "submitted"); setPurchaseOrderStatus(poU.id, "approved");
step("GR U partial 6", () => createGoodsReceipt({ purchaseOrderId: poU.id, warehouseId: W1, receiptDate: "2026-03-02", notes: "", lines: [{ itemId: U, quantity: "6" }] } as any));
check("TA-06-01-09", "PO partially_received after partial GR", "partially_received", getPurchaseOrderById(poU.id)!.status);
step("GR U rest 4", () => createGoodsReceipt({ purchaseOrderId: poU.id, warehouseId: W1, receiptDate: "2026-03-03", notes: "", lines: [{ itemId: U, quantity: "4" }] } as any));
check("TA-06-01-09", "PO received after full GR", "received", getPurchaseOrderById(poU.id)!.status);
const poE = createPurchaseOrder({ supplierId: "sup-t", orderDate: "2026-03-01", expectedDeliveryDate: "", currency: "EGP", notes: "", lines: [{ itemId: E, quantity: "20", unitPrice: "310" }] } as any);
setPurchaseOrderStatus(poE.id, "submitted"); setPurchaseOrderStatus(poE.id, "approved");
let grE: any; step("GR E 20", () => { grE = createGoodsReceipt({ purchaseOrderId: poE.id, warehouseId: W1, receiptDate: "2026-03-04", notes: "", lines: [{ itemId: E, quantity: "20" }] } as any); });
step("reverse GR E", () => reverseGoodsReceipt(grE.id, "wrong delivery"));
check("TA-05-04", "after GR reversal PO back to approved with 0 received", ["approved", 0], [getPurchaseOrderById(poE.id)!.status, getPurchaseOrderById(poE.id)!.lines[0]!.receivedQty]);
step("transfer U 5 W1->W2", () => S.transferStockBatch({ fromWarehouseId: W1, toWarehouseId: W2, lines: [{ itemId: U, qty: 5 }], operationId: "trf-a" }));
step("issue U 3 @W1", () => S.issueStock({ warehouseId: W1, itemId: U, qty: 3, referenceType: "manual-issue", operationId: "iss-a" }));
step("adjust E -2 @W1", () => S.issueStock({ warehouseId: W1, itemId: E, qty: 2, type: "adjustment", referenceType: "adjust-down", reason: "Damaged diff=-2", operationId: "adj-a" }));
// surprise stocktake on W2: snapshot 5, count 4, then 2 more transferred in after the count
const sess = T.createStocktakingSession({ kind: "surprise", warehouseId: W2, scopeMode: "ledger_all" } as any);
const ln = sess.lines.find((l) => l.itemId === U)!;
check("TA-05-09", "surprise session snapshot systemQty", 5, ln.systemQty);
T.setStocktakingLineCount(sess.id, ln.id, 4);
step("transfer U 2 W1->W2 after count", () => S.transferStockBatch({ fromWarehouseId: W1, toWarehouseId: W2, lines: [{ itemId: U, qty: 2 }], operationId: "trf-b" }));
T.submitStocktakingSession(sess.id); T.approveStocktakingSession(sess.id);
const applied = T.applyStocktakingSession(sess.id);
const al = applied.lines.find((l) => l.itemId === U)!;
check("TA-05-08/09 AM-32", "posted variance = count - snapshot = -1", -1, al.applyAdjustmentQty);
check("TA-05-08/09 AM-32", "W2 after apply = 5+2-1 = 6 (post-count transfer kept)", 6, S.getStockQty(W2, U));
// expected balances: U W1 = 10+6+4-5-3-2 = 10; U W2 = 6; E W1 = 40+20-20-2 = 38
check("TA-05-11", "balance U@W1", 10, S.getStockQty(W1, U));
check("TA-05-11", "balance E@W1", 38, S.getStockQty(W1, E));
check("TA-05-12", "consolidated qty U = 16", 16, buildQtyPerItemConsolidated(S.listStockBalances(), listItems()).find((r) => r.itemId === U)?.totalQty);
// ledger replay = balance per (wh,item)
const movs = S.listStockMovements();
const sig = (wh: string, it: string) => movs.filter((m) => m.warehouseId === wh && m.itemId === it).reduce((s, m) => s + signedMovementQty(m).signed, 0);
check("TA-05-10 AM-08", "Σ signed movements = balance (U@W1, U@W2, E@W1)", [10, 6, 38], [sig(W1, U), sig(W2, U), sig(W1, E)]);
check("TA-05-10 AM-08", "no movement with unknown direction", 0, movs.filter((m) => S.movementDirection(m) == null).length);
// movement report running balance
const rep = buildStockMovementReport(movs, listWarehouses(), listItems(), {});
const lastE = rep.filter((r) => r.itemId === E && r.warehouseId === W1).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.movementId.localeCompare(a.movementId))[0]!;
check("TA-05-18 AM-08", "movement report: last E@W1 balanceAfter = 38", 38, lastE.balanceAfter);
const nullBal = rep.filter((r) => r.balanceAfter == null).length;
check("TA-05-18", "movement report rows with unknown balanceAfter", 0, nullBal);
// hub totals: item-level U in = 10+6+4+5+2(transfers in) = 27 ; out = 5+3+2(transfers out)+1(stocktake) = 11 ; closing 16
const hub = buildInventoryHubReport({ from: "2020-01-01", to: "2099-12-31", currency: "EGP" } as any, undefined, readInventoryData());
const hu = hub.items.find((r: any) => r.itemId === U)!;
check("TA-05-18 hub", "hub U opening/in/out/closing = 0/27/11/16", [0, 27, 11, 16], [hu.opening, hu.inQty, hu.outQty, hu.qty]);
const he = hub.items.find((r: any) => r.itemId === E)!;
check("TA-05-18 hub", "hub E opening/in/out/closing = 0/60/22/38", [0, 60, 22, 38], [he.opening, he.inQty, he.outQty, he.qty]);
// transfers report
const tr = buildTransferReport(movs, listWarehouses(), listItems());
check("TA-05-19", "transfer report: 2 complete U transfers qty 5 and 2", [2, 7, "complete"], [tr.length, tr.reduce((s, r) => s + r.qty, 0), [...new Set(tr.map((r) => r.status))].join()]);
// valuation (hand): FX 50 -> U 16*20*50 = 16,000 ; E 38*300 = 11,400 ; total 27,400 EGP
check("TA-05-13 (BLOCKED basis)", "dashboard inventory value @FX50 = 27,400 EGP", 27400, dashboardInventoryValue().value);
check("TA-05-13 (BLOCKED basis)", "hub EGP total @FX50 = 27,400", 27400, hub.totals.value);
__resetExchangeRatesStoreForTests([fxRow(52, today, "fx-52"), fxRow(50, "2026-01-01", "fx-50")]);
check("TA-05-13 (BLOCKED basis)", "after FX 52: 16*20*52 + 11,400 = 28,040", 28040, dashboardInventoryValue().value);
__resetExchangeRatesStoreForTests([]);
check("TA-05-13/AM-05", "no FX: value unavailable (null), not USD-as-EGP", null, dashboardInventoryValue().value);
__resetExchangeRatesStoreForTests([fxRow(50, "2026-01-01", "fx-50")]);
// low stock: min 12 per item. U: W1 10, W2 6 (company 16). E: 38.
const low = listLowStockRows ? (listLowStockRows as any)(S.listStockBalances(), listWarehouses(), listItems()) : [];
info("TA-05-14", "low-stock rows (per warehouse)", (low as any[]).map((r: any) => `${r.itemCode ?? r.itemId}@${r.warehouseCode ?? r.warehouseId}:${r.qty}/${r.minStock}`));
info("TA-05-14", "hub lowCount/outCount", [hub.totals?.lowCount ?? (hub as any).lowCount, hub.totals?.outCount ?? (hub as any).outCount]);
// fast / slow moving
const period = { start: new Date("2020-01-01"), end: new Date("2099-12-31"), preset: "custom" } as any;
const fast = buildFastMovingReport(movs, S.listStockBalances(), listWarehouses(), listItems(), { period });
info("TA-05-17", "fast-moving issueQty by item", fast.map((r) => `${r.itemCode}:${r.issueQty}`));
check("TA-05-17", "fast-moving: U issue qty = 3 (manual issue only)", 3, fast.find((r) => r.itemId === U)?.issueQty);
const slow = buildSlowMovingReport(S.listStockBalances(), movs, listWarehouses(), listItems(), { period, inactivityDays: 30, now: new Date(Date.now() + 40 * 86400000) });
check("TA-05-15", "slow-moving: with now+40d all 3 stock rows idle >=30d", 3, slow.filter((r) => (r.daysSinceLastMovement ?? 0) >= 30).length);
// warehouses: delete guarded, independence
check("TA-05-01", "delete warehouse with stock refused", "throw:has-stock", tryCode(() => deleteWarehouse(W2)));
check("TA-05-05", "issue more than balance refused", "throw:insufficient-stock", tryCode(() => S.issueStock({ warehouseId: W2, itemId: U, qty: 7 })));
check("TA-05-03", "add stock qty 0 refused", "throw:invalid-qty", tryCode(() => S.receiveStock({ warehouseId: W1, itemId: U, qty: 0 })));
check("TA-05-06", "transfer to same warehouse refused", "throw:same-warehouse", tryCode(() => S.transferStock({ fromWarehouseId: W1, toWarehouseId: W1, itemId: U, qty: 1 })));
// AM-59 operationId reuse for a different item
const r1 = S.receiveStock({ warehouseId: W1, itemId: U, qty: 1, operationId: "dup-op" });
let r2: any; const rc = tryCode(() => { r2 = S.receiveStock({ warehouseId: W1, itemId: E, qty: 5, operationId: "dup-op" }); });
check("AM-59", "reusing an operationId for another item/qty is refused", "throw:*", rc === "ok" && r2?.itemId !== E ? "ok(returned other item's movement)" : rc);
// stocktake with unavailable baseline line: counted but not posted, session still 'applied'?
const s2 = T.createStocktakingSession({ kind: "periodic", warehouseId: W2, scopeMode: "selected", itemIds: [E] } as any);
const l2 = s2.lines[0]!;
info("AM-32b", "line baseline/systemQty", [l2.baselineSource, l2.systemQty]);
const c2 = tryCode(() => { T.setStocktakingLineCount(s2.id, l2.id, 7); T.submitStocktakingSession(s2.id); T.approveStocktakingSession(s2.id); });
const a2 = tryCode(() => T.applyStocktakingSession(s2.id));
const s2b = T.getStocktakingSession(s2.id)!;
check("AM-32b", "counted 7 of item with no balance row: posted (E@W2=7) or apply refused", true, S.getStockQty(W2, E) === 7 || a2.startsWith("throw") || c2.startsWith("throw"));
info("AM-32b", "result", { c2, a2, status: s2b.status, line: s2b.lines[0]?.applyStatus, err: (s2b.lines[0] as any)?.applyError, stock: S.getStockQty(W2, E) });
summary();
