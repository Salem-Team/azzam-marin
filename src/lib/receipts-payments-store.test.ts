import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests, listCashboxes } from "@/lib/cashboxes-store";
import {
  __resetCustomersStoreForTests,
  getCustomerById,
} from "@/lib/customers-store";
import {
  createReceiptPayment,
  postReceiptPayment,
  ReceiptPaymentError,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import type { CustomerRecord } from "@/types/customer";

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

const customer: CustomerRecord = {
  id: "cus-rp",
  code: "CUS-RP",
  nameEn: "Receipt Customer",
  nameAr: "عميل",
  countryCode: "EG",
  phone: "",
  email: "",
  whatsapp: "",
  taxId: "",
  addressEn: "",
  addressAr: "",
  notes: "",
  status: "active",
  totalSales: 1000,
  totalReceipts: 0,
  balance: 1000,
  receiptIds: [],
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
};

describe("receipts-payments-store posting", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetCustomersStoreForTests([customer]);
    __resetReceiptsPaymentsStoreForTests();
  });

  it("updates cashbox and customer totalReceipts on post", () => {
    const cashBefore = listCashboxes()[0]!.balance;

    const draft = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "250",
      currency: "USD",
      documentDate: "2026-05-01",
      notes: "",
    });

    postReceiptPayment(draft.id);

    const cashAfter = listCashboxes()[0]!.balance;
    assert.equal(cashAfter, cashBefore + 250);

    const c = getCustomerById(customer.id);
    assert.equal(c?.totalReceipts, 250);
    assert.equal(c?.balance, 1000 - 250);
  });

  it("rejects overpayment against linked sales invoice outstanding", async () => {
    const { __resetSalesInvoicesStoreForTests } = await import(
      "@/lib/sales-invoices-store"
    );
    const { __resetSalesReturnsStoreForTests } = await import(
      "@/lib/sales-returns-store"
    );
    __resetSalesReturnsStoreForTests([]);
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-link",
        number: "SI-LINK",
        customerId: customer.id,
        warehouseId: "wh-1",
        invoiceDate: "2026-05-01",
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
            quantity: 1,
            unitPrice: 100,
            discount: 0,
          },
        ],
        createdAt: "2026-05-01T00:00:00.000Z",
        updatedAt: "2026-05-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);

    assert.throws(
      () =>
        createReceiptPayment({
          type: "receipt",
          partyType: "customer",
          partyId: customer.id,
          funding: "cashbox",
          cashboxId: "cb-main",
          bankAccountId: "",
          amount: "150",
          currency: "USD",
          documentDate: "2026-05-02",
          notes: "",
          salesInvoiceId: "si-link",
        }),
      (e: unknown) =>
        e instanceof ReceiptPaymentError && e.code === "overpayment",
    );
  });
});