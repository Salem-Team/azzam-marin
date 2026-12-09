/**
 * Annex §10 end-to-end financial scenarios (A–I) + negative integrity cases.
 * Domain-level execution against real stores — not UI mocks.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  buildSupplierDerivedStatement,
  listApAgingRows,
  postedPurchaseInvoiceOutstandingByCurrency,
} from "@/lib/accounts-payable";
import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  getBankAccountById,
  listBankAccounts,
  transferBetweenBankAccounts,
  BankAccountError,
} from "@/lib/bank-accounts-store";
import {
  __resetCashboxesStoreForTests,
  getCashboxById,
} from "@/lib/cashboxes-store";
import {
  buildCustomerDerivedStatement,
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
import {
  exportAgingCsv,
  exportCustomerStatementCsv,
  exportTreasuryMovementsCsv,
  listBankMovementRows,
  listCashMovementRows,
} from "@/lib/finance-reports";
import {
  __resetPurchaseInvoicesStoreForTests,
  getPurchaseInvoiceById,
} from "@/lib/purchase-invoices-store";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  getReceiptPaymentById,
  postReceiptPayment,
  ReceiptPaymentError,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import {
  __resetSalesReturnsStoreForTests,
  postSalesReturn,
} from "@/lib/sales-returns-store";
import {
  __resetSuppliersStoreForTests,
  applySupplierPurchasePosting,
  createSupplier,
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

function seedCreditSi(opts: {
  id: string;
  number: string;
  customerId: string;
  amount: number;
  currency?: "USD" | "EGP";
  invoiceDate?: string;
}) {
  __resetSalesInvoicesStoreForTests([
    {
      id: opts.id,
      number: opts.number,
      customerId: opts.customerId,
      warehouseId: "wh-main",
      invoiceDate: opts.invoiceDate ?? "2026-01-01",
      paymentMethod: "credit",
      status: "posted",
      currency: opts.currency ?? "USD",
      notes: "",
      lines: [
        {
          itemId: "item-1",
          itemCode: "ITM",
          descriptionEn: "x",
          descriptionAr: "x",
          quantity: 1,
          unitPrice: opts.amount,
          discount: 0,
        },
      ],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      settlementReceiptId: null,
    },
  ]);
}

function seedPostedPi(opts: {
  id: string;
  number: string;
  supplierId: string;
  amount: number;
  currency?: "USD" | "EGP";
  invoiceDate?: string;
  dueDate?: string;
}) {
  __resetPurchaseInvoicesStoreForTests([
    {
      id: opts.id,
      number: opts.number,
      supplierId: opts.supplierId,
      purchaseOrderId: "po-seed",
      goodsReceiptIds: [],
      supplierInvoiceNumber: "V-1",
      invoiceDate: opts.invoiceDate ?? "2026-01-01",
      dueDate: opts.dueDate ?? "2026-01-31",
      currency: opts.currency ?? "USD",
      status: "posted",
      warehouseId: "",
      origin: "matched",
      notes: "",
      lines: [
        {
          id: `${opts.id}-l1`,
          itemId: "item-1",
          itemCode: "ITM",
          descriptionEn: "x",
          descriptionAr: "x",
          quantity: 1,
          unitPrice: opts.amount,
          goodsReceiptId: "",
        },
      ],
      outstandingAmount: opts.amount,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      postedAt: "2026-01-01T00:00:00.000Z",
      voidedAt: null,
    },
  ]);
  applySupplierPurchasePosting(opts.supplierId, opts.amount, opts.id);
}

function fundCashbox(customerId: string, amount: number, date = "2026-01-01") {
  const fund = createReceiptPayment({
    type: "receipt",
    partyType: "customer",
    partyId: customerId,
    funding: "cashbox",
    cashboxId: "cb-main",
    bankAccountId: "",
    amount: String(amount),
    currency: "USD",
    documentDate: date,
    notes: "fund",
  });
  postReceiptPayment(fund.id);
  return fund;
}

function fundBank(
  customerId: string,
  bankId: string,
  amount: number,
  date = "2026-01-01",
) {
  const fund = createReceiptPayment({
    type: "receipt",
    partyType: "customer",
    partyId: customerId,
    funding: "bank",
    cashboxId: "",
    bankAccountId: bankId,
    amount: String(amount),
    currency: "USD",
    documentDate: date,
    notes: "fund",
  });
  postReceiptPayment(fund.id);
  return fund;
}

describe("accounting-e2e-scenarios §10", () => {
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

  it("A — sales credit SI → partial/full receipt → AR, cash, statement, KPIs", () => {
    const customer = createCustomer(customerForm("CUS-A"));
    seedCreditSi({
      id: "si-a",
      number: "SI-A",
      customerId: customer.id,
      amount: 1000,
    });

    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-a")
        ?.outstandingAmount,
      1000,
    );

    const boxBefore = getCashboxById("cb-main")!.balance;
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
    assert.equal(getCashboxById("cb-main")!.balance, boxBefore + 400);
    assert.equal(buildCustomerHistorySummary(customer.id).outstandingUsd, 600);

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
    assert.equal(getCashboxById("cb-main")!.balance, boxBefore + 1000);

    const stmt = buildCustomerDerivedStatement(customer.id);
    assert.ok(stmt.some((l) => l.kind === "invoice" && l.id === "si-a"));
    assert.ok(stmt.some((l) => l.kind === "receipt" && l.id === r1.id));
    assert.ok(stmt.some((l) => l.kind === "receipt" && l.id === r2.id));

    const kpi = buildFinanceOverviewKpis();
    assert.equal(kpi.accountsReceivableUsd, 0);
    assert.ok(kpi.cashUsd >= boxBefore + 1000 - 0.01);
  });

  it("B — unallocated receipt FIFO-applies to oldest AR", () => {
    const customer = createCustomer(customerForm("CUS-B"));
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-old",
        number: "SI-OLD",
        customerId: customer.id,
        warehouseId: "wh-main",
        invoiceDate: "2026-01-01",
        paymentMethod: "credit",
        status: "posted",
        currency: "USD",
        notes: "",
        lines: [
          {
            itemId: "i",
            itemCode: "c",
            descriptionEn: "d",
            descriptionAr: "د",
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
        id: "si-new",
        number: "SI-NEW",
        customerId: customer.id,
        warehouseId: "wh-main",
        invoiceDate: "2026-01-15",
        paymentMethod: "credit",
        status: "posted",
        currency: "USD",
        notes: "",
        lines: [
          {
            itemId: "i",
            itemCode: "c",
            descriptionEn: "d",
            descriptionAr: "د",
            quantity: 1,
            unitPrice: 200,
            discount: 0,
          },
        ],
        createdAt: "2026-01-15T00:00:00.000Z",
        updatedAt: "2026-01-15T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);

    const unalloc = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "50",
      currency: "USD",
      documentDate: "2026-01-20",
      notes: "unallocated",
    });
    postReceiptPayment(unalloc.id);

    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-old")
        ?.outstandingAmount,
      50,
    );
    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-new")
        ?.outstandingAmount,
      200,
    );
    assert.equal(buildCustomerHistorySummary(customer.id).outstandingUsd, 250);
  });

  it("C — sales return reduces AR; cannot double-post return credit path", () => {
    const customer = createCustomer(customerForm("CUS-C"));
    // 5 × 100 = 500; return qty 2 → credit 200 → outstanding 300
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-c",
        number: "SI-C",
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
            quantity: 5,
            unitPrice: 100,
            discount: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);

    // Seed posted return credit without inventory posting path (AR projection SoT).
    __resetSalesReturnsStoreForTests([
      {
        id: "sr-c",
        number: "SR-C",
        invoiceId: "si-c",
        warehouseId: "wh-main",
        returnDate: "2026-01-12",
        reason: "quality",
        status: "posted",
        notes: "",
        lines: [{ itemId: "item-1", quantity: 2, condition: "sellable" }],
        createdAt: "2026-01-12T00:00:00.000Z",
        updatedAt: "2026-01-12T00:00:00.000Z",
        stockPostedAt: "2026-01-12T00:00:00.000Z",
      },
    ]);

    assert.equal(buildCustomerHistorySummary(customer.id).outstandingUsd, 300);
    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-c")
        ?.outstandingAmount,
      300,
    );

    // Idempotent post of an already-posted return (domain no-op)
    const again = postSalesReturn("sr-c");
    assert.equal(again.status, "posted");
    assert.equal(buildCustomerHistorySummary(customer.id).outstandingUsd, 300);
  });

  it("D/E — posted PI opens AP; linked partial+full payment; overpayment rejected", () => {
    const supplier = createSupplier(supplierForm("SUP-DE"));
    const fundCustomer = createCustomer(customerForm("CUS-DE-FUND"));
    seedPostedPi({
      id: "pi-de",
      number: "PI-DE",
      supplierId: supplier.id,
      amount: 800,
    });

    assert.equal(
      listApAgingRows("2026-02-01").find((r) => r.invoiceId === "pi-de")
        ?.outstandingAmount,
      800,
    );
    assert.equal(postedPurchaseInvoiceOutstandingByCurrency(supplier.id).USD, 800);

    fundCashbox(fundCustomer.id, 1000);
    const boxBeforePay = getCashboxById("cb-main")!.balance;

    const p1 = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "300",
      currency: "USD",
      documentDate: "2026-01-10",
      notes: "",
      purchaseInvoiceId: "pi-de",
    });
    postReceiptPayment(p1.id);

    assert.equal(getPurchaseInvoiceById("pi-de")!.outstandingAmount, 500);
    assert.equal(
      listApAgingRows("2026-02-01").find((r) => r.invoiceId === "pi-de")
        ?.outstandingAmount,
      500,
    );
    assert.equal(getCashboxById("cb-main")!.balance, boxBeforePay - 300);

    assert.throws(
      () =>
        createReceiptPayment({
          type: "payment",
          partyType: "supplier",
          partyId: supplier.id,
          funding: "cashbox",
          cashboxId: "cb-main",
          bankAccountId: "",
          amount: "501",
          currency: "USD",
          documentDate: "2026-01-11",
          notes: "",
          purchaseInvoiceId: "pi-de",
        }),
      (e: unknown) =>
        e instanceof ReceiptPaymentError && e.code === "overpayment",
    );
    assert.equal(getPurchaseInvoiceById("pi-de")!.outstandingAmount, 500);
    assert.equal(getCashboxById("cb-main")!.balance, boxBeforePay - 300);

    const p2 = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "500",
      currency: "USD",
      documentDate: "2026-01-20",
      notes: "",
      purchaseInvoiceId: "pi-de",
    });
    postReceiptPayment(p2.id);

    assert.equal(getPurchaseInvoiceById("pi-de")!.outstandingAmount, 0);
    assert.equal(
      listApAgingRows("2026-02-01").find((r) => r.invoiceId === "pi-de"),
      undefined,
    );

    const stmt = buildSupplierDerivedStatement(supplier.id);
    assert.ok(stmt.some((l) => l.kind === "invoice" && l.id === "pi-de"));
    assert.ok(stmt.some((l) => l.kind === "payment" && l.id === p1.id));
    assert.ok(stmt.some((l) => l.kind === "payment" && l.id === p2.id));
  });

  it("F — cashbox receipt/payment balance trail + duplicate post no-op", () => {
    const customer = createCustomer(customerForm("CUS-F"));
    const supplier = createSupplier(supplierForm("SUP-F"));
    const before = getCashboxById("cb-main")!.balance;

    const receipt = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "120",
      currency: "USD",
      documentDate: "2026-01-05",
      notes: "",
    });
    const posted = postReceiptPayment(receipt.id);
    const again = postReceiptPayment(receipt.id);
    assert.equal(again.id, posted.id);
    assert.equal(getCashboxById("cb-main")!.balance, before + 120);

    const pay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "40",
      currency: "USD",
      documentDate: "2026-01-06",
      notes: "",
    });
    postReceiptPayment(pay.id);
    assert.equal(getCashboxById("cb-main")!.balance, before + 80);

    const cashRows = listCashMovementRows();
    assert.ok(cashRows.some((r) => r.movement.referenceId === receipt.id));
    assert.ok(cashRows.some((r) => r.movement.referenceId === pay.id));
  });

  it("G — bank ops + same-currency transfer conserves money", () => {
    createBankAccount({
      code: "BANK-USD-B",
      nameEn: "B",
      nameAr: "ب",
      bankName: "Demo",
      accountNumber: "2",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    const a = listBankAccounts().find((b) => b.code === "BANK-USD")!;
    const b = listBankAccounts().find((b) => b.code === "BANK-USD-B")!;
    const customer = createCustomer(customerForm("CUS-G"));
    fundBank(customer.id, a.id, 200);

    const supplier = createSupplier(supplierForm("SUP-G"));
    const pay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "bank",
      cashboxId: "",
      bankAccountId: a.id,
      amount: "30",
      currency: "USD",
      documentDate: "2026-01-05",
      notes: "",
    });
    postReceiptPayment(pay.id);

    const a1 = getBankAccountById(a.id)!;
    const b1 = getBankAccountById(b.id)!;
    const totalBefore = a1.balance + b1.balance;
    transferBetweenBankAccounts({
      fromBankAccountId: a1.id,
      toBankAccountId: b1.id,
      amount: 50,
      notes: "xfer",
    });
    const a2 = getBankAccountById(a.id)!;
    const b2 = getBankAccountById(b.id)!;
    assert.equal(a2.balance + b2.balance, totalBefore);
    assert.equal(a2.balance, a1.balance - 50);
    assert.equal(b2.balance, b1.balance + 50);

    assert.throws(
      () =>
        transferBetweenBankAccounts({
          fromBankAccountId: a2.id,
          toBankAccountId: a2.id,
          amount: 1,
          notes: "",
        }),
      (e: unknown) => e instanceof BankAccountError,
    );

    const bankRows = listBankMovementRows();
    assert.ok(bankRows.length >= 3);
  });

  it("H — AR/AP aging as-of ignores future-dated linked settlements", () => {
    const customer = createCustomer(customerForm("CUS-H"));
    seedCreditSi({
      id: "si-h",
      number: "SI-H",
      customerId: customer.id,
      amount: 400,
    });
    const lateReceipt = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "100",
      currency: "USD",
      documentDate: "2026-02-15",
      notes: "",
      salesInvoiceId: "si-h",
    });
    postReceiptPayment(lateReceipt.id);

    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-h")
        ?.outstandingAmount,
      400,
    );
    assert.equal(
      listArAgingRows("2026-02-20").find((r) => r.invoiceId === "si-h")
        ?.outstandingAmount,
      300,
    );

    const supplier = createSupplier(supplierForm("SUP-H"));
    const fundCustomer = createCustomer(customerForm("CUS-H-FUND"));
    seedPostedPi({
      id: "pi-h",
      number: "PI-H",
      supplierId: supplier.id,
      amount: 600,
    });
    fundCashbox(fundCustomer.id, 600);
    const latePay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "150",
      currency: "USD",
      documentDate: "2026-02-15",
      notes: "",
      purchaseInvoiceId: "pi-h",
    });
    postReceiptPayment(latePay.id);

    // Live PI outstanding already reduced, but as-of before payment must ignore it
    assert.equal(getPurchaseInvoiceById("pi-h")!.outstandingAmount, 450);
    assert.equal(
      listApAgingRows("2026-02-01").find((r) => r.invoiceId === "pi-h")
        ?.outstandingAmount,
      600,
    );
    assert.equal(
      listApAgingRows("2026-02-20").find((r) => r.invoiceId === "pi-h")
        ?.outstandingAmount,
      450,
    );
  });

  it("I — finance overview + reports reconcile; CSV exports non-empty", () => {
    const customer = createCustomer(customerForm("CUS-I"));
    const supplier = createSupplier(supplierForm("SUP-I"));
    seedCreditSi({
      id: "si-i",
      number: "SI-I",
      customerId: customer.id,
      amount: 250,
    });
    seedPostedPi({
      id: "pi-i",
      number: "PI-I",
      supplierId: supplier.id,
      amount: 180,
    });
    const fundCustomer = createCustomer(customerForm("CUS-I-FUND"));
    fundCashbox(fundCustomer.id, 50);

    const kpi = buildFinanceOverviewKpis();
    assert.equal(kpi.accountsReceivableUsd, 250);
    assert.equal(kpi.accountsPayableUsd, 180);
    assert.ok(kpi.cashUsd >= 50);

    assert.ok(
      buildCustomerBalanceRows().some((r) => r.customerId === customer.id),
    );
    assert.ok(
      buildSupplierBalanceRows().some((r) => r.supplierId === supplier.id),
    );

    const arCsv = exportAgingCsv("ar", "2026-02-01");
    const apCsv = exportAgingCsv("ap", "2026-02-01");
    assert.ok(arCsv.includes("SI-I") || arCsv.includes("si-i") || arCsv.length > 20);
    assert.ok(apCsv.includes("PI-I") || apCsv.includes("pi-i") || apCsv.length > 20);

    const stmtCsv = exportCustomerStatementCsv(customer.id);
    assert.ok(stmtCsv.length > 10);

    const cashCsv = exportTreasuryMovementsCsv(listCashMovementRows());
    assert.ok(cashCsv.length > 10);
  });

  it("negative — bank-funded payment maps insufficient-funds; void reverses once", () => {
    // Disposable empty bank — seed BANK-USD may carry demo opening funds.
    const bank = createBankAccount({
      code: "BANK-EMPTY-NEG",
      nameEn: "Empty USD",
      nameAr: "فارغ دولار",
      bankName: "Demo",
      accountNumber: "****0000",
      currency: "USD",
      status: "active",
      openingBalance: "0",
    });
    const supplier = createSupplier(supplierForm("SUP-NEG"));
    const over = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "bank",
      cashboxId: "",
      bankAccountId: bank.id,
      amount: "5",
      currency: "USD",
      documentDate: "2026-01-02",
      notes: "",
    });
    assert.throws(() => postReceiptPayment(over.id), (e: unknown) => {
      return e instanceof ReceiptPaymentError && e.code === "insufficient-funds";
    });
    assert.equal(getBankAccountById(bank.id)!.balance, 0);
    assert.equal(getReceiptPaymentById(over.id)!.status, "draft");

    const customer = createCustomer(customerForm("CUS-NEG"));
    fundBank(customer.id, bank.id, 40);
    const pay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "bank",
      cashboxId: "",
      bankAccountId: bank.id,
      amount: "15",
      currency: "USD",
      documentDate: "2026-01-03",
      notes: "",
    });
    postReceiptPayment(pay.id);
    const mid = getBankAccountById(bank.id)!.balance;
    voidReceiptPayment(pay.id);
    assert.equal(getBankAccountById(bank.id)!.balance, mid + 15);
    const voided = voidReceiptPayment(pay.id);
    assert.equal(voided.status, "void");
    assert.equal(getBankAccountById(bank.id)!.balance, mid + 15);
  });

  it("negative — zero/invalid create paths and currency mismatch", () => {
    const customer = createCustomer(customerForm("CUS-INV"));
    assert.throws(
      () =>
        createReceiptPayment({
          type: "receipt",
          partyType: "customer",
          partyId: customer.id,
          funding: "cashbox",
          cashboxId: "cb-main",
          bankAccountId: "",
          amount: "0",
          currency: "USD",
          documentDate: "2026-01-01",
          notes: "",
        }),
      (e: unknown) => e instanceof ReceiptPaymentError,
    );

    const mismatched = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "10",
      currency: "EGP",
      documentDate: "2026-01-01",
      notes: "",
    });
    assert.throws(() => postReceiptPayment(mismatched.id), (e: unknown) => {
      return e instanceof ReceiptPaymentError && e.code === "currency-mismatch";
    });
  });
});
