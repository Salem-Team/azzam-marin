import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { StockMovement } from "@/lib/inventory-stock-store";
import { buildFlowTrend, buildWarehouseProfile, buildWarehousesHub, trendKeys } from "@/lib/warehouses/warehouses-hub";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";

function item(partial: Partial<CatalogItem> & Pick<CatalogItem, "id" | "itemCode">): CatalogItem {
  return {
    nameEn: partial.itemCode,
    nameAr: partial.itemCode,
    descriptionEn: "",
    descriptionAr: "",
    itemType: "spare_part",
    mainCategory: "oils_supplies",
    subCategoryEn: "",
    subCategoryAr: "",
    manufacturer: "",
    countryOfOrigin: "",
    countryCode: "",
    oemNumber: null,
    partNumber: null,
    unitOfMeasure: "EA",
    barcode: null,
    serialTracked: false,
    imageSrc: null,
    costUsd: 10,
    costEgp: 500,
    sellUsd: 0,
    sellEgp: 0,
    targetMarginPct: 0,
    exchangeRate: 50,
    exchangeRateSource: "manual",
    priceUpdatedAt: "2026-01-01",
    status: "active",
    minStock: 5,
    qtyOnHand: 999,
    updatedAt: "2026-01-01",
    ...partial,
  } as CatalogItem;
}

function wh(id: string, status: "active" | "inactive" = "active"): WarehouseRecord {
  return {
    id,
    code: id.toUpperCase(),
    nameEn: id,
    nameAr: id,
    kind: "main",
    status,
    addressEn: "",
    addressAr: "",
    notes: "",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
  };
}

function mv(p: Partial<StockMovement> & Pick<StockMovement, "id" | "type" | "warehouseId" | "qty" | "createdAt">): StockMovement {
  return { itemId: "i1", reason: "", ...p };
}

const items = [item({ id: "i1", itemCode: "A" }), item({ id: "i2", itemCode: "B", costUsd: 0, costEgp: null, minStock: 0 })];
const warehouses = [wh("wh-a"), wh("wh-b"), wh("wh-c", "inactive")];
const balances: WarehouseStockBalance[] = [
  { warehouseId: "wh-a", itemId: "i1", qty: 8, updatedAt: "2026-03-01" },
  { warehouseId: "wh-b", itemId: "i1", qty: 2, updatedAt: "2026-03-01" },
  { warehouseId: "wh-b", itemId: "i2", qty: 4, updatedAt: "2026-03-01" },
  { warehouseId: "wh-a", itemId: "ghost", qty: 50, updatedAt: "2026-03-01" },
];
const movements: StockMovement[] = [
  mv({ id: "r1", type: "receipt", warehouseId: "wh-a", qty: 10, createdAt: "2026-03-01T08:00:00.000Z" }),
  mv({ id: "t1o", type: "transfer_out", warehouseId: "wh-a", toWarehouseId: "wh-b", qty: 2, createdAt: "2026-03-02T08:00:00.000Z", operationId: "x:out" }),
  mv({ id: "t1i", type: "transfer_in", warehouseId: "wh-b", qty: 2, createdAt: "2026-03-02T08:00:00.000Z", operationId: "x:in" }),
  mv({ id: "r2", type: "receipt", warehouseId: "wh-b", itemId: "i2", qty: 4, createdAt: "2026-03-03T08:00:00.000Z" }),
  mv({ id: "old", type: "issue", warehouseId: "wh-a", qty: 1, createdAt: "2025-06-01T08:00:00.000Z" }),
];

describe("warehouses hub", () => {
  const hub = buildWarehousesHub({ warehouses, balances, movements, items, period: { from: "2026-01-01", to: "2026-12-31" } });

  it("totals come from the ledger and ignore orphan lines", () => {
    assert.equal(hub.totals.totalQty, 14);
    assert.equal(hub.totals.lines, 3);
    assert.equal(hub.totals.stockedItems, 2);
    assert.equal(hub.totals.active, 2);
    assert.equal(hub.totals.inactive, 1);
  });

  it("values only priced lines (qty × catalog cost)", () => {
    assert.equal(hub.totals.valueUsd, 100);
    const b = hub.rows.find((r) => r.warehouse.id === "wh-b")!;
    assert.equal(b.valueUsd, 20);
  });

  it("counts a transfer once and excludes it from company in/out", () => {
    assert.equal(hub.byGroup.transfer, 1);
    assert.equal(hub.byGroup.receipt, 2);
    assert.equal(hub.totals.periodMovements, 3);
    assert.equal(hub.totals.periodIn, 14);
    assert.equal(hub.totals.periodOut, 0);
    assert.equal(hub.transfers[0]!.fromWarehouseId, "wh-a");
    assert.equal(hub.transfers[0]!.toWarehouseId, "wh-b");
  });

  it("per-warehouse flow includes transfer legs on the right side only", () => {
    const a = hub.rows.find((r) => r.warehouse.id === "wh-a")!;
    const b = hub.rows.find((r) => r.warehouse.id === "wh-b")!;
    assert.deepEqual([a.periodIn, a.periodOut], [10, 2]);
    assert.deepEqual([b.periodIn, b.periodOut], [6, 0]);
  });

  it("flags below-minimum lines", () => {
    assert.equal(hub.totals.low, 1);
    assert.equal(hub.attention[0]!.warehouseId, "wh-b");
  });
});

describe("warehouse profile", () => {
  const profile = buildWarehouseProfile({
    warehouseId: "wh-b",
    balances,
    movements,
    items,
    nowMs: Date.parse("2026-03-10T12:00:00.000Z"),
  });

  it("scopes movements by owning warehouse (no double count)", () => {
    assert.deepEqual(
      profile.movements.map((r) => r.movement.id),
      ["r2", "t1i"],
    );
  });

  it("resolves the source warehouse of an inbound transfer", () => {
    const tin = profile.movements.find((r) => r.movement.id === "t1i")!;
    assert.equal(tin.counterpartyWarehouseId, "wh-a");
  });

  it("splits priced and unpriced lines", () => {
    assert.equal(profile.totals.pricedLines, 1);
    assert.equal(profile.totals.unpricedLines, 1);
    assert.equal(profile.totals.valueUsd, 20);
  });

  it("windows inbound qty to the last 30 days", () => {
    assert.equal(profile.window.inbound, 6);
    assert.equal(profile.window.outbound, 0);
  });
});

describe("trend buckets", () => {
  it("uses days for short ranges and months for long ones", () => {
    assert.equal(trendKeys("2026-03-01", "2026-03-10").bucket, "day");
    assert.deepEqual(trendKeys("2026-01-15", "2026-04-02").keys, ["2026-01", "2026-02", "2026-03", "2026-04"]);
  });

  it("nets inbound against outbound", () => {
    const { points } = buildFlowTrend(movements, { from: "2026-03-01", to: "2026-03-03" }, { includeTransfers: true, warehouseId: "wh-a" });
    assert.deepEqual(
      points.map((p) => p.net),
      [10, -2, 0],
    );
  });
});
