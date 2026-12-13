import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { convertEgpToUsd } from "@/lib/exchange-rates-store";
import { __resetExpensesStoreForTests } from "@/lib/expenses-store";
import { __resetImportShipmentsStoreForTests } from "@/lib/import-shipments-store";
import { __resetItemSupplierStoreForTests } from "@/lib/item-suppliers-store";
import { __resetItemsStoreForTests, listItems } from "@/lib/items-store";
import {
  BRAND_NONE,
  brandKeyOf,
  buildProfitReport,
  profitItemHref,
  profitPeriodHref,
  profitSeriesFor,
  supplierProfitOf,
} from "@/lib/profit-reports-hub";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import type { CatalogItem } from "@/types/catalog";
import type { ItemSupplierLink } from "@/types/item-supplier";
import type { SalesInvoiceRecord, SalesReturnRecord } from "@/types/sales";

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

const STAMP = "2026-01-01T00:00:00.000Z";
const YEAR = { from: "2026-01-01", to: "2026-12-31", currency: "USD" as const };

function invoice(p: Partial<SalesInvoiceRecord> & Pick<SalesInvoiceRecord, "id" | "invoiceDate">): SalesInvoiceRecord {
  return {
    number: p.id,
    customerId: "c-1",
    warehouseId: "wh-1",
    paymentMethod: "cash",
    status: "posted",
    currency: "USD",
    notes: "",
    lines: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

function line(itemId: string, quantity: number, unitPrice: number, discount = 0) {
  return { itemId, itemCode: itemId, descriptionEn: itemId, descriptionAr: itemId, quantity, unitPrice, discount };
}

function ret(p: Partial<SalesReturnRecord> & Pick<SalesReturnRecord, "id" | "invoiceId" | "returnDate" | "lines">): SalesReturnRecord {
  return { number: p.id, warehouseId: "wh-1", reason: "", status: "posted", notes: "", createdAt: STAMP, updatedAt: STAMP, ...p };
}

/** Three catalog items from the seed with controlled cost / category / brand. */
function seedItems(): { A: CatalogItem; B: CatalogItem; N: CatalogItem } {
  __resetItemsStoreForTests();
  const [a, b, n] = listItems();
  assert.ok(a && b && n, "seed catalog has items");
  const A: CatalogItem = { ...a, id: "A", itemCode: "A-1", costUsd: 100, lastLandedCostUsd: null, mainCategory: "electrical", manufacturer: "Volvo" };
  const B: CatalogItem = { ...b, id: "B", itemCode: "B-1", costUsd: 30, lastLandedCostUsd: 40, mainCategory: "hoses", manufacturer: "" };
  // costEgp: null — "no cost" in both currencies (NEW-B04 counts an EGP-only cost).
  const N: CatalogItem = { ...n, id: "N", itemCode: "N-1", costUsd: 0, costEgp: null, lastLandedCostUsd: null, mainCategory: "electrical", manufacturer: "Volvo" };
  __resetItemsStoreForTests([A, B, N]);
  return { A, B, N };
}

describe("profit-reports-hub (TA-11-03, TA2-PFI)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    __resetReceiptsPaymentsStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
    __resetImportShipmentsStoreForTests([]);
    __resetItemSupplierStoreForTests([]);
    __resetExpensesStoreForTests();
  });

  it("margin and markup follow §2.2 (C=100, S=140 → 28.57% / 40%)", () => {
    seedItems();
    __resetSalesInvoicesStoreForTests([invoice({ id: "SI-1", invoiceDate: "2026-02-01", lines: [line("A", 1, 140)] })]);
    const r = buildProfitReport(YEAR);
    assert.equal(r.totals.grossProfit, 40);
    assert.equal(r.totals.cogs, 100);
    assert.equal(Math.round((r.totals.grossMarginPct ?? 0) * 100) / 100, 28.57);
    assert.equal(r.totals.markupPct, 40);
    assert.equal(r.totals.costIncomplete, false);
    assert.equal(r.totals.coveragePct, 100);
  });

  it("returns reverse COGS only for sellable qty; discounts reduce net sales", () => {
    seedItems();
    __resetSalesInvoicesStoreForTests([invoice({ id: "SI-1", invoiceDate: "2026-03-02", lines: [line("A", 10, 150, 100), line("B", 5, 60)] })]);
    __resetSalesReturnsStoreForTests([
      ret({ id: "SR-1", invoiceId: "SI-1", returnDate: "2026-03-10", lines: [{ itemId: "A", quantity: 2, condition: "sellable" }] }),
      ret({ id: "SR-2", invoiceId: "SI-1", returnDate: "2026-03-11", lines: [{ itemId: "A", quantity: 1, condition: "damaged" }] }),
    ]);
    const r = buildProfitReport(YEAR);
    // A: net 1400 (1500 − 100 discount) → 140/unit; B: 300. Returns 3 × 140 = 420.
    assert.equal(r.totals.discounts, 100);
    assert.equal(r.totals.returns, 420);
    assert.equal(r.totals.netSales, 1400 + 300 - 420);
    // COGS: A 10×100 − 2×100 (damaged unit keeps its cost); B uses last landed 40 × 5.
    assert.equal(r.totals.cogs, 1000 - 200 + 200);
    assert.equal(r.totals.grossProfit, 1280 - 1000);
    const a = r.items.find((i) => i.itemId === "A")!;
    assert.equal(a.unitsReturned, 3);
    assert.equal(a.cogs, 800);
    assert.equal(a.costBasis, "catalog_cost");
    assert.equal(r.items.find((i) => i.itemId === "B")!.costBasis, "last_landed");
  });

  it("never invents profit when a line has no cost; exposes costed-only metrics and gaps", () => {
    seedItems();
    __resetSalesInvoicesStoreForTests([
      invoice({ id: "SI-1", invoiceDate: "2026-04-01", lines: [line("A", 2, 150), line("N", 3, 50)] }),
      invoice({ id: "SI-2", invoiceDate: "2026-04-03", customerId: "c-2", lines: [line("A", 1, 80)] }),
    ]);
    const r = buildProfitReport(YEAR);
    assert.equal(r.totals.grossProfit, null);
    assert.equal(r.totals.cogs, null);
    assert.equal(r.totals.costIncomplete, true);
    assert.deepEqual(r.net, { available: false, reason: "cost_incomplete", expenses: 0 });
    // Costed lines: A 300 + 80 = 380 net, cogs 300 → 80.
    assert.equal(r.totals.costedNetSales, 380);
    assert.equal(r.totals.costedProfit, 80);
    assert.equal(r.totals.uncostedLines, 1);
    assert.equal(r.costGaps.length, 1);
    assert.equal(r.costGaps[0]!.itemId, "N");
    assert.equal(r.costGaps[0]!.netSales, 150);
    // SI-2 sells A below cost → one loss line of −20.
    assert.equal(r.lossLines.length, 1);
    assert.equal(r.lossLines[0]!.invoiceId, "SI-2");
    assert.equal(r.lossLines[0]!.profit, -20);
    // Customer c-2 is fully costed; c-1 is not.
    assert.equal(r.customers.find((c) => c.id === "c-2")!.grossProfit, -20);
    assert.equal(r.customers.find((c) => c.id === "c-1")!.grossProfit, null);
  });

  it("net profit = gross profit − posted expenses in the period (TA3-EXP-08)", () => {
    seedItems();
    __resetSalesInvoicesStoreForTests([invoice({ id: "SI-1", invoiceDate: "2026-02-01", lines: [line("A", 1, 140)] })]);
    const base = { expenseTypeId: "ext-rent", currency: "USD" as const, cashboxId: "cb-main", bankAccountId: null, payee: "", notes: "", postedAt: "2026-02-02T09:00:00.000Z", voidedAt: null, createdAt: "2026-02-02T09:00:00.000Z", updatedAt: "2026-02-02T09:00:00.000Z" };
    __resetExpensesStoreForTests({
      expenses: [
        { ...base, id: "exp-1", number: "EXP-0001", amount: 15, documentDate: "2026-02-02", status: "posted" },
        { ...base, id: "exp-2", number: "EXP-0002", amount: 99, documentDate: "2026-02-03", status: "void" },
        { ...base, id: "exp-3", number: "EXP-0003", amount: 50, documentDate: "2025-12-31", status: "posted" },
      ],
    });
    // Gross profit 140 − 100 = 40; only the posted in-period 15 counts.
    assert.deepEqual(buildProfitReport(YEAR).net, { available: true, expenses: 15, expenseCount: 1, discountsAllowed: 0, discountsEarned: 0, netProfit: 25 });
    // Scoped views never subtract company expenses.
    assert.deepEqual(buildProfitReport({ ...YEAR, customerId: "c-1" }).net, { available: false, reason: "scoped", expenses: null });
    assert.deepEqual(buildProfitReport({ ...YEAR, categoryId: "electrical" }).net, { available: false, reason: "scoped", expenses: null });
  });

  it("converts expenses at their document-date rate, or reports expense_fx", () => {
    seedItems();
    __resetSalesInvoicesStoreForTests([invoice({ id: "SI-1", invoiceDate: "2026-02-01", lines: [line("A", 1, 140)] })]);
    __resetExpensesStoreForTests({
      expenses: [
        { id: "exp-1", number: "EXP-0001", expenseTypeId: "ext-rent", amount: 500, currency: "EGP", cashboxId: "cb-x", bankAccountId: null, payee: "", documentDate: "2026-02-02", notes: "", status: "posted", postedAt: null, voidedAt: null, createdAt: "", updatedAt: "" },
      ],
    });
    const usd = convertEgpToUsd(500, "2026-02-02");
    const net = buildProfitReport(YEAR).net;
    if (usd == null) {
      assert.deepEqual(net, { available: false, reason: "expense_fx", expenses: null });
    } else {
      assert.equal(net.available, true);
      if (net.available) assert.equal(net.netProfit, Math.round((40 - usd) * 100) / 100);
    }
  });

  it("reconciles with the sales reports hub for the same scope", () => {
    seedItems();
    __resetSalesInvoicesStoreForTests([
      invoice({ id: "SI-1", invoiceDate: "2026-03-02", lines: [line("A", 4, 150, 20), line("B", 2, 60)] }),
      invoice({ id: "SI-2", invoiceDate: "2026-05-02", warehouseId: "wh-2", lines: [line("B", 7, 55)] }),
      invoice({ id: "SI-3", invoiceDate: "2026-05-03", status: "draft", lines: [line("A", 9, 150)] }),
    ]);
    __resetSalesReturnsStoreForTests([ret({ id: "SR-1", invoiceId: "SI-1", returnDate: "2026-06-01", lines: [{ itemId: "B", quantity: 1, condition: "sellable" }] })]);
    for (const scope of [YEAR, { ...YEAR, warehouseId: "wh-2" }, { ...YEAR, from: "2026-03-01", to: "2026-03-31" }, { ...YEAR, currency: "EGP" as const }]) {
      const sales = buildSalesReport(scope);
      const profit = buildProfitReport(scope);
      assert.equal(profit.fxMissing, sales.fxMissing);
      const s = sales.totals;
      const p = profit.totals;
      assert.equal(p.netSales, s.netSales);
      assert.equal(p.cogs, s.cogs);
      assert.equal(p.grossProfit, s.grossProfit);
      assert.equal(p.grossMarginPct, s.grossMarginPct);
      assert.equal(p.markupPct, s.markupPct);
      assert.equal(p.invoiceCount, s.invoiceCount);
    }
    // Dimensions sum to the total.
    const r = buildProfitReport(YEAR);
    const sum = (rows: readonly { grossProfit: number | null }[]) => Math.round(rows.reduce((t, x) => t + (x.grossProfit ?? 0), 0) * 100) / 100;
    assert.equal(sum(r.items), r.totals.grossProfit);
    assert.equal(sum(r.categories), r.totals.grossProfit);
    assert.equal(sum(r.warehouses), r.totals.grossProfit);
    assert.equal(r.draftCount, 1);
    // Monthly series sums to the total too.
    const months = profitSeriesFor(r, "month");
    assert.equal(Math.round(months.reduce((t, x) => t + (x.grossProfit ?? 0), 0) * 100) / 100, r.totals.grossProfit);
  });

  it("filters by category and brand (TA2-PFI-01-04)", () => {
    seedItems();
    __resetSalesInvoicesStoreForTests([invoice({ id: "SI-1", invoiceDate: "2026-03-02", lines: [line("A", 1, 140), line("B", 1, 60), line("N", 1, 10)] })]);
    const elec = buildProfitReport({ ...YEAR, categoryId: "electrical" });
    assert.equal(elec.totals.netSales, 150);
    assert.equal(elec.items.length, 2);
    const volvo = buildProfitReport({ ...YEAR, brandKey: brandKeyOf("Volvo") });
    assert.equal(volvo.totals.netSales, 150);
    const none = buildProfitReport({ ...YEAR, brandKey: BRAND_NONE });
    assert.equal(none.totals.netSales, 60);
    assert.equal(none.totals.grossProfit, 20);
  });

  it("supplier attribution is labelled and never exact (TA2-PFI-03)", () => {
    seedItems();
    __resetItemSupplierStoreForTests([
      { id: "L1", itemId: "A", supplierId: "sup-1", supplierItemCode: "", purchasePrice: null, currency: null, leadTimeDays: null, minimumOrderQuantity: null, notes: "", status: "active", createdAt: STAMP, updatedAt: STAMP } as ItemSupplierLink,
    ]);
    __resetSalesInvoicesStoreForTests([invoice({ id: "SI-1", invoiceDate: "2026-03-02", lines: [line("A", 1, 140), line("B", 1, 60)] })]);
    const r = buildProfitReport(YEAR);
    const view = supplierProfitOf(r.facts, r.totals.netSales);
    assert.equal(view.rows.length, 1);
    assert.equal(view.rows[0]!.method, "primary_link");
    assert.equal(view.rows[0]!.isExact, false);
    assert.equal(view.rows[0]!.grossProfit, 40);
    assert.equal(view.unattributedNetSales, 60);
  });

  it("builds stable drill-down hrefs", () => {
    assert.equal(profitItemHref("A/1", { from: "2026-01-01", to: "2026-12-31", currency: "EGP" }), "/reports/profit/items/A%2F1?from=2026-01-01&to=2026-12-31");
    // EGP is the default and stays out of the URL; USD must be carried.
    assert.equal(profitItemHref("A/1", { from: "2026-01-01", to: "2026-12-31", currency: "USD" }), "/reports/profit/items/A%2F1?from=2026-01-01&to=2026-12-31&cur=USD");
    assert.equal(profitPeriodHref("2026-W11", { from: "2026-01-01", warehouseId: "wh-1" }), "/reports/profit/periods/2026-W11?wh=wh-1");
  });
});
