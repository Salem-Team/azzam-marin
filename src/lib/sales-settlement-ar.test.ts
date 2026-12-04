import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { listArAgingRows } from "@/lib/customer-ar";
import {
  __resetCustomersStoreForTests,
  createCustomer,
} from "@/lib/customers-store";
import { __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  listReceiptsPayments,
  postReceiptPayment,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  __resetSalesInvoicesStoreForTests,
  getSalesInvoiceById,
} from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import type { CustomerFormValues } from "@/types/customer";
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

describe("sales settlement AR integrity", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetReceiptsPaymentsStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
    __resetCustomersStoreForTests([]);
  });

  it("binds cash settlement to salesInvoiceId so credit aging is not FIFO-stolen", () => {
    const customer = createCustomer({
      code: "CUS-SET",
      nameEn: "Settle",
      nameAr: "تسوية",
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

    __resetSalesInvoicesStoreForTests([
      {
        id: "si-credit",
        number: "SI-CR",
        customerId: customer.id,
        warehouseId: "wh-main",
        invoiceDate: "2026-01-01",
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
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
      {
        id: "si-cash",
        number: "SI-CA",
        customerId: customer.id,
        warehouseId: "wh-main",
        invoiceDate: "2026-01-02",
        paymentMethod: "cash",
        status: "posted",
        currency: "USD",
        notes: "",
        lines: [
          {
            itemId: "item-1",
            itemCode: "ITM-1",
            descriptionEn: "Part",
            descriptionAr: "قطعة",
            quantity: 5,
            unitPrice: 100,
            discount: 0,
          },
        ],
        createdAt: "2026-01-02T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);

    const draft = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "500",
      currency: "USD",
      documentDate: "2026-01-02",
      notes: "Settlement for SI-CA",
      salesInvoiceId: "si-cash",
    });
    postReceiptPayment(draft.id);

    const voucher = listReceiptsPayments().find((v) => v.id === draft.id);
    assert.equal(voucher?.salesInvoiceId, "si-cash");

    const aging = listArAgingRows("2026-02-01");
    const creditRow = aging.find((r) => r.invoiceId === "si-credit");
    const cashRow = aging.find((r) => r.invoiceId === "si-cash");
    assert.equal(creditRow?.outstandingAmount, 1000);
    assert.equal(cashRow, undefined);
  });

  it("clears settlementReceiptId when settlement voucher is voided", () => {
    const customer = createCustomer({
      code: "CUS-VOID",
      nameEn: "Void",
      nameAr: "إبطال",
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

    const base: SalesInvoiceRecord = {
      id: "si-settle",
      number: "SI-S",
      customerId: customer.id,
      warehouseId: "wh-main",
      invoiceDate: "2026-01-02",
      paymentMethod: "cash",
      status: "posted",
      currency: "USD",
      notes: "",
      lines: [
        {
          itemId: "item-1",
          itemCode: "ITM-1",
          descriptionEn: "Part",
          descriptionAr: "قطعة",
          quantity: 2,
          unitPrice: 50,
          discount: 0,
        },
      ],
      createdAt: "2026-01-02T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      settlementReceiptId: null,
    };
    __resetSalesInvoicesStoreForTests([base]);

    const draft = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "100",
      currency: "USD",
      documentDate: "2026-01-02",
      notes: "Settlement",
      salesInvoiceId: "si-settle",
    });
    postReceiptPayment(draft.id);
    __resetSalesInvoicesStoreForTests([
      { ...base, settlementReceiptId: draft.id },
    ]);
    voidReceiptPayment(draft.id);
    assert.equal(getSalesInvoiceById("si-settle")?.settlementReceiptId, null);
  });

  it("rejects voucher currency mismatched to cashbox", () => {
    const customer = createCustomer({
      code: "CUS-FX",
      nameEn: "FX",
      nameAr: "عملة",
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

    const draft = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "10",
      currency: "EGP",
      documentDate: "2026-01-02",
      notes: "",
    });

    assert.throws(
      () => postReceiptPayment(draft.id),
      (e: unknown) =>
        e instanceof Error &&
        "code" in e &&
        (e as { code: string }).code === "currency-mismatch",
    );
  });
});
