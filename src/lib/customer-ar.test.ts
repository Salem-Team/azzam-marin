import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  buildCustomerDerivedStatement,
  buildCustomerHistorySummary,
  listArAgingRows,
  postedSalesReturnCreditsForCustomer,
} from "@/lib/customer-ar";
import {
  __resetCustomersStoreForTests,
  createCustomer,
} from "@/lib/customers-store";
import type { CustomerFormValues } from "@/types/customer";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type { SalesInvoiceRecord, SalesReturnRecord } from "@/types/sales";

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

const CUSTOMER_ID = "cus-ar-test";

function invoice(overrides: Partial<SalesInvoiceRecord> = {}): SalesInvoiceRecord {
  return {
    id: "si-1",
    number: "SI-1001",
    customerId: CUSTOMER_ID,
    warehouseId: "wh-1",
    invoiceDate: "2026-02-01",
    paymentMethod: "credit",
    status: "posted",
    currency: "USD",
    notes: "",
    lines: [
      {
        itemId: "item-1",
        itemCode: "ITM-1",
        descriptionEn: "Part",
        descriptionAr: "قطعة",
        quantity: 10,
        unitPrice: 100,
        discount: 0,
      },
    ],
    createdAt: "2026-02-01T10:00:00.000Z",
    updatedAt: "2026-02-01T10:00:00.000Z",
    ...overrides,
  };
}

function salesReturn(
  overrides: Partial<SalesReturnRecord> = {},
): SalesReturnRecord {
  return {
    id: "sr-1",
    number: "SR-1001",
    invoiceId: "si-1",
    warehouseId: "wh-1",
    returnDate: "2026-02-05",
    reason: "partial",
    status: "posted",
    notes: "",
    lines: [{ itemId: "item-1", quantity: 2, condition: "sellable" }],
    createdAt: "2026-02-05T10:00:00.000Z",
    updatedAt: "2026-02-05T10:00:00.000Z",
    ...overrides,
  };
}

function receipt(
  overrides: Partial<ReceiptPaymentRecord> = {},
): ReceiptPaymentRecord {
  return {
    id: "rp-1",
    number: "RV-1001",
    type: "receipt",
    partyType: "customer",
    partyId: CUSTOMER_ID,
    cashboxId: "cb-1",
    bankAccountId: null,
    amount: 300,
    currency: "USD",
    status: "posted",
    documentDate: "2026-02-10",
    notes: "",
    purchaseInvoiceId: null,
    salesInvoiceId: null,
    postedAt: "2026-02-10T10:00:00.000Z",
    voidedAt: null,
    partyBalanceApplied: true,
    createdAt: "2026-02-10T10:00:00.000Z",
    updatedAt: "2026-02-10T10:00:00.000Z",
    ...overrides,
  };
}

describe("customer-ar", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCustomersStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
  });

  it("computes outstanding as invoices − return credits − receipts", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    __resetReceiptsPaymentsStoreForTests([receipt()]);

    // Invoice 10×100 = 1000; return 2×100 = 200; receipt 300 → outstanding 500
    assert.equal(postedSalesReturnCreditsForCustomer(CUSTOMER_ID), 200);
    const summary = buildCustomerHistorySummary(CUSTOMER_ID);
    assert.equal(summary.invoicedTotal, 1000);
    assert.equal(summary.returnedTotal, 200);
    assert.equal(summary.receiptsTotal, 300);
    assert.equal(summary.outstanding, 500);
    assert.equal(summary.invoiceCount, 1);
    assert.equal(summary.returnCount, 1);
    assert.equal(summary.receiptCount, 1);
  });

  it("ignores draft invoices and returns in statement", () => {
    __resetSalesInvoicesStoreForTests([
      invoice({ id: "si-draft", number: "SI-D", status: "draft" }),
      invoice(),
    ]);
    __resetSalesReturnsStoreForTests([
      salesReturn({ id: "sr-draft", number: "SR-D", status: "draft" }),
    ]);

    const statement = buildCustomerDerivedStatement(CUSTOMER_ID);
    assert.equal(statement.length, 1);
    assert.equal(statement[0]!.kind, "invoice");
    assert.equal(statement[0]!.debit, 1000);
  });

  it("builds chronological statement with debit/credit lines", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    __resetReceiptsPaymentsStoreForTests([receipt()]);

    const lines = buildCustomerDerivedStatement(CUSTOMER_ID);
    assert.equal(lines.length, 3);
    assert.deepEqual(
      lines.map((l) => l.kind),
      ["invoice", "return", "receipt"],
    );
    assert.equal(lines[0]!.debit, 1000);
    assert.equal(lines[1]!.credit, 200);
    assert.equal(lines[2]!.credit, 300);
    assert.equal(lines[0]!.href, "/sales-invoices/si-1");
    assert.equal(lines[1]!.href, "/sales-returns/sr-1");
  });

  it("ages credit invoices after return credits", () => {
    createCustomer({
      code: "CUS-AR",
      nameEn: "AR Customer",
      nameAr: "عميل ذمم",
      countryCode: "EG",
      phone: "",
      email: "",
      whatsapp: "",
      taxId: "",
      addressEn: "",
      addressAr: "",
      notes: "",
      status: "active",
    } satisfies CustomerFormValues);
    // Override id by seeding invoice against CUSTOMER_ID with credit method
    __resetSalesInvoicesStoreForTests([
      invoice({ paymentMethod: "credit" }),
      invoice({
        id: "si-cash",
        number: "SI-CASH",
        paymentMethod: "cash",
        status: "posted",
      }),
    ]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    const aging = listArAgingRows("2026-03-01");
    const si1 = aging.find((r) => r.invoiceId === "si-1");
    assert.equal(si1?.outstandingAmount, 800);
    assert.equal(si1?.bucket, "d1_30");
    // A posted cash invoice with no settlement receipt is still owed: the
    // balance counts it, so aging must too (AM-16 — aging total = balance).
    assert.ok(aging.some((r) => r.invoiceId === "si-cash"));
    const total = aging.reduce((sum, r) => sum + r.outstandingAmount, 0);
    assert.equal(total, buildCustomerHistorySummary(CUSTOMER_ID).outstanding);
  });

  it("applies unallocated receipts FIFO to AR aging", () => {
    __resetSalesInvoicesStoreForTests([
      invoice({ paymentMethod: "credit" }),
    ]);
    __resetSalesReturnsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([receipt({ amount: 400 })]);
    const aging = listArAgingRows("2026-03-01");
    assert.equal(aging.length, 1);
    assert.equal(aging[0]!.outstandingAmount, 600);
  });

  it("applies invoice-linked receipts before FIFO", () => {
    __resetSalesInvoicesStoreForTests([
      invoice({ id: "si-a", number: "SI-A", paymentMethod: "credit" }),
      invoice({
        id: "si-b",
        number: "SI-B",
        paymentMethod: "credit",
        invoiceDate: "2026-02-15",
      }),
    ]);
    __resetSalesReturnsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([
      receipt({
        id: "rp-linked",
        amount: 200,
        salesInvoiceId: "si-b",
      }),
    ]);
    const aging = listArAgingRows("2026-03-01");
    const a = aging.find((r) => r.invoiceId === "si-a");
    const b = aging.find((r) => r.invoiceId === "si-b");
    assert.equal(a?.outstandingAmount, 1000);
    assert.equal(b?.outstandingAmount, 800);
  });
});
