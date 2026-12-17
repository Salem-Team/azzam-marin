import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetInventoryStockStoreForTests, listStockMovements } from "@/lib/inventory-stock-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import { CATALOG_ITEMS } from "@/config/mock-catalog";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import {
  buildReturnRow,
  buildSalesReturnRecordView,
  buildSalesReturnsHub,
  filterReturnRows,
  returnableInvoices,
} from "@/lib/sales-returns-hub";
import {
  __resetSalesReturnsStoreForTests,
  createSalesReturn,
  postSalesReturn,
  SalesReturnError,
  updateSalesReturn,
} from "@/lib/sales-returns-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import type { SalesInvoiceRecord } from "@/types/sales";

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

function line(itemId: string, quantity: number, unitPrice: number, discount = 0) {
  return { itemId, itemCode: itemId, descriptionEn: itemId, descriptionAr: itemId, quantity, unitPrice, discount };
}

function invoice(p: Partial<SalesInvoiceRecord> & Pick<SalesInvoiceRecord, "id" | "invoiceDate">): SalesInvoiceRecord {
  return {
    number: p.id,
    customerId: "c-1",
    warehouseId: "wh-1",
    paymentMethod: "credit",
    status: "posted",
    currency: "USD",
    notes: "",
    lines: [],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

const values = (lines: Array<{ itemId: string; quantity: string; condition: "sellable" | "damaged" | "quarantine" }>, invoiceId = "SI-1") => ({
  invoiceId,
  warehouseId: "wh-1",
  returnDate: "2026-03-10",
  reason: "Wrong part",
  notes: "",
  lines,
});

describe("sales-returns-hub (TA-09-03, TA2-PFI-02)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    const base = CATALOG_ITEMS[0]!;
    __resetItemsStoreForTests([
      { ...base, id: "A", itemCode: "A-001", status: "active" },
      { ...base, id: "B", itemCode: "B-001", status: "active" },
    ]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests([
      { id: "wh-1", code: "MAIN", nameEn: "Main", nameAr: "الرئيسي", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "", createdAt: STAMP, updatedAt: STAMP },
    ] as never);
    __resetSalesInvoicesStoreForTests([
      // A: 10 × 100 − 100 discount → 90 net per unit.
      invoice({ id: "SI-1", invoiceDate: "2026-03-02", lines: [line("A", 10, 100, 100), line("B", 4, 25)] }),
      invoice({ id: "SI-2", invoiceDate: "2026-03-03", status: "draft", lines: [line("A", 3, 100)] }),
    ]);
  });

  it("credits at invoice net price and projects drafts without posting", () => {
    const draft = createSalesReturn(values([{ itemId: "A", quantity: "2", condition: "sellable" }, { itemId: "B", quantity: "1", condition: "damaged" }]));
    const row = buildReturnRow(draft);
    assert.equal(row.credit, 2 * 90 + 25);
    assert.equal(row.units, 3);
    assert.equal(row.restockUnits, 2);
    const hub = buildSalesReturnsHub({ from: "2026-01-01", to: "2026-12-31" });
    assert.equal(hub.totals.byStatus.draft, 1);
    assert.equal(hub.totals.creditUsd, 0, "drafts are not posted credit");
    assert.equal(hub.totals.pendingCreditUsd, 205);
  });

  it("posting restocks sellable only, stamps credit and feeds KPIs / return rate", () => {
    const draft = createSalesReturn(values([{ itemId: "A", quantity: "2", condition: "sellable" }, { itemId: "B", quantity: "1", condition: "damaged" }]));
    const posted = postSalesReturn(draft.id);
    assert.equal(posted.financialCreditAmount, 205);
    const moves = listStockMovements().filter((m) => m.referenceId === draft.id);
    assert.equal(moves.length, 1, "damaged line is not received into stock");
    assert.equal(moves[0]!.qty, 2);

    const hub = buildSalesReturnsHub({ from: "2026-03-01", to: "2026-03-31" });
    assert.equal(hub.totals.creditUsd, 205);
    assert.equal(hub.totals.postedUnits, 3);
    assert.equal(hub.totals.restockedUnits, 2);
    assert.equal(hub.totals.notRestockedUnits, 1);
    assert.deepEqual(hub.conditionUnits, { sellable: 2, damaged: 1, quarantine: 0 });
    // Posted sales in period: 900 + 100 = 1000 (draft SI-2 excluded).
    assert.equal(hub.totals.returnRatePct, 20.5);
    assert.equal(hub.reasons[0]?.reason, "Wrong part");
    assert.equal(hub.topItems[0]?.itemId, "A");

    const view = buildSalesReturnRecordView(posted, listStockMovements(), "2026-03-31");
    assert.equal(view.movements.length, 1);
    assert.equal(view.invoiceImpact?.returnsCredit, 205);
    assert.equal(view.invoiceImpact?.outstanding, 1000 - 205);
  });

  it("caps quantities at the returnable balance and drops fully returned invoices", () => {
    const first = createSalesReturn(values([{ itemId: "A", quantity: "10", condition: "sellable" }, { itemId: "B", quantity: "4", condition: "sellable" }]));
    postSalesReturn(first.id);
    assert.equal(returnableInvoices().length, 0, "nothing left to return on SI-1; draft SI-2 never returnable");
    assert.throws(() => createSalesReturn(values([{ itemId: "A", quantity: "1", condition: "sellable" }])), (e: unknown) => e instanceof SalesReturnError && e.code === "exceeds-eligible");
  });

  it("edits drafts only and filters the register", () => {
    const draft = createSalesReturn(values([{ itemId: "A", quantity: "1", condition: "quarantine" }]));
    const edited = updateSalesReturn(draft.id, values([{ itemId: "A", quantity: "3", condition: "sellable" }]));
    assert.equal(edited.lines[0]!.quantity, 3);
    postSalesReturn(draft.id);
    assert.throws(() => updateSalesReturn(draft.id, values([{ itemId: "A", quantity: "1", condition: "sellable" }])), (e: unknown) => e instanceof SalesReturnError && e.code === "not-draft");

    const rows = buildSalesReturnsHub({ from: "2026-01-01", to: "2026-12-31" }).rows;
    assert.equal(filterReturnRows(rows, { query: "si-1", status: "all", condition: "", warehouseId: "" }).length, 1);
    assert.equal(filterReturnRows(rows, { query: "", status: "draft", condition: "", warehouseId: "" }).length, 0);
    assert.equal(filterReturnRows(rows, { query: "", status: "all", condition: "damaged", warehouseId: "" }).length, 0);
  });
});
