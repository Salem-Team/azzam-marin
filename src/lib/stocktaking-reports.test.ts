import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetInventoryStockStoreForTests,
  getStockQty,
  listStockMovements,
  receiveStock,
} from "@/lib/inventory-stock-store";
import {
  __resetItemsStoreForTests,
  createItem,
} from "@/lib/items-store";
import {
  buildDashboardStocktakingKpis,
  countUniquePostedStocktakingAdjustments,
} from "@/lib/stocktaking-integration";
import {
  buildStocktakingAdjustmentHistoryReport,
  buildStocktakingItemHistoryReport,
  buildStocktakingKpisForPeriod,
  buildStocktakingSummaryReport,
  buildStocktakingVarianceReport,
  buildStocktakingWarehouseReport,
  exportStocktakingSummaryCsv,
  exportStocktakingVarianceReportCsv,
  filterStocktakingSessions,
} from "@/lib/stocktaking-reports";
import {
  __resetStocktakingStoreForTests,
  applyStocktakingSession,
  approveStocktakingSession,
  cancelStocktakingSession,
  completeStocktakingCounting,
  createStocktakingSession,
  setStocktakingLineCount,
  submitStocktakingSession,
  listStocktakingSessions,
} from "@/lib/stocktaking-store";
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
    itemCode: "ITM-STK-RPT",
    nameEn: "Report Stock Item",
    nameAr: "صنف جرد تقرير",
    itemType: "spare_part",
    unitOfMeasure: "pcs",
    minStock: "1",
    costUsd: "10",
    costEgp: "500",
    status: "active",
    ...overrides,
  };
}

function warehouseForm(
  overrides: Partial<WarehouseFormValues> = {},
): WarehouseFormValues {
  return {
    code: "WH-STK-R",
    nameEn: "Report WH",
    nameAr: "مخزن تقرير",
    kind: "main",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

describe("stocktaking dashboard + reports", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetInventoryStockStoreForTests();
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests();
    __resetStocktakingStoreForTests();
  });

  function seedPostedSession(opts?: {
    physical?: number;
    cancel?: boolean;
  }) {
    const wh = createWarehouse(warehouseForm());
    const item = createItem(
      itemForm({ itemCode: `ITM-${crypto.randomUUID().slice(0, 8)}` }),
    );
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 100,
      reason: "seed",
      operationId: `seed:${item.id}`,
    });
    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    // create() already starts counting (in_progress)
    const live = getStockQty(wh.id, item.id);
    assert.equal(live, 100);
    const line = listStocktakingSessions().find((s) => s.id === session.id)!
      .lines[0]!;
    setStocktakingLineCount(
      session.id,
      line.id,
      opts?.physical ?? 95,
    );
    completeStocktakingCounting(session.id);
    submitStocktakingSession(session.id);
    if (opts?.cancel) {
      cancelStocktakingSession(session.id);
      return { wh, item, sessionId: session.id };
    }
    approveStocktakingSession(session.id);
    applyStocktakingSession(session.id);
    return { wh, item, sessionId: session.id };
  }

  it("dashboard KPIs: cancelled excluded; posted unique; draft not posted", () => {
    const wh = createWarehouse(warehouseForm());
    const item = createItem(itemForm());
    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 50,
      reason: "seed",
      operationId: "seed-a",
    });

    const cancelled = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
    });
    const cLine = listStocktakingSessions().find((s) => s.id === cancelled.id)!
      .lines[0]!;
    setStocktakingLineCount(cancelled.id, cLine.id, 40);
    completeStocktakingCounting(cancelled.id);
    submitStocktakingSession(cancelled.id);
    cancelStocktakingSession(cancelled.id);

    const draft = createStocktakingSession({
      kind: "surprise",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
      operationId: "stk-create-draft-like",
    });
    // Leave as in_progress (counts toward active) without posting
    void draft;

    const active = createStocktakingSession({
      kind: "periodic",
      warehouseId: wh.id,
      scopeMode: "ledger_all",
      operationId: "stk-create-active",
    });
    const aLine = listStocktakingSessions().find((s) => s.id === active.id)!
      .lines[0]!;
    setStocktakingLineCount(active.id, aLine.id, 45);
    completeStocktakingCounting(active.id);
    submitStocktakingSession(active.id);
    approveStocktakingSession(active.id);
    applyStocktakingSession(active.id);

    // Retry apply must not duplicate posted adjustment
    applyStocktakingSession(active.id);

    const kpis = buildDashboardStocktakingKpis(listStocktakingSessions());
    assert.equal(kpis.completedSessions, 1);
    assert.equal(kpis.postedAdjustments, 1);
    assert.equal(
      countUniquePostedStocktakingAdjustments(),
      1,
      "duplicate apply protected",
    );
    assert.ok(kpis.activeSessions >= 1); // draft counts as active
    assert.equal(
      listStockMovements().filter(
        (m) => m.referenceType === "stocktaking" && m.type === "adjustment",
      ).length,
      1,
    );

    // Cancelled must not inflate unresolved session count as active operational
    const cancelledSession = listStocktakingSessions().find(
      (s) => s.id === cancelled.id,
    )!;
    assert.equal(cancelledSession.status, "cancelled");
  });

  it("report filters + warehouse/item/adjustment accuracy", () => {
    const { wh, item, sessionId } = seedPostedSession({ physical: 90 });
    const sessions = listStocktakingSessions();
    const summary = buildStocktakingSummaryReport(sessions, {
      warehouseId: wh.id,
    });
    assert.equal(summary.totalSessions, 1);
    assert.equal(summary.postedAdjustments, 1);
    assert.ok(summary.varianceItems >= 1);

    const variance = buildStocktakingVarianceReport(sessions, {
      warehouseId: wh.id,
      varianceType: "negative",
    });
    assert.ok(variance.length >= 1);
    assert.equal(variance[0]!.warehouseId, wh.id);

    const whReport = buildStocktakingWarehouseReport(sessions, {}, [wh.id]);
    assert.equal(whReport.length, 1);
    assert.equal(whReport[0]!.postedAdjustments, 1);

    const history = buildStocktakingItemHistoryReport(sessions, {
      itemId: item.id,
    });
    assert.ok(history.some((r) => r.sessionId === sessionId));

    const adj = buildStocktakingAdjustmentHistoryReport(sessions, {
      warehouseId: wh.id,
    });
    assert.equal(adj.length, 1);
    assert.equal(adj[0]!.sessionId, sessionId);

    const filtered = filterStocktakingSessions(sessions, {
      status: "applied",
    });
    assert.equal(filtered.length, 1);

    const csv = exportStocktakingVarianceReportCsv(
      variance,
      "en",
      () => "WH",
    );
    assert.match(csv, /sessionNumber/);
    assert.match(csv, /90|snapshotQty/);

    const summaryCsv = exportStocktakingSummaryCsv(summary, "ar");
    assert.ok(summaryCsv.startsWith("\uFEFF"));
  });

  it("dashboard KPIs agree with summary report for same session set", () => {
    seedPostedSession({ physical: 100 });
    const sessions = listStocktakingSessions();
    const kpis = buildStocktakingKpisForPeriod(sessions);
    const summary = buildStocktakingSummaryReport(sessions);
    assert.equal(kpis.completedSessions, summary.byStatus.applied);
    assert.equal(kpis.postedAdjustments, summary.postedAdjustments);
    assert.equal(kpis.periodicSessions, summary.periodicSessions);
  });

  it("EN/AR CSV headers differ and BOM for Arabic", () => {
    seedPostedSession();
    const summary = buildStocktakingSummaryReport(listStocktakingSessions());
    const en = exportStocktakingSummaryCsv(summary, "en");
    const ar = exportStocktakingSummaryCsv(summary, "ar");
    assert.ok(en.includes("Metric"));
    assert.ok(ar.includes("المقياس"));
    assert.ok(ar.startsWith("\uFEFF"));
  });
});
