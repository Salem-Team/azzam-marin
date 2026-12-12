import assert from "node:assert/strict";
import { describe, it } from "node:test";

if (typeof globalThis.localStorage === "undefined") {
  const mem = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  } as Storage;
}

import {
  buildInventoryHubReport,
  buildInventoryItemReport,
  buildLedger,
  idleBucketOf,
  inventoryReportItemHref,
  inventoryReportPeriodHref,
  inventoryReportWarehouseHref,
  inventorySeriesFor,
  signedMovementQty,
  unitValueFor,
  type InventoryData,
} from "@/lib/inventory-reports-hub";
import type { StockMovement } from "@/lib/inventory-stock-store";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord } from "@/types/warehouse";

const STAMP = "2026-01-01T00:00:00.000Z";

function item(id: string, costUsd: number, costEgp: number | null, minStock = 0): CatalogItem {
  return {
    id,
    itemCode: id.toUpperCase(),
    nameEn: id,
    nameAr: id,
    minStock,
    costUsd,
    costEgp,
    status: "active",
  } as unknown as CatalogItem;
}

function wh(id: string): WarehouseRecord {
  return { id, code: id.toUpperCase(), nameEn: id, nameAr: id, kind: "main", status: "active", addressEn: "", addressAr: "", notes: "", createdAt: STAMP, updatedAt: STAMP } as WarehouseRecord;
}

let seq = 0;
function mv(p: Omit<Partial<StockMovement>, "id"> & Pick<StockMovement, "type" | "warehouseId" | "itemId" | "qty" | "createdAt">): StockMovement {
  seq += 1;
  return { id: `m-${String(seq).padStart(3, "0")}`, reason: "", ...p };
}

/*
 * wh-a / item-1: +100 (Jan 10) −30 (Feb 05) transfer −20 → wh-b (Mar 01) adjust down 5 (Mar 15) → 45
 * wh-b / item-1: +20 transfer in (Mar 01) −8 issue (Apr 02) → 12
 * wh-a / item-2: +10 (Mar 20) — no cost → unpriced
 */
const MOVES: StockMovement[] = [
  mv({ type: "receipt", warehouseId: "wh-a", itemId: "item-1", qty: 100, createdAt: "2026-01-10T09:00:00.000Z" }),
  mv({ type: "issue", warehouseId: "wh-a", itemId: "item-1", qty: 30, createdAt: "2026-02-05T09:00:00.000Z" }),
  mv({ type: "transfer_out", warehouseId: "wh-a", toWarehouseId: "wh-b", itemId: "item-1", qty: 20, operationId: "x1:out", createdAt: "2026-03-01T09:00:00.000Z" }),
  mv({ type: "transfer_in", warehouseId: "wh-b", itemId: "item-1", qty: 20, operationId: "x1:in", createdAt: "2026-03-01T09:00:01.000Z" }),
  mv({ type: "adjustment", warehouseId: "wh-a", itemId: "item-1", qty: 5, reason: "Stocktaking ST-1 line=l1 diff=-5", referenceType: "stocktaking", createdAt: "2026-03-15T09:00:00.000Z" }),
  mv({ type: "receipt", warehouseId: "wh-a", itemId: "item-2", qty: 10, createdAt: "2026-03-20T09:00:00.000Z" }),
  mv({ type: "issue", warehouseId: "wh-b", itemId: "item-1", qty: 8, createdAt: "2026-04-02T09:00:00.000Z" }),
];

const DATA: InventoryData = {
  balances: [
    { warehouseId: "wh-a", itemId: "item-1", qty: 45, updatedAt: STAMP },
    { warehouseId: "wh-b", itemId: "item-1", qty: 12, updatedAt: STAMP },
    { warehouseId: "wh-a", itemId: "item-2", qty: 10, updatedAt: STAMP },
  ],
  movements: MOVES,
  items: [item("item-1", 10, 500, 20), item("item-2", 0, null)],
  warehouses: [wh("wh-a"), wh("wh-b")],
  sessions: [],
  egpPerUsd: 50,
  today: "2026-06-30",
};

const YEAR = { from: "2026-01-01", to: "2026-12-31", currency: "USD" as const };

describe("inventory-reports-hub · ledger", () => {
  it("reads adjustment sign from the movement and flags inferred ones", () => {
    assert.deepEqual(signedMovementQty({ type: "adjustment", qty: 5, reason: "diff=-5", referenceType: "stocktaking" }), { signed: -5, inferred: false });
    assert.deepEqual(signedMovementQty({ type: "adjustment", qty: 3, reason: "", referenceType: "adjust-up" }), { signed: 3, inferred: false });
    assert.equal(signedMovementQty({ type: "adjustment", qty: 2, reason: "damaged", referenceType: "" }).inferred, true);
    assert.equal(signedMovementQty({ type: "transfer_out", qty: 4, reason: "", referenceType: "" }).signed, -4);
  });

  it("replays balances backwards from the live balance", () => {
    const rows = buildLedger(DATA, { itemId: "item-1", warehouseId: "wh-a" });
    assert.equal(rows[0]!.balanceAfter, 45);
    assert.equal(rows.at(-1)!.balanceBefore, 0);
    const adj = rows.find((r) => r.type === "adjustment")!;
    assert.equal(adj.balanceBefore, 50);
    assert.equal(adj.balanceAfter, 45);
    const tin = buildLedger(DATA, { warehouseId: "wh-b" }).find((r) => r.type === "transfer_in")!;
    assert.equal(tin.counterWarehouseId, "wh-a");
  });
});

describe("inventory-reports-hub · valuation (DEC-TA2-COST-01 estimate)", () => {
  it("uses the catalog cost of the report currency, converting only when missing", () => {
    assert.deepEqual(unitValueFor(item("a", 10, 500), "USD", 50), { unit: 10, converted: false });
    assert.deepEqual(unitValueFor(item("a", 10, 500), "EGP", 50), { unit: 500, converted: false });
    assert.deepEqual(unitValueFor(item("a", 10, null), "EGP", 50), { unit: 500, converted: true });
    assert.equal(unitValueFor(item("a", 10, null), "EGP", null), null);
    assert.equal(unitValueFor(item("a", 0, null), "USD", 50), null);
  });

  it("totals value from priced lines and counts unpriced lines", () => {
    const r = buildInventoryHubReport(YEAR, "month", DATA);
    assert.equal(r.totals.value, (45 + 12) * 10);
    assert.equal(r.totals.pricedLines, 2);
    assert.equal(r.totals.unpricedLines, 1);
    assert.equal(r.totals.fxMissingLines, 0);
    const egp = buildInventoryHubReport({ ...YEAR, currency: "EGP" }, "month", DATA);
    assert.equal(egp.totals.value, 57 * 500);
  });
});

describe("inventory-reports-hub · reconciliation (TA-11-04)", () => {
  it("closing − opening = in − out for the company and per warehouse", () => {
    const q1 = { ...YEAR, from: "2026-02-01", to: "2026-03-31" };
    const all = buildInventoryHubReport(q1, "month", DATA);
    // Opening (Jan 31): 100 on item-1. Closing (Mar 31): item-1 45 + 20, item-2 10.
    assert.equal(all.totals.opening, 100);
    assert.equal(all.totals.closing, 75);
    assert.equal(all.totals.closing - all.totals.opening, all.totals.flows.net);
    assert.equal(all.totals.flows.issues, 30);
    assert.equal(all.totals.flows.transfersOut, 20);
    assert.equal(all.totals.flows.transfersIn, 20);
    assert.equal(all.totals.flows.adjustDown, 5);

    for (const id of ["wh-a", "wh-b"]) {
      const r = buildInventoryHubReport({ ...q1, warehouseId: id }, "month", DATA);
      assert.equal(round(r.totals.closing - r.totals.opening), round(r.totals.flows.net), id);
    }
  });

  it("series buckets sum to the period flows and end on the closing balance", () => {
    const r = buildInventoryHubReport(YEAR, "month", DATA);
    const s = r.series;
    assert.equal(s.length, 12);
    assert.equal(s.reduce((a, p) => a + p.inQty, 0), r.totals.flows.inQty);
    assert.equal(s.reduce((a, p) => a + p.outQty, 0), r.totals.flows.outQty);
    assert.equal(s.at(-1)!.closing, r.totals.closing);
    assert.equal(s.find((p) => p.key === "2026-02")!.closing, 70);
    const weeks = inventorySeriesFor(r, "week");
    assert.equal(weeks.reduce((a, p) => a + p.net, 0), r.totals.flows.net);
  });

  it("item and warehouse rows reconcile with totals", () => {
    const r = buildInventoryHubReport(YEAR, "month", DATA);
    assert.equal(r.items.reduce((s, x) => s + x.qty, 0), r.totals.totalQty);
    assert.equal(r.warehouses.reduce((s, x) => s + x.qty, 0), r.totals.totalQty);
    assert.equal(r.warehouses.reduce((s, x) => s + (x.value ?? 0), 0), r.totals.value);
    assert.equal(Math.round(r.items.reduce((s, x) => s + x.sharePct, 0)), 100);
    const i1 = r.items.find((x) => x.itemId === "item-1")!;
    assert.equal(i1.qty, 57);
    assert.equal(i1.issues, 38);
    assert.equal(i1.warehouses, 2);
  });
});

describe("inventory-reports-hub · item report", () => {
  it("per-warehouse balances, flows, turnover and idle age", () => {
    const r = buildInventoryItemReport("item-1", YEAR, "month", DATA);
    assert.equal(r.qty, 57);
    assert.equal(r.value, 570);
    assert.equal(r.opening, 0);
    assert.equal(r.closing, 57);
    assert.equal(r.flows.issues, 38);
    assert.equal(r.warehouses.length, 2);
    assert.equal(r.warehouses.reduce((s, w) => s + w.qty, 0), r.qty);
    for (const w of r.warehouses) assert.equal(round(w.closing - w.opening), round(w.inQty - w.outQty));
    // avg stock (0 + 57) / 2 → 38 / 28.5
    assert.equal(r.turnover, 1.33);
    assert.equal(r.daysIdle, 89);
    assert.equal(r.slowClass, "slow");
    assert.equal(idleBucketOf(r.daysIdle), "d90");
    assert.equal(r.status, "available");
  });

  it("an unknown item has no history", () => {
    const r = buildInventoryItemReport("nope", YEAR, "month", DATA);
    assert.equal(r.hasHistory, false);
    assert.equal(r.unpriced, "cost");
  });
});

describe("inventory-reports-hub · routes", () => {
  it("carries filters and drops the range on period links", () => {
    const q = { from: "2026-01-01", to: "2026-03-31", warehouseId: "wh-a", currency: "EGP" as const };
    assert.equal(inventoryReportItemHref("item 1", q), "/reports/inventory/items/item%201?from=2026-01-01&to=2026-03-31&wh=wh-a&cur=EGP");
    assert.equal(inventoryReportWarehouseHref("wh-a", q), "/reports/inventory/warehouses/wh-a?from=2026-01-01&to=2026-03-31&cur=EGP");
    assert.equal(inventoryReportPeriodHref("2026-W05", q), "/reports/inventory/periods/2026-W05?wh=wh-a&cur=EGP");
  });
});

function round(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}
