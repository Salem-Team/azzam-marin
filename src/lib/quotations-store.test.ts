import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import {
  __resetSalesInvoicesStoreForTests,
  getSalesInvoiceById,
  listSalesInvoices,
} from "@/lib/sales-invoices-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import type { QuotationFormValues } from "@/types/quotation";

import {
  __resetQuotationsStoreForTests,
  applyQuotationExpiryRules,
  convertAcceptedQuotationToInvoice,
  createQuotation,
  listQuotations,
  markQuotationAccepted,
  markQuotationRejected,
  markQuotationSent,
  quotationToForm,
  quotationTotal,
  QuotationError,
  updateQuotation,
} from "./quotations-store";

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

function qtForm(
  overrides: Partial<QuotationFormValues> = {},
): QuotationFormValues {
  return {
    customerId: INITIAL_CUSTOMERS[0]!.id,
    quoteDate: "2026-12-01",
    validUntil: "2099-12-31",
    currency: "USD",
    notes: "",
    lines: [
      { itemId: "item-001", quantity: "2", unitPrice: "100", discount: "10" },
      { itemId: "item-002", quantity: "1", unitPrice: "50", discount: "0" },
    ],
    ...overrides,
  };
}

describe("quotations-store", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCustomersStoreForTests(INITIAL_CUSTOMERS);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetSalesInvoicesStoreForTests();
    __resetQuotationsStoreForTests([]);
  });

  it("creates draft quotation with line totals", () => {
    const q = createQuotation(qtForm());
    assert.equal(q.status, "draft");
    assert.equal(q.lines.length, 2);
    assert.equal(quotationTotal(q), 2 * 100 - 10 + 50);
  });

  it("rejects zero unit price (align with sales invoice)", () => {
    assert.throws(
      () =>
        createQuotation(
          qtForm({
            lines: [
              { itemId: "item-001", quantity: "1", unitPrice: "0", discount: "0" },
            ],
          }),
        ),
      (err: unknown) =>
        err instanceof QuotationError && err.code === "invalid-price",
    );
  });

  it("transitions draft → sent → accepted", () => {
    const q = createQuotation(qtForm());
    const sent = markQuotationSent(q.id);
    assert.equal(sent.status, "sent");
    const accepted = markQuotationAccepted(q.id);
    assert.equal(accepted.status, "accepted");
  });

  it("rejects convert when quotation is not accepted", () => {
    const q = createQuotation(qtForm());
    const wh = INITIAL_WAREHOUSES[0]!.id;
    assert.throws(
      () =>
        convertAcceptedQuotationToInvoice(q.id, {
          warehouseId: wh,
        }),
      (err: unknown) =>
        err instanceof QuotationError && err.code === "not-accepted",
    );
  });

  it("converts accepted quotation to invoice exactly once", () => {
    const q = createQuotation(qtForm());
    markQuotationSent(q.id);
    markQuotationAccepted(q.id);
    const wh = INITIAL_WAREHOUSES[0]!.id;

    const first = convertAcceptedQuotationToInvoice(q.id, {
      warehouseId: wh,
    });
    assert.ok(first.quotation.convertToInvoiceId);
    assert.equal(first.invoice.status, "draft");
    assert.equal(listSalesInvoices().length, 1);

    const second = convertAcceptedQuotationToInvoice(q.id, {
      warehouseId: wh,
    });
    assert.equal(second.invoice.id, first.invoice.id);
    assert.equal(listSalesInvoices().length, 1);
    assert.equal(
      getSalesInvoiceById(first.quotation.convertToInvoiceId!)?.id,
      first.invoice.id,
    );
  });

  it("marks sent quotation expired when validity is past", () => {
    const q = createQuotation(qtForm());
    const sent = markQuotationSent(q.id);
    __resetQuotationsStoreForTests([
      { ...sent, validUntil: "2020-01-01" },
    ]);
    applyQuotationExpiryRules("2026-01-02");
    const found = listQuotations().find((r) => r.id === q.id);
    assert.equal(found?.status, "expired");
  });

  it("allows reject from draft", () => {
    const q = createQuotation(qtForm());
    const rejected = markQuotationRejected(q.id);
    assert.equal(rejected.status, "rejected");
  });

  it("updates draft quotation lines", () => {
    const q = createQuotation(qtForm());
    const form = quotationToForm(q);
    form.lines = [
      { itemId: "item-001", quantity: "1", unitPrice: "40", discount: "0" },
    ];
    const updated = updateQuotation(q.id, form);
    assert.equal(updated.lines.length, 1);
    assert.equal(quotationTotal(updated), 40);
  });
});