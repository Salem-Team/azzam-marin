/**
 * ERP-wide financial integration regression (§10).
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  listApAgingRows,
  postedPurchaseInvoiceOutstandingByCurrency,
} from "@/lib/accounts-payable";
import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  getBankAccountById,
  listBankAccounts,
  transferBetweenBankAccounts,
} from "@/lib/bank-accounts-store";
import {
  __resetCashboxesStoreForTests,
  createCashbox,
} from "@/lib/cashboxes-store";
import {
  buildCustomerHistorySummary,
  listArAgingRows,
} from "@/lib/customer-ar";
import {
  __resetCustomersStoreForTests,
  createCustomer,
} from "@/lib/customers-store";
import {
  buildCustomerBalanceRows,
  buildFinanceOverviewKpis,
  buildSupplierBalanceRows,
} from "@/lib/finance-balances";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  postReceiptPayment,
} from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import {
  __resetSuppliersStoreForTests,
  applySupplierPurchasePosting,
  createSupplier,
  getSupplierById,
} from "@/lib/suppliers-store";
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

describe("erp-financial-integration", () => {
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

  it("A/B — credit SI AR + partial then full receipt reconcile", () => {
    const customer = createCustomer(customerForm("CUS-A"));
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-a",
        number: "SI-A",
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

    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-a")
        ?.outstandingAmount,
      1000,
    );

    const r1 = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "400",
      currency: "USD",
      documentDate: "2026-01-10",
      notes: "",
      salesInvoiceId: "si-a",
    });
    postReceiptPayment(r1.id);

    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-a")
        ?.outstandingAmount,
      600,
    );
    assert.equal(buildCustomerHistorySummary(customer.id).outstandingUsd, 600);
    assert.equal(
      buildCustomerBalanceRows().find((r) => r.customerId === customer.id)
        ?.outstandingUsd,
      600,
    );

    const r2 = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "600",
      currency: "USD",
      documentDate: "2026-01-20",
      notes: "",
      salesInvoiceId: "si-a",
    });
    postReceiptPayment(r2.id);

    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-a"),
      undefined,
    );
    assert.equal(buildCustomerHistorySummary(customer.id).outstandingUsd, 0);
  });

  it("E/F — unallocated supplier payment FIFO-reduces AP aging", () => {
    const supplier = createSupplier(supplierForm("SUP-E"));
    __resetPurchaseInvoicesStoreForTests([
      {
        id: "pi-e",
        number: "PI-E",
        supplierId: supplier.id,
        purchaseOrderId: "po-x",
        goodsReceiptIds: [],
        supplierInvoiceNumber: "V-1",
        invoiceDate: "2026-01-01",
        dueDate: "2026-01-31",
        currency: "USD",
        status: "posted",
        warehouseId: "",
        origin: "matched" as const,
        notes: "",
        lines: [
          {
            id: "pil-1",
            itemId: "item-1",
            itemCode: "ITM",
            descriptionEn: "x",
            descriptionAr: "x",
            quantity: 5,
            unitPrice: 200,
            goodsReceiptId: "",
          },
        ],
        outstandingAmount: 1000,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        postedAt: "2026-01-01T00:00:00.000Z",
        voidedAt: null,
      },
    ]);
    applySupplierPurchasePosting(supplier.id, 1000, "pi-e");

    const unalloc = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "bank",
      cashboxId: "",
      bankAccountId: "bank-usd",
      amount: "300",
      currency: "USD",
      documentDate: "2026-01-15",
      notes: "unallocated",
    });
    // Fund bank first via receipt from customer
    const fundCustomer = createCustomer(customerForm("CUS-FUND"));
    const fund = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: fundCustomer.id,
      funding: "bank",
      cashboxId: "",
      bankAccountId: "bank-usd",
      amount: "1000",
      currency: "USD",
      documentDate: "2026-01-01",
      notes: "fund",
    });
    postReceiptPayment(fund.id);
    postReceiptPayment(unalloc.id);

    assert.equal(
      listApAgingRows("2026-02-01").find((r) => r.invoiceId === "pi-e")
        ?.outstandingAmount,
      700,
    );
    assert.equal(postedPurchaseInvoiceOutstandingByCurrency(supplier.id).USD, 700);

    const linked = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "bank",
      cashboxId: "",
      bankAccountId: "bank-usd",
      amount: "700",
      currency: "USD",
      documentDate: "2026-01-20",
      notes: "",
      purchaseInvoiceId: "pi-e",
    });
    postReceiptPayment(linked.id);

    assert.equal(
      listApAgingRows("2026-02-01").find((r) => r.invoiceId === "pi-e"),
      undefined,
    );
  });

  it("G — bank transfer conserves total", () => {
    createBankAccount({
      code: "BANK-USD-2",
      nameEn: "Second",
      nameAr: "ثاني",
      bankName: "Demo",
      accountNumber: "2",
      currency: "USD",
      status: "active",
      openingBalance: "100",
    });
    const a = listBankAccounts().find((b) => b.code === "BANK-USD")!;
    const b = listBankAccounts().find((b) => b.code === "BANK-USD-2")!;
    // Fund source
    const fundCustomer = createCustomer(customerForm("CUS-TR"));
    const fund = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: fundCustomer.id,
      funding: "bank",
      cashboxId: "",
      bankAccountId: a.id,
      amount: "80",
      currency: "USD",
      documentDate: "2026-01-01",
      notes: "",
    });
    postReceiptPayment(fund.id);
    const a1 = getBankAccountById(a.id)!;
    const b1 = getBankAccountById(b.id)!;
    const totalBefore = a1.balance + b1.balance;
    transferBetweenBankAccounts({
      fromBankAccountId: a1.id,
      toBankAccountId: b1.id,
      amount: 50,
      notes: "test",
    });
    const a2 = getBankAccountById(a.id)!;
    const b2 = getBankAccountById(b.id)!;
    assert.equal(a2.balance + b2.balance, totalBefore);
  });

  it("H — currency separation on customer KPIs and overview", () => {
    const customer = createCustomer(customerForm("CUS-H"));
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-usd",
        number: "SI-U",
        customerId: customer.id,
        warehouseId: "wh-main",
        invoiceDate: "2026-01-01",
        paymentMethod: "credit",
        status: "posted",
        currency: "USD",
        notes: "",
        lines: [
          {
            itemId: "i1",
            itemCode: "A",
            descriptionEn: "a",
            descriptionAr: "ا",
            quantity: 1,
            unitPrice: 100,
            discount: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
      {
        id: "si-egp",
        number: "SI-E",
        customerId: customer.id,
        warehouseId: "wh-main",
        invoiceDate: "2026-01-01",
        paymentMethod: "credit",
        status: "posted",
        currency: "EGP",
        notes: "",
        lines: [
          {
            itemId: "i1",
            itemCode: "A",
            descriptionEn: "a",
            descriptionAr: "ا",
            quantity: 1,
            unitPrice: 500,
            discount: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);
    const hist = buildCustomerHistorySummary(customer.id);
    assert.equal(hist.outstandingUsd, 100);
    assert.equal(hist.outstandingEgp, 500);
    const kpi = buildFinanceOverviewKpis();
    assert.equal(kpi.accountsReceivableUsd, 100);
    assert.equal(kpi.accountsReceivableEgp, 500);
  });

  it("K — PI purchase posting is idempotent by invoice id", () => {
    const supplier = createSupplier(supplierForm("SUP-K"));
    applySupplierPurchasePosting(supplier.id, 250, "pi-k");
    applySupplierPurchasePosting(supplier.id, 250, "pi-k");
    const s = getSupplierById(supplier.id)!;
    assert.equal(s.totalPurchases, 250);
    assert.deepEqual(s.purchaseIds, ["pi-k"]);
  });

  it("J — supplier balance rows match AP aging after FIFO", () => {
    const supplier = createSupplier(supplierForm("SUP-J"));
    __resetPurchaseInvoicesStoreForTests([
      {
        id: "pi-j",
        number: "PI-J",
        supplierId: supplier.id,
        purchaseOrderId: "po",
        goodsReceiptIds: [],
        supplierInvoiceNumber: "v",
        invoiceDate: "2026-01-01",
        dueDate: "2026-02-01",
        currency: "USD",
        status: "posted",
        warehouseId: "",
        origin: "matched" as const,
        notes: "",
        lines: [
          {
            id: "l1",
            itemId: "i",
            itemCode: "c",
            descriptionEn: "d",
            descriptionAr: "د",
            quantity: 2,
            unitPrice: 50,
            goodsReceiptId: "",
          },
        ],
        outstandingAmount: 100,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        postedAt: "2026-01-01T00:00:00.000Z",
        voidedAt: null,
      },
    ]);
    const fundCustomer = createCustomer(customerForm("CUS-J"));
    const fund = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: fundCustomer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "40",
      currency: "USD",
      documentDate: "2026-01-01",
      notes: "",
    });
    postReceiptPayment(fund.id);
    const pay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "40",
      currency: "USD",
      documentDate: "2026-01-05",
      notes: "",
    });
    postReceiptPayment(pay.id);
    const aging = listApAgingRows("2026-03-01").find(
      (r) => r.invoiceId === "pi-j",
    );
    const row = buildSupplierBalanceRows().find(
      (r) => r.supplierId === supplier.id,
    );
    assert.equal(aging?.outstandingAmount, 60);
    assert.equal(row?.outstandingUsd, 60);
  });

  it("cashbox payment cannot drive balance negative", () => {
    const supplier = createSupplier(supplierForm("SUP-NEG"));
    // Disposable zero-balance box — seed MAIN may carry demo opening funds.
    const empty = createCashbox({
      code: "EMPTY-NEG",
      nameEn: "Empty",
      nameAr: "فارغ",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    const over = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: empty.id,
      bankAccountId: "",
      amount: "1",
      currency: "USD",
      documentDate: "2026-01-02",
      notes: "",
    });
    assert.throws(() => postReceiptPayment(over.id), (e: unknown) => {
      return (
        e instanceof Error &&
        "code" in e &&
        (e as { code: string }).code === "insufficient-funds"
      );
    });
  });
});
