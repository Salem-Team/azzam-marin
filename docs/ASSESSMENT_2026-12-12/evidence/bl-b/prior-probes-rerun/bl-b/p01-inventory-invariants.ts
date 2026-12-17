// Inventory invariant probe: Opening + In - Out = Closing per item/warehouse,
// across ledger, balances, hub, movements-hub, legacy report, dashboard.
import "@/lib/test-support/install-local-storage";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { createGoodsReceipt, reverseGoodsReceipt, __resetGoodsReceiptsStoreForTests } from "@/lib/goods-receipts-store";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import * as S from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests, getItemById } from "@/lib/items-store";
import { createPurchaseOrder, setPurchaseOrderStatus, __resetPurchaseOrdersStoreForTests } from "@/lib/purchase-orders-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import { buildLedger, buildInventoryHubReport, readInventoryData, signedMovementQty } from "@/lib/inventory-reports-hub";
import { buildBalanceTrail } from "@/lib/inventory/stock-movements-hub";
import { computeBalanceAfterByMovementIdStrict } from "@/lib/inventory-reports";
import { adjustmentDirectionFromMovement, buildAdjustmentReport } from "@/lib/inventory-operations";
import { listWarehouses } from "@/lib/warehouses-store";
import { listItems } from "@/lib/items-store";

const sleep = (ms: number) => { const t = Date.now(); while (Date.now() - t < ms) {} };
const sup: any = { id: "sup-test", code: "SUP-TEST", origin: "seed", nameEn: "S", nameAr: "S", countryCode: "EG", category: "spareParts", taxId: "", phone: "", email: "", whatsapp: "", bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" }, status: "active", totalPurchases: 0, totalPayments: 0, balance: 0, lastTransactionDate: "2026-01-01", purchaseOrderIds: [], purchaseIds: [], paymentIds: [] };
__resetSuppliersStoreForTests([sup]);
__resetItemsStoreForTests();
__resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
S.__resetInventoryStockStoreForTests();
__resetClientActivityStoreForTests();
__resetPurchaseOrdersStoreForTests([]);
__resetGoodsReceiptsStoreForTests();

const IT = "item-001"; const A = "wh-main"; const B = "wh-new-parts";
console.log("item", getItemById(IT)?.itemCode, "status", getItemById(IT)?.status);
const po = (q: number) => { const p = createPurchaseOrder({ supplierId: "sup-test", orderDate: "2026-03-01", expectedDeliveryDate: "", currency: "USD", notes: "", lines: [{ itemId: IT, quantity: String(q), unitPrice: "25" }] } as any); setPurchaseOrderStatus(p.id, "submitted"); setPurchaseOrderStatus(p.id, "approved"); return p; };
const log: string[] = [];
const step = (label: string, f: () => unknown) => { sleep(3); try { f(); log.push(`OK   ${label} -> A=${S.getStockQty(A, IT)} B=${S.getStockQty(B, IT)}`); } catch (e: any) { log.push(`FAIL ${label} -> ${e?.code ?? e?.message}`); } };

step("opening 20 @A", () => S.postOpeningBalance({ warehouseId: A, itemId: IT, qty: 20 }));
step("duplicate opening (must refuse)", () => S.postOpeningBalance({ warehouseId: A, itemId: IT, qty: 20 }));
const p1 = po(10);
step("GR partial 4", () => createGoodsReceipt({ purchaseOrderId: p1.id, warehouseId: A, receiptDate: "2026-03-02", notes: "", lines: [{ itemId: IT, quantity: "4" }] } as any));
step("GR remaining 6", () => createGoodsReceipt({ purchaseOrderId: p1.id, warehouseId: A, receiptDate: "2026-03-03", notes: "", lines: [{ itemId: IT, quantity: "6" }] } as any));
step("GR over-receipt 1 (must refuse)", () => createGoodsReceipt({ purchaseOrderId: p1.id, warehouseId: A, receiptDate: "2026-03-03", notes: "", lines: [{ itemId: IT, quantity: "1" }] } as any));
step("manual issue 3", () => S.issueStock({ warehouseId: A, itemId: IT, qty: 3, referenceType: "manual-issue", operationId: "ui-issue-1" }));
step("duplicate manual issue same opId (must no-op)", () => S.issueStock({ warehouseId: A, itemId: IT, qty: 3, referenceType: "manual-issue", operationId: "ui-issue-1" }));
step("transfer 5 A->B", () => S.transferStockBatch({ fromWarehouseId: A, toWarehouseId: B, lines: [{ itemId: IT, qty: 5 }], operationId: "trf-1" }));
step("transfer replay (must no-op)", () => S.transferStockBatch({ fromWarehouseId: A, toWarehouseId: B, lines: [{ itemId: IT, qty: 5 }], operationId: "trf-1" }));
step("adjust up +2 (dialog shape)", () => S.receiveStock({ warehouseId: A, itemId: IT, qty: 2, type: "adjustment", referenceType: "adjust-up", reason: "Found diff=+2", operationId: "ui-adjust-1" }));
step("adjust down -1 (dialog shape)", () => S.issueStock({ warehouseId: A, itemId: IT, qty: 1, type: "adjustment", referenceType: "adjust-down", reason: "Damaged diff=-1", operationId: "ui-adjust-2" }));
step("sales deduction 2 (SI shape)", () => S.issueStock({ warehouseId: A, itemId: IT, qty: 2, referenceType: "sales-invoice", referenceId: "si-x", operationId: "sales-invoice:si-x:issue:item-001" }));
step("sales return sellable 1 (SR shape)", () => S.receiveStock({ warehouseId: A, itemId: IT, qty: 1, referenceType: "sales-return", referenceId: "sr-x", operationId: "sales-return:sr-x:restock:item-001" }));
const p2 = po(3);
let gr2: any;
step("GR 3 (to be reversed)", () => { gr2 = createGoodsReceipt({ purchaseOrderId: p2.id, warehouseId: A, receiptDate: "2026-03-04", notes: "", lines: [{ itemId: IT, quantity: "3" }] } as any); });
step("GR reversal (real reverseGoodsReceipt)", () => reverseGoodsReceipt(gr2.id, "Wrong supplier invoice"));
step("issue 1000 (negative stock, must refuse)", () => S.issueStock({ warehouseId: A, itemId: IT, qty: 1000 }));
step("transfer 1000 (must refuse)", () => S.transferStock({ fromWarehouseId: A, toWarehouseId: B, itemId: IT, qty: 1000 }));
step("issue 0 (must refuse)", () => S.issueStock({ warehouseId: A, itemId: IT, qty: 0 }));
step("issue -5 (must refuse)", () => S.issueStock({ warehouseId: A, itemId: IT, qty: -5 }));
console.log(log.join("\n"));

const expectedA = 20 + 4 + 6 - 3 - 5 + 2 - 1 - 2 + 1 + 3 - 3; const expectedB = 5;
const movs = S.listStockMovements().filter((m) => m.itemId === IT);
const sumLedger = (wh: string) => movs.filter((m) => m.warehouseId === wh).reduce((s, m) => s + signedMovementQty(m).signed, 0);
console.log("\n== balances: expected A", expectedA, "actual", S.getStockQty(A, IT), "| expected B", expectedB, "actual", S.getStockQty(B, IT));
console.log("movement count", movs.length);
for (const m of movs.slice().reverse()) {
  const s = signedMovementQty(m);
  console.log(`  ${m.type.padEnd(12)} ${m.warehouseId.padEnd(13)} qty=${m.qty} ref=${m.referenceType} hubSigned=${s.signed} inferred=${s.inferred} dir=${m.type === "adjustment" ? adjustmentDirectionFromMovement(m) : "-"}`);
}
console.log("Σ hub-signed movements A =", sumLedger(A), "(should equal balance", S.getStockQty(A, IT), "since opening is a movement)");
const ledger = buildLedger({ balances: S.listStockBalances(), movements: S.listStockMovements() }, { itemId: IT });
const oldestA = ledger.filter((r) => r.warehouseId === A).at(-1)!;
console.log("hub ledger oldest A row balanceBefore (true = 0):", oldestA.balanceBefore, "type", oldestA.type);
const trail = buildBalanceTrail(S.listStockMovements(), S.listStockBalances());
const oldestMov = movs.filter((m) => m.warehouseId === A).at(-1)!;
console.log("stock-movements-hub trail oldest A before (true = 0):", trail.get(oldestMov.id));
const strict = computeBalanceAfterByMovementIdStrict(S.listStockMovements());
const newestA = movs.filter((m) => m.warehouseId === A)[0]!;
const lastNonAdj = movs.filter((m) => m.warehouseId === A && m.type !== "adjustment")[0]!;
console.log("legacy strict replay: newest non-adjustment A balanceAfter =", strict.get(lastNonAdj.id), "true at that point =", "see list", "| newest", newestA.type, strict.get(newestA.id));
const today = new Date().toISOString().slice(0, 10);
const hub = buildInventoryHubReport({ from: today, to: today, currency: "USD" }, undefined, readInventoryData());
const irow = hub.items.find((r) => r.itemId === IT)!;
console.log("\n== hub (period=today): opening", irow.opening, "(true 0) in", irow.inQty, "out", irow.outQty, "closing qty", irow.qty, " open+in-out =", irow.opening + irow.inQty - irow.outQty);
const trueIn = 20 + 4 + 6 + 5 + 2 + 1 + 3; const trueOut = 3 + 5 + 1 + 2 + 3;
console.log("   true item-level in", trueIn, "out", trueOut, "(transfers counted both sides at item level)");
const hubA = hub.warehouses.find((w) => w.warehouseId === A)!;
console.log("   hub wh A in", hubA.inQty, "out", hubA.outQty, "qty", hubA.qty, " true A in", 20 + 4 + 6 + 2 + 1 + 3, "out", 3 + 5 + 1 + 2 + 3);
const adj = buildAdjustmentReport(S.listStockMovements(), listWarehouses(), listItems(), {});
console.log("   adjustment report rows:", adj.map((r) => `${r.referenceType}:${r.direction}:${r.qty}`).join(", "));
