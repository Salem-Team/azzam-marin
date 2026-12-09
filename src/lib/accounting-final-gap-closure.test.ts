/**
 * Final gap-closure proofs for Accounting & Finance (annex §10).
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { listArAgingRows } from "@/lib/customer-ar";
import {
  __resetCashboxesStoreForTests,
  createCashbox,
  getCashboxById,
} from "@/lib/cashboxes-store";
import {
  __resetBankAccountsStoreForTests,
} from "@/lib/bank-accounts-store";
import {
  __resetCustomersStoreForTests,
  createCustomer,
} from "@/lib/customers-store";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  getReceiptPaymentById,
  postReceiptPayment,
  ReceiptPaymentError,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  __resetSalesInvoicesStoreForTests,
  cancelSalesInvoice,
  getSalesInvoiceById,
  SalesInvoiceError,
} from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import {
  __resetSuppliersStoreForTests,
  createSupplier,
} from "@/lib/suppliers-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import type { CustomerFormValues } from "@/types/customer";
import type { SupplierFormValues } from "@/types/supplier";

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

const customerForm = (code: string): CustomerFormValues => ({
  code,
  nameEn: code,
  nameAr: code,
  countryCode: "EG",
  phone: "",
  email: "",
  whatsapp: "",
  taxId: "",
  addressEn: "",
  addressAr: "",
  notes: "",
  status: "active",
});

const supplierForm = (code: string): SupplierFormValues => ({
  code,
  nameEn: code,
  nameAr: code,
  countryCode: "JP",
  category: "engines",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  contactPerson: "",
  website: "",
  addressEn: "",
  addressAr: "",
  paymentTerms: "Net 30",
  notesEn: "",
  notesAr: "",
  bankName: "",
  accountName: "",
  iban: "",
  swift: "",
  status: "active",
});

describe("accounting-final-gap-closure", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetReceiptsPaymentsStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
    __resetCustomersStoreForTests([]);
    __resetSuppliersStoreForTests([]);
  });

  it("void receipt maps insufficient-funds and leaves voucher posted", () => {
    const customer = createCustomer(customerForm("CUS-VOID"));
    const supplier = createSupplier(supplierForm("SUP-VOID"));
    // Disposable zero box — seed MAIN may carry demo opening funds.
    const box = createCashbox({
      code: "VOID-BOX",
      nameEn: "Void box",
      nameAr: "صندوق إبطال",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    const receipt = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: box.id,
      bankAccountId: "",
      amount: "50",
      currency: "USD",
      documentDate: "2026-01-01",
      notes: "",
    });
    postReceiptPayment(receipt.id);
    assert.equal(getCashboxById(box.id)!.balance, 50);

    // Drain cash so voiding the receipt would require removing cash that was spent
    const pay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: box.id,
      bankAccountId: "",
      amount: "50",
      currency: "USD",
      documentDate: "2026-01-02",
      notes: "",
    });
    postReceiptPayment(pay.id);
    assert.equal(getCashboxById(box.id)!.balance, 0);

    assert.throws(() => voidReceiptPayment(receipt.id), (e: unknown) => {
      return e instanceof ReceiptPaymentError && e.code === "insufficient-funds";
    });
    assert.equal(getReceiptPaymentById(receipt.id)!.status, "posted");
    assert.equal(getCashboxById(box.id)!.balance, 0);
  });

  it("cancel SI fails closed when settlement void cannot reverse treasury", () => {
    const customer = createCustomer(customerForm("CUS-CAN"));
    const supplier = createSupplier(supplierForm("SUP-CAN"));
    const box = createCashbox({
      code: "CAN-BOX",
      nameEn: "Cancel box",
      nameAr: "صندوق إلغاء",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-cash",
        number: "SI-CASH",
        customerId: customer.id,
        warehouseId: "wh-main",
        invoiceDate: "2026-01-01",
        paymentMethod: "cash",
        status: "posted",
        currency: "USD",
        notes: "",
        lines: [
          {
            itemId: "item-1",
            itemCode: "ITM",
            descriptionEn: "x",
            descriptionAr: "x",
            quantity: 1,
            unitPrice: 40,
            discount: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: "rp-settle",
        stockPostedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    __resetReceiptsPaymentsStoreForTests([
      {
        id: "rp-settle",
        number: "RP-SET",
        type: "receipt",
        partyType: "customer",
        partyId: customer.id,
        cashboxId: box.id,
        bankAccountId: null,
        amount: 40,
        currency: "USD",
        status: "posted",
        documentDate: "2026-01-01",
        notes: "settlement",
        purchaseInvoiceId: null,
        salesInvoiceId: "si-cash",
        postedAt: "2026-01-01T00:00:00.000Z",
        voidedAt: null,
        partyBalanceApplied: true,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    // Put cash from settlement into the box, then drain it
    const fund = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: box.id,
      bankAccountId: "",
      amount: "40",
      currency: "USD",
      documentDate: "2026-01-01",
      notes: "mirror settlement cash",
    });
    postReceiptPayment(fund.id);
    const drain = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: box.id,
      bankAccountId: "",
      amount: "40",
      currency: "USD",
      documentDate: "2026-01-02",
      notes: "",
    });
    postReceiptPayment(drain.id);

    assert.throws(() => cancelSalesInvoice("si-cash"), (e: unknown) => {
      return (
        e instanceof SalesInvoiceError &&
        e.code.startsWith("settlement-void-")
      );
    });

    // Fail closed: SI still posted, settlement still bound, voucher still posted
    const inv = getSalesInvoiceById("si-cash")!;
    assert.equal(inv.status, "posted");
    assert.equal(inv.settlementReceiptId, "rp-settle");
    assert.equal(getReceiptPaymentById("rp-settle")!.status, "posted");
  });

  it("AR aging as-of ignores returns dated after asOf", () => {
    const customer = createCustomer(customerForm("CUS-RET"));
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-ret",
        number: "SI-RET",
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
            itemCode: "ITM",
            descriptionEn: "x",
            descriptionAr: "x",
            quantity: 10,
            unitPrice: 100,
            discount: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);
    __resetSalesReturnsStoreForTests([
      {
        id: "sr-late",
        number: "SR-LATE",
        invoiceId: "si-ret",
        warehouseId: "wh-main",
        returnDate: "2026-02-15",
        reason: "late",
        status: "posted",
        notes: "",
        lines: [{ itemId: "item-1", quantity: 3, condition: "sellable" }],
        createdAt: "2026-02-15T00:00:00.000Z",
        updatedAt: "2026-02-15T00:00:00.000Z",
        stockPostedAt: "2026-02-15T00:00:00.000Z",
      },
    ]);

    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-ret")
        ?.outstandingAmount,
      1000,
    );
    assert.equal(
      listArAgingRows("2026-02-20").find((r) => r.invoiceId === "si-ret")
        ?.outstandingAmount,
      700,
    );
  });
});
