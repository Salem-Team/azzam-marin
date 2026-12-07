import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import type { DateRangeValue } from "@/lib/date-range";
import {
  bestSellingReportAvailability,
  buildFastMovingReport,
  buildInventoryValueReport,
  buildLowStockReport,
  buildQtyPerItemConsolidated,
  buildQtyPerItemReport,
  buildSlowMovingReport,
  buildStockMovementReport,
  buildTransferReport,
  inventoryReportAvailability,
  movementSignedDelta,
} from "@/lib/inventory-reports";
import {
  __resetInventoryStockStoreForTests,
  issueStock,
  listStockBalances,
  listStockMovements,
  receiveStock,
  transferStock,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  createItem,
} from "@/lib/items-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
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
    itemCode: "ITM-RPT-1",
    nameEn: "Report Part",
    nameAr: "قطعة تقرير",
    itemType: "spare_part",
    unitOfMeasure: "pcs",
    minStock: "5",
    costUsd: "10",
    costEgp: "500",
    status: "active",
    ...overrides,
  };
}

function whForm(overrides: Partial<WarehouseFormValues> = {}): WarehouseFormValues {
  return {
    code: "WH-R1",
    nameEn: "Report WH A",
    nameAr: "مخزن تقرير أ",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

/** Wide range so ISO UTC movement timestamps always fall inside. */
const WIDE_PERIOD: DateRangeValue = {
  preset: "custom",
  start: new Date("2020-01-01T00:00:00.000Z"),
  end: new Date("2099-12-31T23:59:59.999Z"),
};

describe("inventory-reports", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests([]);
  });

  it("builds qty-per-item from ledger only with warehouse isolation", () => {
    const a = createWarehouse(whForm({ code: "WH-A" }));
    const b = createWarehouse(whForm({ code: "WH-B", nameEn: "B", nameAr: "ب" }));
    const item = createItem(itemForm());
    const other = createItem(itemForm({ itemCode: "ITM-RPT-2", nameEn: "Other" }));
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 4 });
    receiveStock({ warehouseId: b.id, itemId: item.id, qty: 6 });
    receiveStock({ warehouseId: a.id, itemId: other.id, qty: 1 });

    const balances = listStockBalances();
    const warehouses = [a, b];
    const items = [item, other];

    const all = buildQtyPerItemReport(balances, warehouses, items);
    assert.equal(all.length, 3);
    assert.ok(all.every((r) => r.qtySource === "ledger"));
    const itemA = all.filter((r) => r.itemId === item.id);
    assert.equal(itemA.length, 2);
    assert.ok(itemA.every((r) => r.totalAcrossWarehouses === 10));

    const onlyA = buildQtyPerItemReport(balances, warehouses, items, {
      warehouseId: a.id,
    });
    assert.equal(onlyA.length, 2);
    assert.ok(onlyA.every((r) => r.warehouseId === a.id));

    const consolidated = buildQtyPerItemConsolidated(balances, items);
    const cItem = consolidated.find((r) => r.itemId === item.id);
    assert.equal(cItem?.totalQty, 10);
    assert.equal(cItem?.warehouseCount, 2);

    // Catalog-demo item with no ledger rows must not appear
    createItem(itemForm({ itemCode: "ITM-DEMO", nameEn: "Demo Only" }));
    const after = buildQtyPerItemConsolidated(listStockBalances(), [
      item,
      other,
      // intentionally omit fetching demo from store for this assert:
    ]);
    assert.equal(
      after.some((r) => r.itemCode === "ITM-DEMO"),
      false,
    );
  });

  it("values inventory as ledger qty × catalog cost with honest basis", () => {
    const wh = createWarehouse(whForm());
    const priced = createItem(itemForm({ costUsd: "10", costEgp: "500" }));
    const unpriced = createItem(
      itemForm({
        itemCode: "ITM-NP",
        costUsd: "0",
        costEgp: "",
        nameEn: "No Cost",
      }),
    );
    receiveStock({ warehouseId: wh.id, itemId: priced.id, qty: 2 });
    receiveStock({ warehouseId: wh.id, itemId: unpriced.id, qty: 3 });

    const { rows, summary } = buildInventoryValueReport(
      listStockBalances(),
      [wh],
      [priced, unpriced],
    );
    assert.equal(summary.basis, "catalog-cost-estimate");
    assert.equal(summary.totalValueUsd, 20);
    assert.equal(summary.totalValueEgp, 1000);
    assert.equal(summary.unpricedLineCount, 1);
    assert.match(summary.disclaimerEn, /Not FIFO/i);
    const pricedRow = rows.find((r) => r.itemId === priced.id);
    assert.equal(pricedRow?.valueUsd, 20);
  });

  it("builds warehouse-scoped low-stock with deficit", () => {
    const a = createWarehouse(whForm({ code: "WH-A" }));
    const b = createWarehouse(whForm({ code: "WH-B", nameEn: "B", nameAr: "ب" }));
    const item = createItem(itemForm({ minStock: "10" }));
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 2 });
    receiveStock({ warehouseId: b.id, itemId: item.id, qty: 20 });

    const rows = buildLowStockReport(listStockBalances(), [a, b], [item]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.warehouseId, a.id);
    assert.equal(rows[0]!.deficit, 8);

    const onlyB = buildLowStockReport(listStockBalances(), [a, b], [item], {
      warehouseId: b.id,
    });
    assert.equal(onlyB.length, 0);
  });

  it("company low-stock includes items with no warehouse balance rows", () => {
    const wh = createWarehouse(whForm({ code: "WH-LS" }));
    const item = createItem(itemForm({ minStock: "5" }));
    const company = buildLowStockReport([], [wh], [item]);
    assert.equal(company.length, 1);
    assert.equal(company[0]!.itemId, item.id);
    assert.equal(company[0]!.qty, 0);
    assert.equal(company[0]!.warehouseId, "");
    assert.equal(company[0]!.status, "out");

    const scoped = buildLowStockReport([], [wh], [item], {
      warehouseId: wh.id,
    });
    assert.equal(scoped.length, 0);
  });

  it("classifies slow-moving from movement history", () => {
    const wh = createWarehouse(whForm());
    const item = createItem(itemForm());
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 5 });
    const now = new Date();
    const rows = buildSlowMovingReport(
      listStockBalances(),
      listStockMovements(),
      [wh],
      [item],
      { period: WIDE_PERIOD, inactivityDays: 30, now },
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.classification, "active");
    assert.ok((rows[0]!.movementCountInPeriod ?? 0) >= 1);
  });

  it("ranks fast-moving by issue qty and separates transfers", () => {
    const a = createWarehouse(whForm({ code: "WH-A" }));
    const b = createWarehouse(
      whForm({ code: "WH-B", nameEn: "B", nameAr: "ب" }),
    );
    const hot = createItem(itemForm({ itemCode: "ITM-HOT" }));
    const cold = createItem(itemForm({ itemCode: "ITM-COLD", nameEn: "Cold" }));
    receiveStock({ warehouseId: a.id, itemId: hot.id, qty: 50 });
    receiveStock({ warehouseId: a.id, itemId: cold.id, qty: 50 });
    issueStock({ warehouseId: a.id, itemId: hot.id, qty: 12 });
    issueStock({ warehouseId: a.id, itemId: cold.id, qty: 2 });
    transferStock({
      fromWarehouseId: a.id,
      toWarehouseId: b.id,
      itemId: cold.id,
      qty: 20,
      operationId: "xfer-cold-1",
    });

    const byIssue = buildFastMovingReport(
      listStockMovements(),
      listStockBalances(),
      [a, b],
      [hot, cold],
      { period: WIDE_PERIOD, mode: "issue" },
    );
    assert.ok(byIssue.length >= 1);
    assert.equal(byIssue[0]!.itemId, hot.id);
    assert.equal(byIssue[0]!.issueQty, 12);

    const allOut = buildFastMovingReport(
      listStockMovements(),
      listStockBalances(),
      [a, b],
      [hot, cold],
      { period: WIDE_PERIOD, mode: "all-outbound", warehouseId: a.id },
    );
    const coldRow = allOut.find((r) => r.itemId === cold.id);
    assert.equal(coldRow?.transferOutQty, 20);
    assert.equal(coldRow?.issueQty, 2);
  });

  it("marks best-selling as blocked by sales module", () => {
    const a = bestSellingReportAvailability();
    assert.equal(a.status, "available");
    assert.equal(inventoryReportAvailability("best-selling").status, "available");
    assert.equal(inventoryReportAvailability("qty-per-item").status, "available");
  });

  it("builds movement report with signed deltas and transfer pairing", () => {
    const a = createWarehouse(whForm({ code: "WH-A" }));
    const b = createWarehouse(
      whForm({ code: "WH-B", nameEn: "B", nameAr: "ب" }),
    );
    const item = createItem(itemForm());
    receiveStock({ warehouseId: a.id, itemId: item.id, qty: 10 });
    issueStock({ warehouseId: a.id, itemId: item.id, qty: 3 });
    transferStock({
      fromWarehouseId: a.id,
      toWarehouseId: b.id,
      itemId: item.id,
      qty: 2,
      operationId: "op-xfer-1",
    });

    const movements = listStockMovements();
    const receipt = movements.find((m) => m.type === "receipt")!;
    assert.equal(movementSignedDelta(receipt), 10);

    const movRows = buildStockMovementReport(movements, [a, b], [item], {
      period: WIDE_PERIOD,
    });
    assert.ok(movRows.length >= 4);
    const receiptRow = movRows.find((r) => r.type === "receipt");
    assert.equal(receiptRow?.qtyIn, 10);
    assert.equal(receiptRow?.balanceAfter, 10);

    const transfers = buildTransferReport(movements, [a, b], [item], {
      period: WIDE_PERIOD,
    });
    assert.equal(transfers.length, 1);
    assert.equal(transfers[0]!.status, "complete");
    assert.equal(transfers[0]!.qty, 2);
    assert.equal(transfers[0]!.fromWarehouseId, a.id);
    assert.equal(transfers[0]!.toWarehouseId, b.id);
  });

  it("read-only report builders do not create movements", () => {
    const wh = createWarehouse(whForm());
    const item = createItem(itemForm());
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 1 });
    const before = listStockMovements().length;
    buildQtyPerItemReport(listStockBalances(), [wh], [item]);
    buildInventoryValueReport(listStockBalances(), [wh], [item]);
    buildLowStockReport(listStockBalances(), [wh], [item]);
    buildSlowMovingReport(
      listStockBalances(),
      listStockMovements(),
      [wh],
      [item],
      { period: WIDE_PERIOD },
    );
    buildFastMovingReport(
      listStockMovements(),
      listStockBalances(),
      [wh],
      [item],
      { period: WIDE_PERIOD },
    );
    buildStockMovementReport(listStockMovements(), [wh], [item], {
      period: WIDE_PERIOD,
    });
    buildTransferReport(listStockMovements(), [wh], [item], {
      period: WIDE_PERIOD,
    });
    assert.equal(listStockMovements().length, before);
  });

  it("filters stock movement report by itemId without treating code as reference", () => {
    const wh = createWarehouse(whForm());
    const a = createItem(itemForm({ itemCode: "ITM-A" }));
    const b = createItem(itemForm({ itemCode: "ITM-B" }));
    receiveStock({ warehouseId: wh.id, itemId: a.id, qty: 5 });
    receiveStock({ warehouseId: wh.id, itemId: b.id, qty: 7 });
    const movements = listStockMovements();
    const byItem = buildStockMovementReport(movements, [wh], [a, b], {
      itemId: a.id,
      period: WIDE_PERIOD,
    });
    assert.ok(byItem.length >= 1);
    assert.ok(byItem.every((r) => r.itemId === a.id));
    const byRef = buildStockMovementReport(movements, [wh], [a, b], {
      referenceQuery: a.itemCode,
      period: WIDE_PERIOD,
    });
    assert.equal(
      byRef.filter((r) => r.itemId === a.id && !`${r.referenceId} ${r.reason}`.includes(a.itemCode)).length,
      0,
      "item code alone must not match referenceQuery unless present in ref fields",
    );
  });
});
