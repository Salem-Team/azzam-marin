import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  allTimePeriod,
  buildBalanceTrail,
  buildLedgerRows,
  buildMovementRecord,
  buildMovementsHub,
  counterpartyWarehouseId,
  findTransferCounterpart,
  transferDocumentId,
} from "@/lib/inventory/stock-movements-hub";
import type { StockMovement } from "@/lib/inventory-stock-store";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseStockBalance } from "@/types/warehouse";

function item(id: string, code: string, costUsd: number | null): CatalogItem {
  return {
    id,
    itemCode: code,
    nameEn: `Item ${code}`,
    nameAr: `صنف ${code}`,
    partNumber: `PN-${code}`,
    oemNumber: null,
    barcode: null,
    costUsd,
    costEgp: costUsd == null ? null : costUsd * 50,
    minStock: 0,
  } as unknown as CatalogItem;
}

function mv(p: Partial<StockMovement> & Pick<StockMovement, "id" | "type" | "warehouseId" | "qty" | "createdAt">): StockMovement {
  return { itemId: "i1", reason: "", ...p };
}

const items = [item("i1", "A", 10), item("i2", "B", null)];
const balances: WarehouseStockBalance[] = [
  { warehouseId: "wa", itemId: "i1", qty: 13, updatedAt: "2026-03-05" },
  { warehouseId: "wb", itemId: "i1", qty: 3, updatedAt: "2026-03-05" },
  { warehouseId: "wa", itemId: "i2", qty: 1, updatedAt: "2026-03-05" },
];
const movements: StockMovement[] = [
  mv({ id: "r1", type: "receipt", warehouseId: "wa", qty: 10, createdAt: "2026-03-01T08:00:00.000Z", referenceType: "goods-receipt", referenceId: "GR-1" }),
  mv({ id: "t1o", type: "transfer_out", warehouseId: "wa", toWarehouseId: "wb", qty: 3, createdAt: "2026-03-02T08:00:00.000Z", operationId: "x:out" }),
  mv({ id: "t1i", type: "transfer_in", warehouseId: "wb", qty: 3, createdAt: "2026-03-02T08:00:00.000Z", operationId: "x:in" }),
  mv({ id: "s1", type: "issue", warehouseId: "wa", qty: 2, createdAt: "2026-03-03T08:00:00.000Z" }),
  mv({ id: "a1", type: "adjustment", warehouseId: "wa", qty: 4, createdAt: "2026-03-04T08:00:00.000Z", reason: "Found in bay" }),
  mv({ id: "r2", type: "receipt", warehouseId: "wa", itemId: "i2", qty: 1, createdAt: "2026-02-10T08:00:00.000Z" }),
];
const march = { from: "2026-03-01", to: "2026-03-31" };

describe("stock movements hub", () => {
  it("excludes transfer legs from company inbound/outbound and counts a transfer once", () => {
    const hub = buildMovementsHub({ movements, period: march });
    assert.equal(hub.totals.movements, 5);
    assert.equal(hub.totals.inbound, 14); // receipt 10 + adjustment +4
    assert.equal(hub.totals.outbound, 2);
    assert.equal(hub.totals.net, 12);
    assert.equal(hub.totals.transfers, 1);
    assert.equal(hub.totals.transferQty, 3);
    assert.equal(hub.totals.adjustments, 1);
    assert.equal(hub.byType.transfer_in.count, 1);
  });

  it("per-warehouse activity includes transfer legs", () => {
    const hub = buildMovementsHub({ movements, period: march });
    const wa = hub.byWarehouse.find((w) => w.warehouseId === "wa")!;
    const wb = hub.byWarehouse.find((w) => w.warehouseId === "wb")!;
    assert.equal(wa.outbound, 5); // transfer 3 + issue 2
    assert.equal(wb.inbound, 3);
  });

  it("trend uses daily buckets for a month and ignores transfers", () => {
    const hub = buildMovementsHub({ movements, period: march });
    assert.equal(hub.trendBucket, "day");
    const d2 = hub.trend.find((p) => p.key === "2026-03-02")!;
    assert.equal(d2.inbound + d2.outbound, 0);
  });

  it("balance trail anchors on current balances and walks backwards", () => {
    const trail = buildBalanceTrail(movements, balances);
    // wa/i1: current 13 ← a1 +4 (before 9) ← s1 −2 (before 11) ← t1o −3 (before 14) ← r1 +10 (before 4)
    assert.deepEqual(trail.get("a1"), { before: 9, after: 13 });
    assert.deepEqual(trail.get("s1"), { before: 11, after: 9 });
    assert.deepEqual(trail.get("r1"), { before: 4, after: 14 });
    assert.deepEqual(trail.get("t1i"), { before: 0, after: 3 });
  });

  it("ledger filters by group, warehouse, item and query", () => {
    assert.equal(buildLedgerRows({ movements, balances, items, filters: { group: "transfer" } }).length, 2);
    assert.equal(buildLedgerRows({ movements, balances, items, filters: { warehouseId: "wb" } }).length, 1);
    assert.equal(buildLedgerRows({ movements, balances, items, filters: { itemId: "i2" } }).length, 1);
    assert.equal(buildLedgerRows({ movements, balances, items, filters: { query: "gr-1" } })[0]!.movement.id, "r1");
    assert.equal(buildLedgerRows({ movements, balances, items, filters: { query: "PN-B" } })[0]!.movement.id, "r2");
    const rows = buildLedgerRows({ movements, balances, items, filters: { period: march } });
    assert.equal(rows[0]!.movement.id, "a1"); // newest first
  });

  it("values priced items only", () => {
    const rows = buildLedgerRows({ movements, balances, items });
    assert.equal(rows.find((r) => r.movement.id === "r1")!.valueUsd, 100);
    assert.equal(rows.find((r) => r.movement.id === "r2")!.valueUsd, null);
  });

  it("pairs transfer legs and resolves the document id", () => {
    const out = movements.find((m) => m.id === "t1o")!;
    const inn = movements.find((m) => m.id === "t1i")!;
    assert.equal(findTransferCounterpart(out, movements)?.id, "t1i");
    assert.equal(findTransferCounterpart(inn, movements)?.id, "t1o");
    assert.equal(counterpartyWarehouseId(inn, movements), "wa");
    assert.equal(transferDocumentId(out), "x");
    assert.equal(transferDocumentId({ ...out, referenceType: "transfer-batch", referenceId: "B-1" }), "B-1");
    assert.equal(transferDocumentId(movements[0]!), null);
  });

  it("pairs legs without operation ids by ref/item/qty/time", () => {
    const o = mv({ id: "o", type: "transfer_out", warehouseId: "wa", toWarehouseId: "wb", qty: 1, createdAt: "2026-03-09T08:00:00.000Z" });
    const i = mv({ id: "i", type: "transfer_in", warehouseId: "wb", qty: 1, createdAt: "2026-03-09T08:00:01.000Z" });
    const decoy = mv({ id: "d", type: "transfer_in", warehouseId: "wc", qty: 1, createdAt: "2026-03-09T08:00:01.000Z" });
    assert.equal(findTransferCounterpart(o, [decoy, o, i])?.id, "i");
  });

  it("builds a movement record with history scoped to item + warehouse", () => {
    const rec = buildMovementRecord({ movementId: "s1", movements, balances, items })!;
    assert.equal(rec.row.signedQty, -2);
    assert.equal(rec.currentQty, 13);
    assert.deepEqual(rec.history.map((r) => r.movement.id), ["a1", "t1o", "r1"]);
    assert.equal(rec.itemMovementCount, 4);
    assert.equal(rec.itemBalances.length, 2);
    const t = buildMovementRecord({ movementId: "t1i", movements, balances, items })!;
    assert.equal(t.counterpart?.id, "t1o");
    assert.equal(t.row.counterpartyWarehouseId, "wa");
    assert.equal(buildMovementRecord({ movementId: "nope", movements, balances, items }), null);
  });

  it("all-time period starts at the earliest movement", () => {
    assert.deepEqual(allTimePeriod(movements, "2026-12-12"), { from: "2026-02-10", to: "2026-12-12" });
    assert.equal(allTimePeriod([], "2026-12-12").from, "2026-01-01");
  });
});
