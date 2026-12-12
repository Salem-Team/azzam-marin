import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { listItems, __resetItemsStoreForTests } from "@/lib/items-store";
import { resolveUnitCostEstimate } from "@/lib/profitability-math";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import {
  autoGranularity,
  buildSalesReport,
  parsePeriodKey,
  periodKeyFor,
  periodKeysBetween,
  previousRange,
  shiftPeriodKey,
} from "@/lib/sales-reports-hub";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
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

describe("sales-reports-hub · period keys (TA-11-01)", () => {
  it("builds and parses day / ISO week / month / year keys", () => {
    assert.equal(periodKeyFor("2026-03-15", "day"), "2026-03-15");
    assert.equal(periodKeyFor("2026-03-15", "month"), "2026-03");
    assert.equal(periodKeyFor("2026-03-15", "year"), "2026");
    assert.equal(periodKeyFor("2026-03-15", "week"), "2026-W11");
    // 1 Jan 2027 is a Friday → ISO week 53 of 2026.
    assert.equal(periodKeyFor("2027-01-01", "week"), "2026-W53");

    assert.deepEqual(parsePeriodKey("2026-W11"), { key: "2026-W11", granularity: "week", from: "2026-03-09", to: "2026-03-15" });
    assert.deepEqual(parsePeriodKey("2026-02"), { key: "2026-02", granularity: "month", from: "2026-02-01", to: "2026-02-28" });
    assert.deepEqual(parsePeriodKey("2026"), { key: "2026", granularity: "year", from: "2026-01-01", to: "2026-12-31" });
    assert.equal(parsePeriodKey("2026-02-30"), null);
    assert.equal(parsePeriodKey("2026-13"), null);
    assert.equal(parsePeriodKey("nope"), null);
  });

  it("shifts and enumerates buckets", () => {
    assert.equal(shiftPeriodKey("2026-01", -1), "2025-12");
    assert.equal(shiftPeriodKey("2026-12", 1), "2027-01");
    assert.equal(shiftPeriodKey("2026-W01", -1), "2025-W52");
    assert.equal(shiftPeriodKey("2026-03-01", -1), "2026-02-28");
    assert.deepEqual(periodKeysBetween("2026-01-15", "2026-04-02", "month"), ["2026-01", "2026-02", "2026-03", "2026-04"]);
    assert.equal(periodKeysBetween("2026-01-01", "2026-12-31", "day").length, 365);
    assert.deepEqual(previousRange("2026-03-01", "2026-03-31"), { from: "2026-01-29", to: "2026-02-28" });
    assert.equal(autoGranularity("2026-12-01", "2026-12-10"), "day");
    assert.equal(autoGranularity("2026-01-01", "2026-12-31"), "month");
  });
});

describe("sales-reports-hub · report (TA-11-02, TA2-PFI)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    __resetItemsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
  });

  it("nets discounts and returns, counts only posted invoices", () => {
    __resetSalesInvoicesStoreForTests([
      invoice({ id: "SI-1", invoiceDate: "2026-03-02", lines: [line("A", 10, 100, 50), line("B", 2, 25)] }),
      invoice({ id: "SI-2", invoiceDate: "2026-03-20", customerId: "c-2", paymentMethod: "credit", lines: [line("A", 1, 100)] }),
      invoice({ id: "SI-3", invoiceDate: "2026-03-21", status: "draft", lines: [line("A", 5, 100)] }),
      invoice({ id: "SI-4", invoiceDate: "2026-03-22", status: "cancelled", lines: [line("A", 5, 100)] }),
      invoice({ id: "SI-OLD", invoiceDate: "2025-12-31", lines: [line("A", 9, 100)] }),
    ]);
    const ret: SalesReturnRecord = {
      id: "SR-1",
      number: "SR-1",
      invoiceId: "SI-1",
      warehouseId: "wh-1",
      returnDate: "2026-04-05",
      reason: "",
      status: "posted",
      notes: "",
      lines: [{ itemId: "A", quantity: 2, condition: "sellable" }],
      createdAt: STAMP,
      updatedAt: STAMP,
    };
    __resetSalesReturnsStoreForTests([ret]);

    const r = buildSalesReport({ from: "2026-01-01", to: "2026-12-31", currency: "USD" });
    // Gross 1000 + 50 + 100; discount 50; invoice net 1100.
    assert.equal(r.totals.gross, 1150);
    assert.equal(r.totals.discounts, 50);
    assert.equal(r.totals.invoiceNet, 1100);
    // Return credit = (950 / 10) × 2 = 190 (invoice line net per unit).
    assert.equal(r.totals.returns, 190);
    assert.equal(r.totals.netSales, 910);
    assert.equal(r.totals.invoiceCount, 2);
    assert.equal(r.totals.netUnits, 13 - 2);
    assert.equal(r.draftCount, 1);
    assert.equal(r.cancelledCount, 1);

    // Monthly series: March sales, April return.
    const mar = r.series.find((p) => p.key === "2026-03");
    const apr = r.series.find((p) => p.key === "2026-04");
    assert.equal(mar?.netSales, 1100);
    assert.equal(apr?.netSales, -190);

    // By customer / by item reconcile to the total.
    assert.equal(r.customers.reduce((s, c) => s + c.netSales, 0), 910);
    assert.equal(r.items.find((i) => i.itemId === "A")?.netUnits, 9);
    assert.equal(r.paymentMix.find((m) => m.method === "credit")?.netSales, 100);

    // Items without a cost → profit not invented.
    assert.equal(r.totals.grossProfit, null);
    assert.equal(r.totals.costIncomplete, true);

    // Customer / item filters scope the same facts.
    const c2 = buildSalesReport({ from: "2026-01-01", to: "2026-12-31", currency: "USD", customerId: "c-2" });
    assert.equal(c2.totals.netSales, 100);
    const b = buildSalesReport({ from: "2026-01-01", to: "2026-12-31", currency: "USD", itemId: "B" });
    assert.equal(b.totals.netSales, 50);
    assert.equal(b.totals.returns, 0);
  });

  it("computes estimate gross profit when every item has a cost", () => {
    __resetItemsStoreForTests();
    const item = listItems().find((i) => resolveUnitCostEstimate(i).unitCost > 0);
    assert.ok(item, "seed catalog has a costed item");
    const cost = resolveUnitCostEstimate(item).unitCost;
    __resetSalesInvoicesStoreForTests([invoice({ id: "SI-9", invoiceDate: "2026-05-01", lines: [line(item.id, 4, cost * 2)] })]);
    const r = buildSalesReport({ from: "2026-05-01", to: "2026-05-31", currency: "USD" });
    assert.equal(r.totals.costIncomplete, false);
    assert.equal(Math.round(r.totals.grossProfit ?? 0), Math.round(cost * 4));
    assert.equal(Math.round(r.totals.grossMarginPct ?? 0), 50);
    assert.equal(Math.round(r.totals.markupPct ?? 0), 100);
  });
});
