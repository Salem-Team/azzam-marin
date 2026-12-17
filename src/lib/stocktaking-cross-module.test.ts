/**
 * Stocktaking cross-module integration scenarios (A–H).
 * Uses real domain APIs — not fabricated display-only links.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import {
  __resetGoodsReceiptsStoreForTests,
  createGoodsReceipt,
} from "@/lib/goods-receipts-store";
import {
  __resetInventoryStockStoreForTests,
  findMovementByOperationId,
  getStockQty,
  listStockMovements,
  receiveStock,
  transferStock,
} from "@/lib/inventory-stock-store";
import {
  __resetItemsStoreForTests,
  createItem,
} from "@/lib/items-store";
import {
  __resetPurchaseOrdersStoreForTests,
  createPurchaseOrder,
  setPurchaseOrderStatus,
} from "@/lib/purchase-orders-store";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import {
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import {
  __resetSalesInvoicesStoreForTests,
  createSalesInvoice,
  postSalesInvoice,
} from "@/lib/sales-invoices-store";
import {
  __resetSalesReturnsStoreForTests,
  createSalesReturn,
  postSalesReturn,
} from "@/lib/sales-returns-store";
import { __resetDocumentNumberingForTests } from "@/lib/settings/document-numbering-store";
import {
  buildItemStocktakingSummary,
  buildLineReconciliationBreakdown,
  buildStocktakingOpsKpis,
  buildWarehouseStocktakingSummary,
  getStocktakingSessionForMovement,
  listPostedStocktakingMovements,
  resolveMovementDocumentLink,
  stocktakingLineIdFromOperationId,
} from "@/lib/stocktaking-integration";
import {
  __resetStocktakingStoreForTests,
  applyStocktakingSession,
  approveStocktakingSession,
  createStocktakingSession,
  setStocktakingLineCount,
  submitStocktakingSession,
} from "@/lib/stocktaking-store";
import {
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
} from "@/lib/warehouses-store";
import type { ItemFormValues } from "@/types/catalog";
import type { PurchaseOrderFormValues } from "@/types/purchase-order";
import type { SupplierRecord } from "@/types/supplier";
import type { WarehouseFormValues } from "@/types/warehouse";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

const supplier: SupplierRecord = {
  id: "sup-stk-x",
  code: "SUP-STK",
  origin: "user",
  nameEn: "STK Supplier",
  nameAr: "مورد جرد",
  countryCode: "EG",
  category: "spareParts",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" },
  status: "active",
  totalPurchases: 0,
  totalPayments: 0,
  balance: 0,
  lastTransactionDate: "2026-01-01",
  purchaseOrderIds: [],
  purchaseIds: [],
  paymentIds: [],
};

function itemForm(overrides: Partial<ItemFormValues> = {}): ItemFormValues {
  return {
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-STKX",
    nameEn: "Cross Part",
    nameAr: "قطعة تكامل",
    itemType: "spare_part",
    mainCategory: "oils_supplies",
    manufacturer: "TestCo",
    countryCode: "EG",
    countryOfOrigin: "Egypt",
    unitOfMeasure: "pcs",
    minStock: "1",
    costUsd: "10",
    sellEgp: "500",
    status: "active",
    ...overrides,
  };
}

function whForm(overrides: Partial<WarehouseFormValues> = {}): WarehouseFormValues {
  return {
    code: "WH-STKX",
    nameEn: "STK WH",
    nameAr: "مخزن جرد",
    kind: "main",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

function poForm(
  itemId: string,
  warehouseId: string,
  overrides: Partial<PurchaseOrderFormValues> = {},
): PurchaseOrderFormValues {
  return {
    supplierId: supplier.id,
    orderDate: "2026-06-01",
    expectedDeliveryDate: "2026-06-15",
    currency: "USD",
    notes: "",
    warehouseId,
    referenceNumber: "",
    lines: [{ itemId, quantity: "100", unitPrice: "10" }],
    ...overrides,
  };
}

function countAndPost(sessionId: string, lineId: string, qty: number) {
  setStocktakingLineCount(sessionId, lineId, qty);
  submitStocktakingSession(sessionId);
  approveStocktakingSession(sessionId);
  return applyStocktakingSession(sessionId);
}

describe("stocktaking cross-module integration", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetDocumentNumberingForTests();
    __resetClientActivityStoreForTests();
    __resetSuppliersStoreForTests([supplier]);
    __resetCustomersStoreForTests(INITIAL_CUSTOMERS);
    __resetItemsStoreForTests([]);
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetStocktakingStoreForTests();
  });

  it("Scenario A — purchase receipt after snapshot does not duplicate adjustment", () => {
    const item = createItem(itemForm({ itemCode: "ITM-A" }));
    const wh = createWarehouse(whForm({ code: "WH-A" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 100 });

    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    assert.equal(session.lines[0]?.systemQty, 100);

    const po = createPurchaseOrder(poForm(item.id, wh.id));
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    const gr = createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-06-10",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10" }],
      clientRequestId: "gr-stk-a",
    });
    assert.equal(getStockQty(wh.id, item.id), 110);

    const breakdown = buildLineReconciliationBreakdown(
      session,
      session.lines[0]!,
    );
    assert.equal(breakdown.recon?.ok, true);
    assert.equal(breakdown.expectedLiveQty, 110);
    assert.ok(
      breakdown.movementRows.some(
        (r) => r.movement.referenceType === "goods-receipt",
      ),
    );
    const grLink = resolveMovementDocumentLink({
      referenceType: "goods-receipt",
      referenceId: gr.id,
      type: "receipt",
      reason: "",
    });
    assert.equal(grLink?.kind, "goods-receipt");
    assert.ok(grLink?.href?.includes(gr.id));

    // Count is as of the snapshot (AM-32 "variance at count"): 100 counted =
    // no variance; the later receipt stays → no adjustment
    const posted = countAndPost(session.id, session.lines[0]!.id, 100);
    assert.equal(posted.status, "applied");
    assert.equal(getStockQty(wh.id, item.id), 110);
    assert.equal(
      listPostedStocktakingMovements(session.id).length,
      0,
    );
  });

  it("Scenario B — sales issue after snapshot is recognized (no duplicate shortage)", () => {
    const item = createItem(itemForm({ itemCode: "ITM-B" }));
    const wh = createWarehouse(whForm({ code: "WH-B" }));
    const customerId = INITIAL_CUSTOMERS[0]!.id;
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 100 });

    const session = createStocktakingSession({
      kind: "surprise",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });

    const inv = createSalesInvoice({
      customerId,
      warehouseId: wh.id,
      invoiceDate: "2026-06-11",
      paymentMethod: "cash",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "20", discount: "0" }],
    });
    postSalesInvoice(inv.id);
    assert.equal(getStockQty(wh.id, item.id), 90);

    const breakdown = buildLineReconciliationBreakdown(
      session,
      session.lines[0]!,
    );
    assert.equal(breakdown.expectedLiveQty, 90);
    assert.equal(breakdown.recon?.netMovementQty, -10);

    // Count as of the snapshot matches it → no adjustment; the later sale stays
    const posted = countAndPost(session.id, session.lines[0]!.id, 100);
    assert.equal(posted.status, "applied");
    assert.equal(getStockQty(wh.id, item.id), 90);
    assert.equal(listPostedStocktakingMovements(session.id).length, 0);
  });

  it("Scenario C — sales return after snapshot is included", () => {
    const item = createItem(itemForm({ itemCode: "ITM-C" }));
    const wh = createWarehouse(whForm({ code: "WH-C" }));
    const customerId = INITIAL_CUSTOMERS[0]!.id;
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 50 });

    const inv = createSalesInvoice({
      customerId,
      warehouseId: wh.id,
      invoiceDate: "2026-06-01",
      paymentMethod: "cash",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "20", discount: "0" }],
    });
    postSalesInvoice(inv.id);
    assert.equal(getStockQty(wh.id, item.id), 40);

    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    assert.equal(session.lines[0]?.systemQty, 40);

    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId: wh.id,
      returnDate: "2026-06-12",
      reason: "damaged box",
      notes: "",
      lines: [{ itemId: item.id, quantity: "5", condition: "sellable" }],
    });
    postSalesReturn(ret.id);
    assert.equal(getStockQty(wh.id, item.id), 45);

    const breakdown = buildLineReconciliationBreakdown(
      session,
      session.lines[0]!,
    );
    assert.equal(breakdown.expectedLiveQty, 45);
    assert.equal(breakdown.recon?.netMovementQty, 5);

    // Counted as of the snapshot (40); the later return stays → no adjustment
    const posted = countAndPost(session.id, session.lines[0]!.id, 40);
    assert.equal(posted.status, "applied");
    assert.equal(listPostedStocktakingMovements(session.id).length, 0);
  });

  it("Scenario D — warehouse transfer reconciled on both sides", () => {
    const item = createItem(itemForm({ itemCode: "ITM-D" }));
    const src = createWarehouse(whForm({ code: "WH-SRC" }));
    const dst = createWarehouse(
      whForm({ code: "WH-DST", nameEn: "Dest", nameAr: "وجهة" }),
    );
    receiveStock({ warehouseId: src.id, itemId: item.id, qty: 50 });
    receiveStock({ warehouseId: dst.id, itemId: item.id, qty: 20 });

    const srcSession = createStocktakingSession({
      kind: "periodic",
      warehouseId: src.id,
      scopeMode: "ledger_all",
    });
    const dstSession = createStocktakingSession({
      kind: "periodic",
      warehouseId: dst.id,
      scopeMode: "ledger_all",
    });

    transferStock({
      fromWarehouseId: src.id,
      toWarehouseId: dst.id,
      itemId: item.id,
      qty: 10,
      referenceType: "transfer",
      referenceId: "xfer-stk-d",
      operationId: "xfer-stk-d",
    });
    assert.equal(getStockQty(src.id, item.id), 40);
    assert.equal(getStockQty(dst.id, item.id), 30);

    const srcBreak = buildLineReconciliationBreakdown(
      srcSession,
      srcSession.lines[0]!,
    );
    const dstBreak = buildLineReconciliationBreakdown(
      dstSession,
      dstSession.lines[0]!,
    );
    assert.equal(srcBreak.expectedLiveQty, 40);
    assert.equal(dstBreak.expectedLiveQty, 30);

    // Counts as of each snapshot; the later transfer stays on both sides
    const srcPosted = countAndPost(srcSession.id, srcSession.lines[0]!.id, 50);
    const dstPosted = countAndPost(dstSession.id, dstSession.lines[0]!.id, 20);
    assert.equal(srcPosted.status, "applied");
    assert.equal(dstPosted.status, "applied");
    assert.equal(listPostedStocktakingMovements(srcSession.id).length, 0);
    assert.equal(listPostedStocktakingMovements(dstSession.id).length, 0);
  });

  it("Scenario E — multiple movements: only remaining variance posts", () => {
    const item = createItem(itemForm({ itemCode: "ITM-E" }));
    const whA = createWarehouse(whForm({ code: "WH-E1" }));
    const whB = createWarehouse(
      whForm({ code: "WH-E2", nameEn: "E2", nameAr: "هـ2" }),
    );
    const customerId = INITIAL_CUSTOMERS[0]!.id;
    receiveStock({ warehouseId: whA.id, itemId: item.id, qty: 100 });

    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: whA.id,
      scopeMode: "ledger_all",
    });

    // +10 receipt
    receiveStock({
      warehouseId: whA.id,
      itemId: item.id,
      qty: 10,
      referenceType: "goods-receipt",
      referenceId: "gr-sim-e",
    });
    // −5 sales
    const inv = createSalesInvoice({
      customerId,
      warehouseId: whA.id,
      invoiceDate: "2026-06-13",
      paymentMethod: "cash",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "5", unitPrice: "10", discount: "0" }],
    });
    postSalesInvoice(inv.id);
    // −8 transfer out
    transferStock({
      fromWarehouseId: whA.id,
      toWarehouseId: whB.id,
      itemId: item.id,
      qty: 8,
      referenceType: "transfer",
      referenceId: "xfer-e",
      operationId: "xfer-e",
    });
    // Expected live = 100 + 10 - 5 - 8 = 97
    assert.equal(getStockQty(whA.id, item.id), 97);

    const breakdown = buildLineReconciliationBreakdown(
      session,
      session.lines[0]!,
    );
    assert.equal(breakdown.expectedLiveQty, 97);
    assert.equal(breakdown.recon?.netMovementQty, -3);

    // Counted 98 against snapshot 100 → adjustment −2 only, on top of the
    // later movements (97 − 2 = 95)
    const posted = countAndPost(session.id, session.lines[0]!.id, 98);
    assert.equal(posted.status, "applied");
    assert.equal(getStockQty(whA.id, item.id), 95);
    const adj = listPostedStocktakingMovements(session.id);
    assert.equal(adj.length, 1);
    assert.equal(adj[0]?.qty, 2);
    assert.equal(adj[0]?.referenceLineId, session.lines[0]!.id);
  });

  it("Scenario F — item history + movement ↔ session navigation", () => {
    const item = createItem(itemForm({ itemCode: "ITM-F" }));
    const wh = createWarehouse(whForm({ code: "WH-F" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 20 });

    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    const posted = countAndPost(session.id, session.lines[0]!.id, 18);
    assert.equal(posted.status, "applied");

    const summary = buildItemStocktakingSummary(item.id);
    assert.equal(summary.sessionCount, 1);
    assert.equal(summary.lastPhysicalQty, 18);
    assert.equal(summary.lastVariance, -2);
    assert.ok(summary.lastAdjustmentMovement);
    assert.equal(
      summary.lastAdjustmentMovement?.referenceType,
      "stocktaking",
    );
    assert.ok(summary.lastSessionHref?.includes(session.id));

    const mov = summary.lastAdjustmentMovement!;
    const linked = getStocktakingSessionForMovement(mov);
    assert.equal(linked?.id, session.id);
    const lineId = stocktakingLineIdFromOperationId(mov.operationId);
    assert.equal(lineId, session.lines[0]!.id);
    const doc = resolveMovementDocumentLink(mov);
    assert.equal(doc?.kind, "stocktaking");
    assert.ok(doc?.href?.includes(session.id));
  });

  it("Scenario G — warehouse/ops KPIs reflect actual sessions", () => {
    const item = createItem(itemForm({ itemCode: "ITM-G" }));
    const wh = createWarehouse(whForm({ code: "WH-G" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 12 });

    const open = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    setStocktakingLineCount(open.id, open.lines[0]!.id, 10);
    // leave in progress with variance

    const done = createStocktakingSession({
      kind: "surprise",
      warehouseId: wh.id,
      scopeMode: "selected",
      itemIds: [item.id],
    });
    countAndPost(done.id, done.lines[0]!.id, 12);

    const whSum = buildWarehouseStocktakingSummary(wh.id);
    assert.equal(whSum.sessionCount, 2);
    assert.ok(whSum.openSessions >= 1);
    assert.ok(whSum.postedAdjustments >= 0);
    assert.ok(whSum.lastStocktakingAt);

    const ops = buildStocktakingOpsKpis();
    assert.ok(ops.activeSessions >= 1);
    assert.ok(ops.completedSessions >= 1);
    assert.ok(ops.unresolvedVarianceLines >= 1);
  });

  it("Scenario H — duplicate post protection", () => {
    const item = createItem(itemForm({ itemCode: "ITM-H" }));
    const wh = createWarehouse(whForm({ code: "WH-H" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 30 });

    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    const first = countAndPost(session.id, session.lines[0]!.id, 28);
    assert.equal(first.status, "applied");
    const before = listStockMovements().length;

    const again = applyStocktakingSession(session.id);
    assert.equal(again.status, "applied");
    assert.equal(listStockMovements().length, before);
    assert.equal(listPostedStocktakingMovements(session.id).length, 1);

    const line = again.lines[0]!;
    assert.ok(line.applyOperationId);
    assert.ok(findMovementByOperationId(line.applyOperationId!));
  });

  it("does not create supplier/customer financial side-effects on post", () => {
    const item = createItem(itemForm({ itemCode: "ITM-FIN" }));
    const wh = createWarehouse(whForm({ code: "WH-FIN" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 10 });
    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    countAndPost(session.id, session.lines[0]!.id, 9);
    // Supplier balance unchanged (no AP/invoice created)
    assert.equal(supplier.balance, 0);
    // Only stocktaking adjustment + seed receipt in ledger for this item
    const types = listStockMovements()
      .filter((m) => m.itemId === item.id)
      .map((m) => m.referenceType ?? m.type);
    assert.ok(types.includes("stocktaking"));
    assert.ok(!types.includes("sales-invoice"));
    assert.ok(!types.includes("purchase-invoice"));
  });
});
