import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { buildDashboardKpis, DASHBOARD_KPI_HREF } from "@/lib/dashboard-metrics";
import { buildInventoryHubReport, type InventoryData } from "@/lib/inventory-reports-hub";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord } from "@/types/warehouse";

const ROOT = process.cwd();

/**
 * EQ-21 (W8 browser run): the liquidity tile opened /receipts-payments (voucher
 * flows, no balance figure) and the shortages tile opened /spare-parts (a
 * catalog leaf without the low-stock count). The SSR placeholders also sent the
 * inventory tile to /items. Each tile must open the page that shows its figure.
 */
describe("dashboard KPI drill-downs open the page that shows the figure (EQ-21)", () => {
  it("liquidity opens the finance overview, shortages the low-stock list", () => {
    const byId = Object.fromEntries(buildDashboardKpis().map((k) => [k.id, k.href]));
    assert.equal(byId["liquidity"], "/finance");
    assert.equal(byId["shortages"], "/low-stock");
    assert.equal(byId["inventory-value"], "/reports/inventory");
    for (const k of buildDashboardKpis()) {
      assert.equal(k.href, DASHBOARD_KPI_HREF[k.id], k.id);
    }
  });

  it("every drill-down target is a real route", () => {
    for (const href of Object.values(DASHBOARD_KPI_HREF)) {
      const page = path.join(ROOT, "src/app/(erp)", href, "page.tsx");
      assert.ok(existsSync(page), `${href} has no page`);
    }
  });

  it("the SSR placeholders take their links from the same map", () => {
    const src = readFileSync(path.join(ROOT, "src/components/dashboard/dashboard-kpi-card.tsx"), "utf8");
    assert.doesNotMatch(src, /href:\s*"\//, "placeholder hrefs must come from DASHBOARD_KPI_HREF");
  });
});

/**
 * EQ-22 (W8 browser run): with 15 catalog items at zero stock and a minimum,
 * the dashboard and /low-stock showed 15 shortages while the inventory report's
 * "short / out" tile read 0: its health count only saw items with a ledger row,
 * although its own low-stock table lists those items as company rows.
 */
const STAMP = "2026-01-01T00:00:00.000Z";

function item(id: string, minStock: number, status: "active" | "inactive" = "active"): CatalogItem {
  return { id, itemCode: id.toUpperCase(), nameEn: id, nameAr: id, minStock, costUsd: 10, costEgp: 500, status } as unknown as CatalogItem;
}

function wh(id: string): WarehouseRecord {
  return { id, code: id.toUpperCase(), nameEn: id, nameAr: id, kind: "main", status: "active", addressEn: "", addressAr: "", notes: "", createdAt: STAMP, updatedAt: STAMP } as WarehouseRecord;
}

const DATA: InventoryData = {
  balances: [
    { warehouseId: "wh-a", itemId: "stocked-ok", qty: 30, updatedAt: STAMP },
    { warehouseId: "wh-a", itemId: "stocked-low", qty: 2, updatedAt: STAMP },
  ],
  movements: [
    { id: "m-1", type: "receipt", warehouseId: "wh-a", itemId: "stocked-ok", qty: 30, reason: "", createdAt: "2026-03-01T09:00:00.000Z" },
    { id: "m-2", type: "receipt", warehouseId: "wh-a", itemId: "stocked-low", qty: 2, reason: "", createdAt: "2026-03-01T09:00:00.000Z" },
  ],
  items: [
    item("stocked-ok", 10),
    item("stocked-low", 10),
    item("never-stocked", 5), // zero on hand, has a minimum → out
    item("never-stocked-inactive", 5, "inactive"), // inactive → not counted
    item("never-stocked-no-min", 0), // no minimum → not counted
  ],
  warehouses: [wh("wh-a"), wh("wh-b")],
  sessions: [],
  egpPerUsd: 50,
  today: "2026-06-30",
};

const YEAR = { from: "2026-01-01", to: "2026-12-31", currency: "USD" as const };

describe("inventory report short/out matches the company low-stock rule (EQ-22)", () => {
  it("company view counts never-stocked items with a minimum as out", () => {
    const r = buildInventoryHubReport(YEAR, "month", DATA);
    assert.deepEqual(r.totals.health, { available: 1, low: 1, out: 1 });
    assert.equal(r.totals.lowCount, 2);
    assert.equal(r.totals.outCount, 1);
    // The report's own low-stock table lists the same item as a company row.
    assert.ok(r.low.some((x) => x.itemId === "never-stocked" && x.warehouseId === "" && x.status === "out"));
  });

  it("a warehouse view stays scoped to that warehouse's lines", () => {
    const r = buildInventoryHubReport({ ...YEAR, warehouseId: "wh-a" }, "month", DATA);
    assert.deepEqual(r.totals.health, { available: 1, low: 1, out: 0 });
    assert.equal(r.totals.lowCount, 1);
  });
});
