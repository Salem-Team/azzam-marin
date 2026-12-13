/** DEC-TA3-D04 — numbered goods issue / receipt permits (legacy parity). */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getStockQty, listStockMovements } from "@/lib/inventory-stock-store";
import {
  __resetStockPermitsStoreForTests,
  createStockPermit,
  stockPermitVoidShortLines,
  voidStockPermit,
} from "@/lib/stock-permits-store";
import { setup, tryCode } from "@/lib/test-support/finance-fixture";

const base = { documentDate: "2026-03-01", party: "Workshop", reference: "", notes: "" };

describe("stock permits (DEC-TA3-D04)", () => {
  it("issues several lines under one number and voids them back", () => {
    const c = setup();
    __resetStockPermitsStoreForTests();
    const p = createStockPermit({ ...base, type: "issue", warehouseId: c.wh, lines: [{ itemId: c.itemA, qty: "5" }, { itemId: c.itemB, qty: "2" }, { itemId: c.itemA, qty: "1" }] });
    assert.equal(p.number, "ISS-0001");
    assert.equal(p.lines.length, 2); // duplicate item merged
    assert.equal(getStockQty(c.wh, c.itemA), 94);
    assert.equal(getStockQty(c.wh, c.itemB), 98);
    assert.equal(listStockMovements().filter((m) => m.referenceId === p.id).length, 2);
    const r = createStockPermit({ ...base, type: "receive", warehouseId: c.wh, lines: [{ itemId: c.itemC, qty: "10" }] });
    assert.equal(r.number, "RCV-0001");
    voidStockPermit(p.id);
    assert.equal(getStockQty(c.wh, c.itemA), 100);
    assert.equal(getStockQty(c.wh, c.itemB), 100);
  });

  it("refuses an issue above stock without moving any line", () => {
    const c = setup();
    __resetStockPermitsStoreForTests();
    assert.equal(
      tryCode(() => createStockPermit({ ...base, type: "issue", warehouseId: c.wh, lines: [{ itemId: c.itemA, qty: "5" }, { itemId: c.itemB, qty: "500" }] })),
      "throw:insufficient-stock",
    );
    assert.equal(getStockQty(c.wh, c.itemA), 100);
  });

  it("blocks voiding a receipt permit whose goods were already issued", () => {
    const c = setup();
    __resetStockPermitsStoreForTests();
    const r = createStockPermit({ ...base, type: "receive", warehouseId: c.wh, lines: [{ itemId: c.itemC, qty: "10" }] });
    createStockPermit({ ...base, type: "issue", warehouseId: c.wh, lines: [{ itemId: c.itemC, qty: "105" }] });
    assert.equal(stockPermitVoidShortLines(r).length, 1);
    assert.equal(tryCode(() => voidStockPermit(r.id)), "throw:insufficient-stock");
  });
});
