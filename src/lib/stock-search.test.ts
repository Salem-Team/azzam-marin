import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CATALOG_ITEMS } from "@/config/mock-catalog";
import { buildStockSearch, purchaseCostStats, resolveStockCost } from "@/lib/stock-search";
import type { CatalogItem } from "@/types/catalog";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { WarehouseStockBalance } from "@/types/warehouse";

const base = CATALOG_ITEMS[0]!;
const item = (id: string, code: string, over: Partial<CatalogItem> = {}): CatalogItem => ({
  ...base,
  id,
  itemCode: code,
  nameEn: `Item ${code}`,
  nameAr: `صنف ${code}`,
  status: "active",
  mainCategory: "electrical",
  costUsd: 10,
  costEgp: 500,
  sellUsd: 20,
  sellEgp: 1000,
  stockCostOverrides: null,
  ...over,
});

const pi = (id: string, postedAt: string, currency: "USD" | "EGP", lines: [string, number, number][], status: PurchaseInvoiceRecord["status"] = "posted") =>
  ({
    id,
    number: id,
    supplierId: "sup",
    purchaseOrderId: "",
    goodsReceiptIds: [],
    supplierInvoiceNumber: "",
    invoiceDate: postedAt.slice(0, 10),
    dueDate: postedAt.slice(0, 10),
    currency,
    status,
    warehouseId: "wh-a",
    origin: "direct",
    notes: "",
    lines: lines.map(([itemId, quantity, unitPrice], i) => ({ id: `${id}-${i}`, itemId, itemCode: itemId, descriptionEn: "", descriptionAr: "", quantity, unitPrice, goodsReceiptId: null })),
    outstandingAmount: 0,
    postedAt,
    voidedAt: null,
    createdAt: postedAt,
    updatedAt: postedAt,
  }) as PurchaseInvoiceRecord;

const bal = (warehouseId: string, itemId: string, qty: number) => ({ warehouseId, itemId, qty }) as WarehouseStockBalance;

describe("stock search (TA3-SSR)", () => {
  it("weighted average and last purchase from posted invoices in one currency", () => {
    const stats = purchaseCostStats(
      [
        pi("p1", "2026-01-01T10:00:00.000Z", "EGP", [["a", 10, 100]]),
        pi("p2", "2026-02-01T10:00:00.000Z", "EGP", [["a", 30, 120]]),
        pi("p3", "2026-03-01T10:00:00.000Z", "USD", [["a", 5, 9]]),
        pi("p4", "2026-04-01T10:00:00.000Z", "EGP", [["a", 100, 1]], "void"),
      ],
      "EGP",
    );
    const a = stats.get("a")!;
    assert.equal(a.avg, 115); // (10×100 + 30×120) / 40
    assert.equal(a.last, 120);
    assert.equal(a.qty, 40);
  });

  it("manual value wins until a newer purchase is posted; catalog cost is the fallback", () => {
    const stats = purchaseCostStats([pi("p1", "2026-02-01T10:00:00.000Z", "EGP", [["a", 2, 300]])], "EGP").get("a");
    const later = item("a", "A", { stockCostOverrides: { avg: { EGP: { value: 250, at: "2026-03-01T00:00:00.000Z" } } } });
    assert.deepEqual(resolveStockCost(later, "avg", "EGP", stats), { value: 250, source: "manual" });
    const older = item("a", "A", { stockCostOverrides: { avg: { EGP: { value: 250, at: "2026-01-01T00:00:00.000Z" } } } });
    assert.deepEqual(resolveStockCost(older, "avg", "EGP", stats), { value: 300, source: "purchases" });
    assert.deepEqual(resolveStockCost(item("b", "B"), "last", "EGP", undefined), { value: 500, source: "catalog" });
    assert.deepEqual(resolveStockCost(item("c", "C", { costEgp: null }), "last", "EGP", undefined), { value: null, source: "none" });
  });

  it("filters by warehouse, group, query, zero quantity and totals the values", () => {
    const items = [item("a", "A-1"), item("b", "B-2", { mainCategory: "hoses" }), item("c", "C-3"), item("d", "D-4", { status: "inactive" })];
    const balances = [bal("wh-a", "a", 3), bal("wh-b", "a", 2), bal("wh-a", "b", 4)];
    const invoices = [pi("p1", "2026-02-01T10:00:00.000Z", "EGP", [["a", 5, 400]])];

    const all = buildStockSearch({ items, balances, invoices, currency: "EGP" });
    assert.deepEqual(all.rows.map((r) => r.itemCode), ["A-1", "B-2", "C-3"]);
    const a = all.rows[0]!;
    assert.equal(a.qty, 5);
    assert.deepEqual(a.warehouseIds, ["wh-a", "wh-b"]);
    assert.equal(a.saleValue, 5000);
    assert.equal(a.purchaseValue, 2000);
    assert.equal(all.totals.saleValue, 5000 + 4000);
    assert.equal(all.totals.purchaseValue, 2000 + 4 * 500);

    const whA = buildStockSearch({ items, balances, invoices, currency: "EGP", filters: { warehouseId: "wh-a", hideZero: true } });
    assert.deepEqual(whA.rows.map((r) => [r.itemCode, r.qty]), [["A-1", 3], ["B-2", 4]]);

    const hoses = buildStockSearch({ items, balances, invoices, currency: "EGP", filters: { category: "hoses" } });
    assert.deepEqual(hoses.rows.map((r) => r.itemCode), ["B-2"]);

    const byName = buildStockSearch({ items, balances, invoices, currency: "EGP", filters: { query: "صنف c" } });
    assert.deepEqual(byName.rows.map((r) => r.itemCode), ["C-3"]);
    const codeOnly = buildStockSearch({ items, balances, invoices, currency: "EGP", filters: { query: "صنف c", queryField: "code" } });
    assert.equal(codeOnly.rows.length, 0);

    const inactive = buildStockSearch({ items, balances, invoices, currency: "EGP", filters: { includeInactive: true } });
    assert.equal(inactive.rows.length, 4);
  });
});
