/**
 * REM-B / D7 + D8 (stocktaking and inventory reports).
 *  D7: snapshot 20, counted 18, 3 sold after the count → posts −2 (variance at
 *      count). After a later +2 adjustment the variance report showed null; it
 *      must keep showing the posted −2.
 *  D8: a receipt at 01:00 Cairo time (2026-11-09T23:00Z) belongs to local day
 *      2026-11-10 in the inventory hub, not to the UTC day 2026-11-09.
 */
process.env.TZ = "Africa/Cairo";

import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";

import { buildInventoryHubReport } from "@/lib/inventory-reports-hub";
import { getStockQty, issueStock, receiveStock } from "@/lib/inventory-stock-store";
import { buildStocktakingVarianceReport } from "@/lib/stocktaking-reports";
import {
  __resetStocktakingStoreForTests,
  applyStocktakingSession,
  approveStocktakingSession,
  completeStocktakingCounting,
  createStocktakingSession,
  setStocktakingLineCount,
  submitStocktakingSession,
} from "@/lib/stocktaking-store";
import { setup } from "@/lib/test-support/finance-fixture";

describe("stocktake variance report after later movements (D7)", () => {
  it("shows the posted adjustment", () => {
    const c = setup();
    __resetStocktakingStoreForTests();
    issueStock({ warehouseId: c.wh, itemId: c.itemA, qty: 80, type: "adjustment", reason: "to 20", referenceType: "adjust-down", operationId: "d7-to20" } as never);
    const stk = createStocktakingSession({ kind: "periodic", warehouseId: c.wh, scopeMode: "selected", itemIds: [c.itemA], notes: "", operationId: "d7-stk" } as never);
    assert.equal(stk.lines[0]!.systemQty, 20);
    setStocktakingLineCount(stk.id, stk.lines[0]!.id, 18);
    completeStocktakingCounting(stk.id);
    submitStocktakingSession(stk.id);
    approveStocktakingSession(stk.id);
    issueStock({ warehouseId: c.wh, itemId: c.itemA, qty: 3, type: "adjustment", reason: "sale after count", referenceType: "adjust-down", operationId: "d7-sale" } as never);
    assert.equal(applyStocktakingSession(stk.id).status, "applied");
    assert.equal(getStockQty(c.wh, c.itemA), 15);
    receiveStock({ warehouseId: c.wh, itemId: c.itemA, qty: 2, type: "adjustment", reason: "found", referenceType: "adjust-up", operationId: "d7-later" } as never);

    const row = buildStocktakingVarianceReport().find((r) => r.itemId === c.itemA)!;
    assert.equal(`${row.snapshotQty}/${row.physicalQty}`, "20/18");
    assert.equal(row.finalAdjustmentQty, -2);
  });
});

describe("inventory hub local day (D8)", () => {
  it("files a 01:00 Cairo receipt under the local day", () => {
    const c = setup();
    mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-09T23:00:00.000Z").getTime() });
    try {
      receiveStock({ warehouseId: c.wh, itemId: c.itemA, qty: 1, type: "receipt", reason: "tz", operationId: "d8-tz" } as never);
    } finally {
      mock.timers.reset();
    }
    const day = (d: string) =>
      buildInventoryHubReport({ from: d, to: d, currency: "USD", warehouseId: c.wh } as never).items.find((i) => i.itemId === c.itemA)?.inQty ?? 0;
    assert.equal(day("2026-11-10"), 1);
    assert.equal(day("2026-11-09"), 0);
  });
});
