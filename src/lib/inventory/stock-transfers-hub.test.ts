import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildTransferDocuments,
  buildTransfersHub,
  filterTransferDocuments,
  findTransferDocument,
  shortTransferId,
} from "@/lib/inventory/stock-transfers-hub";
import type { StockMovement } from "@/lib/inventory-stock-store";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord } from "@/types/warehouse";

function item(id: string, code: string): CatalogItem {
  return { id, itemCode: code, nameEn: `${code} en`, nameAr: `${code} ar`, unitOfMeasure: "EA", imageSrc: null } as CatalogItem;
}

function wh(id: string): WarehouseRecord {
  return { id, code: id.toUpperCase(), nameEn: id, nameAr: id } as WarehouseRecord;
}

function mv(p: Partial<StockMovement> & Pick<StockMovement, "id" | "type" | "warehouseId" | "qty" | "createdAt">): StockMovement {
  return { itemId: "i1", reason: "", ...p };
}

const items = [item("i1", "A"), item("i2", "B")];
const warehouses = [wh("wh-a"), wh("wh-b"), wh("wh-c")];

const BATCH = "ui-batch-1a2b3c4d-1111-2222-3333-444455556666";
const movements: StockMovement[] = [
  // Batch: 2 lines a → b
  mv({ id: "b1o", type: "transfer_out", warehouseId: "wh-a", toWarehouseId: "wh-b", qty: 3, createdAt: "2026-03-05T10:00:00.000Z", referenceType: "transfer-batch", referenceId: BATCH, operationId: `${BATCH}:i1:out`, reason: "Rebalance" }),
  mv({ id: "b1i", type: "transfer_in", warehouseId: "wh-b", qty: 3, createdAt: "2026-03-05T10:00:00.000Z", referenceType: "transfer-batch", referenceId: BATCH, operationId: `${BATCH}:i1:in` }),
  mv({ id: "b2o", type: "transfer_out", warehouseId: "wh-a", toWarehouseId: "wh-b", itemId: "i2", qty: 2, createdAt: "2026-03-05T10:00:00.000Z", referenceType: "transfer-batch", referenceId: BATCH, operationId: `${BATCH}:i2:out` }),
  mv({ id: "b2i", type: "transfer_in", warehouseId: "wh-b", itemId: "i2", qty: 2, createdAt: "2026-03-05T10:00:00.000Z", referenceType: "transfer-batch", referenceId: BATCH, operationId: `${BATCH}:i2:in` }),
  // Single pair b → c
  mv({ id: "s1o", type: "transfer_out", warehouseId: "wh-b", toWarehouseId: "wh-c", qty: 1, createdAt: "2026-03-07T09:00:00.000Z", operationId: "x1:out" }),
  mv({ id: "s1i", type: "transfer_in", warehouseId: "wh-c", qty: 1, createdAt: "2026-03-07T09:00:00.000Z", operationId: "x1:in" }),
  // Unpaired out a → c, no operation id
  mv({ id: "u1o", type: "transfer_out", warehouseId: "wh-a", toWarehouseId: "wh-c", qty: 4, createdAt: "2026-02-01T09:00:00.000Z" }),
  // Unrelated receipt
  mv({ id: "r1", type: "receipt", warehouseId: "wh-a", qty: 50, createdAt: "2026-01-01T09:00:00.000Z" }),
];

describe("stock transfers hub", () => {
  const docs = buildTransferDocuments(movements, items);

  it("groups a batch into one document and keeps single pairs separate", () => {
    assert.equal(docs.length, 3);
    const batch = docs.find((d) => d.id === BATCH)!;
    assert.equal(batch.lines.length, 2);
    assert.equal(batch.units, 5);
    assert.equal(batch.unpairedLines, 0);
    assert.equal(batch.fromWarehouseId, "wh-a");
    assert.equal(batch.toWarehouseId, "wh-b");
    assert.equal(batch.reason, "Rebalance");
    assert.ok(docs.some((d) => d.id === "x1"));
  });

  it("orders newest first and flags unpaired legs", () => {
    assert.deepEqual(docs.map((d) => d.id), ["x1", BATCH, "u1o"]);
    const u = docs.find((d) => d.id === "u1o")!;
    assert.equal(u.unpairedLines, 1);
    assert.equal(u.lines[0]!.inMovementId, null);
  });

  it("resolves legacy ids (pair key, movement ids, batch reference)", () => {
    assert.equal(findTransferDocument(docs, BATCH)?.id, BATCH);
    assert.equal(findTransferDocument(docs, `${BATCH}:i2`)?.id, BATCH);
    assert.equal(findTransferDocument(docs, "b1i")?.id, BATCH);
    assert.equal(findTransferDocument(docs, "s1o")?.id, "x1");
    assert.equal(findTransferDocument(docs, "nope"), undefined);
    assert.equal(findTransferDocument(docs, "  "), undefined);
  });

  it("surfaces orphan inbound legs as unpaired documents", () => {
    const orphan = buildTransferDocuments([mv({ id: "o1", type: "transfer_in", warehouseId: "wh-b", qty: 2, createdAt: "2026-03-01T00:00:00.000Z" })], items);
    assert.equal(orphan.length, 1);
    assert.equal(orphan[0]!.unpairedLines, 1);
    assert.equal(orphan[0]!.fromWarehouseId, "");
  });

  it("builds period totals, routes, trend and per-warehouse flow", () => {
    const hub = buildTransfersHub({ documents: docs, warehouses, period: { from: "2026-03-01", to: "2026-03-31" } });
    assert.equal(hub.totals.documents, 2);
    assert.equal(hub.totals.lines, 3);
    assert.equal(hub.totals.units, 6);
    assert.equal(hub.totals.routes, 2);
    assert.equal(hub.totals.unpairedLines, 0);
    assert.equal(hub.totals.warehousesInvolved, 3);
    assert.equal(hub.totals.distinctItems, 2);
    assert.equal(hub.routes[0]!.fromWarehouseId, "wh-a");
    assert.equal(hub.routes[0]!.units, 5);
    assert.equal(hub.trendBucket, "day");
    assert.equal(hub.trend.find((p) => p.key === "2026-03-05")?.units, 5);
    assert.equal(hub.trend.reduce((s, p) => s + p.units, 0), 6);
    const b = hub.byWarehouse.find((w) => w.warehouseId === "wh-b")!;
    assert.equal(b.received, 5);
    assert.equal(b.sent, 1);
  });

  it("includes unpaired documents in totals when in period", () => {
    const hub = buildTransfersHub({ documents: docs, warehouses, period: { from: "2026-01-01", to: "2026-12-31" } });
    assert.equal(hub.trendBucket, "month");
    assert.equal(hub.totals.unpairedLines, 1);
    assert.equal(hub.totals.units, 10);
    const c = hub.byWarehouse.find((w) => w.warehouseId === "wh-c")!;
    assert.equal(c.received, 1); // unpaired out never arrived
  });

  it("filters by route, status and free text", () => {
    const label = (id: string) => id;
    assert.equal(filterTransferDocuments(docs, { fromWarehouseId: "wh-a" }, label).length, 2);
    assert.equal(filterTransferDocuments(docs, { toWarehouseId: "wh-c" }, label).length, 2);
    assert.equal(filterTransferDocuments(docs, { status: "unpaired" }, label).length, 1);
    assert.equal(filterTransferDocuments(docs, { query: "b en" }, label)[0]?.id, BATCH);
    assert.equal(filterTransferDocuments(docs, { query: "rebalance" }, label).length, 1);
  });

  it("shortens generated ids", () => {
    assert.equal(shortTransferId(BATCH), "TR-1A2B3C4D");
    assert.equal(shortTransferId("x1"), "x1");
  });
});
