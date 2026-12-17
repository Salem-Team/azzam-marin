import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { createCustomer, __resetCustomersStoreForTests } from "@/lib/customers-store";
import { buildProfitReport } from "@/lib/profit-reports-hub";
import { __resetQuotationsStoreForTests } from "@/lib/quotations-store";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { getSalesInvoiceById, salesInvoiceToForm, __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import {
  createJobTitle,
  createSalesperson,
  deleteJobTitle,
  deleteSalesperson,
  SalespersonError,
  updateSalesperson,
  __resetSalespeopleStoreForTests,
} from "@/lib/salespeople-store";
import type { SalesInvoiceRecord } from "@/types/sales";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") {
    globalThis.localStorage.clear();
    return;
  }
  const map = new Map<string, string>();
  globalThis.localStorage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

const STAMP = "2026-03-01T10:00:00.000Z";

function salesInvoice(customerId: string, p: Partial<SalesInvoiceRecord> = {}): SalesInvoiceRecord {
  return {
    id: "si-1",
    number: "SI-1",
    customerId,
    warehouseId: "wh-1",
    invoiceDate: "2026-03-01",
    paymentMethod: "credit",
    status: "posted",
    currency: "USD",
    notes: "",
    lines: [
      { itemId: "item-1", itemCode: "ITM-1", descriptionEn: "Part", descriptionAr: "قطعة", quantity: 10, unitPrice: 100, discount: 0 },
    ],
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}


const isCode = (code: string) => (e: unknown) => e instanceof SalespersonError && e.code === code;
const person = (p: Partial<Parameters<typeof createSalesperson>[0]> = {}) =>
  createSalesperson({ nameEn: "Omar", nameAr: "عمر", jobTitleId: "", phone: "", status: "active", notes: "", ...p });

let customerId = "";

describe("salespeople & job titles (TA3-SLP)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSalespeopleStoreForTests();
    __resetCustomersStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetQuotationsStoreForTests([]);
    customerId = createCustomer({ code: "CUS-SLP", nameEn: "C", nameAr: "ع", countryCode: "EG", phone: "", email: "", whatsapp: "", taxId: "", addressEn: "", addressAr: "", notes: "", status: "active" }).id;
  });

  it("creates salespeople with job titles, refuses duplicates and deleting titles in use (TA3-SLP-01/02)", () => {
    assert.throws(() => person({ nameEn: "", nameAr: "" }), isCode("name-required"));
    const title = createJobTitle({ nameEn: "Sales rep", nameAr: "مندوب مبيعات", status: "active" });
    const p = person({ jobTitleId: title.id });
    assert.match(p.code, /^SLP-/);
    assert.throws(() => person({ nameEn: "omar" }), isCode("duplicate"));
    assert.throws(() => deleteJobTitle(title.id), isCode("in-use"));
    updateSalesperson(p.id, { nameEn: "Omar", nameAr: "عمر", jobTitleId: "", phone: "010", status: "inactive", notes: "" });
    deleteJobTitle(title.id);
  });

  it("invoice keeps an optional salesperson; reports filter by it and by 'without' (TA3-SLP-03/04)", () => {
    const a = person();
    const b = person({ nameEn: "Mona", nameAr: "منى" });
    __resetSalesInvoicesStoreForTests([
      salesInvoice(customerId, { id: "si-a", number: "SI-A", salespersonId: a.id }),
      salesInvoice(customerId, { id: "si-b", number: "SI-B", salespersonId: b.id, lines: [{ itemId: "item-1", itemCode: "ITM-1", descriptionEn: "P", descriptionAr: "ق", quantity: 2, unitPrice: 100, discount: 0 }] }),
      salesInvoice(customerId, { id: "si-n", number: "SI-N" }),
    ]);
    const range = { from: "2026-01-01", to: "2026-12-31", currency: "USD" as const };
    assert.equal(buildSalesReport(range).totals.netSales, 2200);
    assert.equal(buildSalesReport({ ...range, salespersonId: a.id }).totals.netSales, 1000);
    assert.equal(buildSalesReport({ ...range, salespersonId: b.id }).totals.netSales, 200);
    assert.equal(buildSalesReport({ ...range, salespersonId: "none" }).totals.netSales, 1000);
    assert.equal(buildProfitReport({ ...range, salespersonId: b.id }).totals.netSales, 200);
    assert.equal(salesInvoiceToForm(getSalesInvoiceById("si-a")!).salespersonId, a.id);
    assert.throws(() => deleteSalesperson(a.id), isCode("in-use"));
  });
});
