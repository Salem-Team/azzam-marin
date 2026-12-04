/**
 * Inventory operations projections + end-to-end posting scenarios
 * (movements / transfers / adjustments) against the shared ledger.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  adjustmentDirectionFromMovement,
  buildAdjustmentOpsKpis,
  buildAdjustmentReport,
  buildInventoryStatusSlices,
  buildOperationsMovementKpis,
  buildTransferOpsKpis,
  listTransfersForOps,
  withBalanceBefore,
} from "@/lib/inventory-operations";
import { buildStockMovementReport } from "@/lib/inventory-reports";
import {
  __resetInventoryStockStoreForTests,
  getStockQty,
  issueStock,
  listStockBalances,
  listStockMovements,
  receiveStock,
  StockError,
  sumStockQtyForItem,
  transferStock,
  transferStockBatch,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  createItem,
  listItems,
} from "@/lib/items-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
  listWarehouses,
} from "@/lib/warehouses-store";
import type { ItemFormValues } from "@/types/catalog";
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

function itemForm(overrides: Partial<ItemFormValues> = {}): ItemFormValues {
  return {
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-OPS-1",
    nameEn: "Ops Part",
    nameAr: "قطعة عمليات",
    itemType: "spare_part",
    mainCategory: "oils_supplies",
    manufacturer: "TestCo",
    countryCode: "EG",
    countryOfOrigin: "Egypt",
    unitOfMeasure: "pcs",
    minStock: "5",
    costUsd: "10",
    sellEgp: "500",
    status: "active",
    ...overrides,
  };
}

function whForm(
  overrides: Partial<WarehouseFormValues> = {},
): WarehouseFormValues {
  return {
    code: "WH-OPS-A",
    nameEn: "Ops A",
    nameAr: "عمليات أ",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

describe("inventory-operations projections", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
  });

  it("movement KPIs split in/out/transfer/adjustment", () => {
    const item = createItem(itemForm());
    const a = createWarehouse(whForm());
    const b = createWarehouse(
      whForm({ code: "WH-OPS-B", nameEn: "B", nameAr: "ب" }),
    );
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 20 });
    issueStock({ warehouseId: a.id, itemId: item.id, qty: 5 });
    transferStock({
      fromWarehouseId: a.id,
      toWarehouseId: b.id,
      itemId: item.id,
      qty: 6,
      operationId: "kpi-xfer",
    });
    issueStock({
      warehouseId: a.id,
      itemId: item.id,
      qty: 2,
      type: "adjustment",
      referenceType: "adjust-down",
      operationId: "kpi-adj",
    });
    const kpis = buildOperationsMovementKpis(listStockMovements());
    assert.equal(kpis.totalMovements, 5);
    // receipt + transfer_in only (adjustments are typed "adjustment", not issue/receipt)
    assert.equal(kpis.qtyIn, 20 + 6);
    assert.equal(kpis.qtyOut, 5 + 6);
    assert.equal(kpis.transferQty, 6);
    assert.equal(kpis.adjustmentQty, 2);
  });

  it("transfer ops KPIs and listTransfersForOps", () => {
    const item = createItem(itemForm({ itemCode: "ITM-XFER-KPI" }));
    const a = createWarehouse(whForm({ code: "WH-X-A" }));
    const b = createWarehouse(
      whForm({ code: "WH-X-B", nameEn: "B", nameAr: "ب" }),
    );
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 10 });
    transferStock({
      fromWarehouseId: a.id,
      toWarehouseId: b.id,
      itemId: item.id,
      qty: 4,
      operationId: "xfer-kpi-1",
    });
    const rows = listTransfersForOps(
      listStockMovements(),
      listWarehouses(),
      listItems(),
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.status, "complete");
    assert.equal(rows[0]!.qty, 4);
    const kpis = buildTransferOpsKpis(rows);
    assert.equal(kpis.totalTransfers, 1);
    assert.equal(kpis.completedTransfers, 1);
    assert.equal(kpis.totalQty, 4);
  });

  it("adjustment direction + KPIs from adjust-up/down refs", () => {
    assert.equal(
      adjustmentDirectionFromMovement({
        referenceType: "adjust-up",
        reason: "",
      }),
      "increase",
    );
    assert.equal(
      adjustmentDirectionFromMovement({
        referenceType: "adjust-down",
        reason: "",
      }),
      "decrease",
    );
    const item = createItem(itemForm({ itemCode: "ITM-ADJ-KPI" }));
    const wh = createWarehouse(whForm({ code: "WH-ADJ-KPI" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 30 });
    issueStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 3,
      type: "adjustment",
      referenceType: "adjust-down",
      reason: "physical diff=-3",
      operationId: "adj-kpi-down",
    });
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 1,
      type: "adjustment",
      referenceType: "adjust-up",
      reason: "found diff=+1",
      operationId: "adj-kpi-up",
    });
    const rows = buildAdjustmentReport(
      listStockMovements(),
      listWarehouses(),
      listItems(),
    );
    const kpis = buildAdjustmentOpsKpis(rows);
    assert.equal(kpis.totalAdjustments, 2);
    assert.equal(kpis.positiveCount, 1);
    assert.equal(kpis.negativeCount, 1);
    assert.equal(kpis.positiveQty, 1);
    assert.equal(kpis.negativeQty, 3);
  });

  it("stock-adjustments workspace list includes manual receive/issue", () => {
    const item = createItem(itemForm({ itemCode: "ITM-UI-RECV" }));
    const wh = createWarehouse(whForm({ code: "WH-UI-RECV" }));
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 10,
      type: "receipt",
      referenceType: "manual-receive",
      reason: "Chrome QA receive",
      operationId: "ui-receive-test-1",
    });
    issueStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 2,
      type: "issue",
      referenceType: "manual-issue",
      reason: "Chrome QA issue",
      operationId: "ui-issue-test-1",
    });
    // Goods-receipt style noise must stay out of the workspace list.
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 5,
      type: "receipt",
      referenceType: "goods-receipt",
      referenceId: "GR-NOISE",
      reason: "PO receive",
      operationId: "gr-noise-1",
    });
    const adjustmentOnly = buildAdjustmentReport(
      listStockMovements(),
      listWarehouses(),
      listItems(),
    );
    assert.equal(adjustmentOnly.length, 0);
    const workspace = buildAdjustmentReport(
      listStockMovements(),
      listWarehouses(),
      listItems(),
      {
        types: ["receipt", "issue", "adjustment"],
        workspaceOnly: true,
      },
    );
    assert.equal(workspace.length, 2);
    assert.equal(workspace.filter((r) => r.direction === "increase").length, 1);
    assert.equal(workspace.filter((r) => r.direction === "decrease").length, 1);
    assert.ok(
      workspace.every((r) => !r.referenceType.includes("goods-receipt")),
    );
  });

  it("withBalanceBefore derives prior qty for receipts/issues", () => {
    const item = createItem(itemForm({ itemCode: "ITM-BAL" }));
    const wh = createWarehouse(whForm({ code: "WH-BAL" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 10 });
    issueStock({ warehouseId: wh.id, itemId: item.id, qty: 3 });
    const report = buildStockMovementReport(
      listStockMovements(),
      listWarehouses(),
      listItems(),
    );
    const withBefore = withBalanceBefore(report);
    const issueRow = withBefore.find((r) => r.type === "issue");
    assert.ok(issueRow);
    assert.equal(issueRow!.balanceAfter, 7);
    assert.equal(issueRow!.balanceBefore, 10);
  });

  it("inventory status slices use min stock bands", () => {
    const ok = createItem(itemForm({ itemCode: "ITM-OK", minStock: "2" }));
    const low = createItem(itemForm({ itemCode: "ITM-LOW", minStock: "10" }));
    const out = createItem(itemForm({ itemCode: "ITM-OUT", minStock: "1" }));
    const wh = createWarehouse(whForm({ code: "WH-STATUS" }));
    receiveStock({ warehouseId: wh.id, itemId: ok.id, qty: 20 });
    receiveStock({ warehouseId: wh.id, itemId: low.id, qty: 3 });
    receiveStock({ warehouseId: wh.id, itemId: out.id, qty: 1 });
    issueStock({ warehouseId: wh.id, itemId: out.id, qty: 1 });
    const slices = buildInventoryStatusSlices(listStockBalances(), listItems());
    assert.equal(slices.available, 1);
    assert.equal(slices.low, 1);
    assert.equal(slices.out, 1);
  });
});

describe("inventory operations E2E scenarios", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
  });

  it("scenario: manual receipt then issue across item + warehouses", () => {
    const item = createItem(itemForm({ itemCode: "ITM-E2E-1" }));
    const wh = createWarehouse(whForm({ code: "WH-E2E-1" }));
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 20,
      operationId: "e2e-recv-20",
    });
    assert.equal(getStockQty(wh.id, item.id), 20);
    assert.equal(sumStockQtyForItem(item.id), 20);
    issueStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 5,
      operationId: "e2e-issue-5",
    });
    assert.equal(getStockQty(wh.id, item.id), 15);
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 20,
      operationId: "e2e-recv-20",
    });
    assert.equal(getStockQty(wh.id, item.id), 15);
  });

  it("scenario: transfer A→B keeps company total", () => {
    const item = createItem(itemForm({ itemCode: "ITM-E2E-X" }));
    const a = createWarehouse(whForm({ code: "WH-E2E-A" }));
    const b = createWarehouse(
      whForm({ code: "WH-E2E-B", nameEn: "B", nameAr: "ب" }),
    );
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 15 });
    receiveStock({ warehouseId: b.id, itemId: item.id, qty: 4 });
    transferStockBatch({
      fromWarehouseId: a.id,
      toWarehouseId: b.id,
      operationId: "e2e-batch-xfer",
      lines: [{ itemId: item.id, qty: 6 }],
    });
    assert.equal(getStockQty(a.id, item.id), 9);
    assert.equal(getStockQty(b.id, item.id), 10);
    assert.equal(sumStockQtyForItem(item.id), 19);
  });

  it("scenario: count adjustment 30→27 posts −3 once", () => {
    const item = createItem(itemForm({ itemCode: "ITM-E2E-ADJ" }));
    const wh = createWarehouse(whForm({ code: "WH-E2E-ADJ" }));
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 30 });
    const system = getStockQty(wh.id, item.id);
    const counted = 27;
    const diff = counted - system;
    assert.equal(diff, -3);
    issueStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: Math.abs(diff),
      type: "adjustment",
      referenceType: "adjust-down",
      reason: `physical diff=${diff}`,
      operationId: "e2e-adj-27",
    });
    assert.equal(getStockQty(wh.id, item.id), 27);
    issueStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: Math.abs(diff),
      type: "adjustment",
      referenceType: "adjust-down",
      reason: `physical diff=${diff}`,
      operationId: "e2e-adj-27",
    });
    assert.equal(getStockQty(wh.id, item.id), 27);
  });

  it("scenario: invalid ops do not corrupt stock", () => {
    const item = createItem(itemForm({ itemCode: "ITM-E2E-BAD" }));
    const a = createWarehouse(whForm({ code: "WH-E2E-BAD-A" }));
    const b = createWarehouse(
      whForm({ code: "WH-E2E-BAD-B", nameEn: "B", nameAr: "ب" }),
    );
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 4 });

    assert.throws(
      () => issueStock({ warehouseId: a.id, itemId: item.id, qty: 0 }),
      (err: unknown) => err instanceof StockError,
    );
    assert.throws(
      () => issueStock({ warehouseId: a.id, itemId: item.id, qty: -1 }),
      (err: unknown) => err instanceof StockError,
    );
    assert.throws(
      () =>
        issueStock({ warehouseId: a.id, itemId: item.id, qty: 99 }),
      (err: unknown) =>
        err instanceof StockError && err.code === "insufficient-stock",
    );
    assert.throws(
      () =>
        transferStock({
          fromWarehouseId: a.id,
          toWarehouseId: a.id,
          itemId: item.id,
          qty: 1,
        }),
      (err: unknown) =>
        err instanceof StockError && err.code === "same-warehouse",
    );
    assert.equal(getStockQty(a.id, item.id), 4);
    assert.equal(getStockQty(b.id, item.id), 0);
  });
});
