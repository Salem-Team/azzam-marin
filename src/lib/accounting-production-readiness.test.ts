/**
 * Production-readiness: scalar SoT, persist failure rollback, report reconciliation.
 */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  listApAgingRows,
  postedPurchaseInvoiceOutstandingByCurrency,
} from "@/lib/accounts-payable";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import {
  __resetCashboxesStoreForTests,
  getCashboxById,
} from "@/lib/cashboxes-store";
import {
  buildCustomerHistorySummary,
  listArAgingRows,
} from "@/lib/customer-ar";
import {
  __resetCustomersStoreForTests,
  createCustomer,
  getCustomerById,
} from "@/lib/customers-store";
import {
  buildCustomerBalanceRows,
  buildFinanceOverviewKpis,
  buildSupplierBalanceRows,
} from "@/lib/finance-balances";
import {
  exportAgingCsv,
  exportCustomerStatementCsv,
} from "@/lib/finance-reports";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  getReceiptPaymentById,
  postReceiptPayment,
  ReceiptPaymentError,
} from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import {
  __resetSuppliersStoreForTests,
  applySupplierPurchasePosting,
  createSupplier,
  getSupplierById,
  supplierHasHistory,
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

describe("accounting-production-readiness", () => {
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

  it("derived AR SoT diverges from legacy customer.balance when SI posts without totalSales bump", () => {
    const customer = createCustomer(customerForm("CUS-SCALAR"));
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-scalar",
        number: "SI-SC",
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
            quantity: 1,
            unitPrice: 275,
            discount: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);

    const master = getCustomerById(customer.id)!;
    const derived = buildCustomerHistorySummary(customer.id);
    const row = buildCustomerBalanceRows().find(
      (r) => r.customerId === customer.id,
    );

    // Legacy scalar stays at seed (0) — must NOT be treated as AR SoT
    assert.equal(master.balance, 0);
    assert.equal(derived.outstandingUsd, 275);
    assert.equal(row?.outstandingUsd, 275);
    assert.notEqual(master.balance, derived.outstandingUsd);
  });

  it("supplierHasHistory ignores legacy balance scalar; derived AP is finance SoT", () => {
    const supplier = createSupplier(supplierForm("SUP-SCALAR"));
    // Force stale master scalar without linked history arrays
    const raw = getSupplierById(supplier.id)!;
    assert.equal(supplierHasHistory({ ...raw, balance: 999 }), false);

    __resetPurchaseInvoicesStoreForTests([
      {
        id: "pi-scalar",
        number: "PI-SC",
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
            quantity: 1,
            unitPrice: 90,
            goodsReceiptId: "",
          },
        ],
        outstandingAmount: 90,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        postedAt: "2026-01-01T00:00:00.000Z",
        voidedAt: null,
      },
    ]);
    applySupplierPurchasePosting(supplier.id, 90, "pi-scalar");

    assert.equal(postedPurchaseInvoiceOutstandingByCurrency(supplier.id).USD, 90);
    assert.equal(
      buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)
        ?.outstandingUsd,
      90,
    );
    assert.ok(supplierHasHistory(getSupplierById(supplier.id)!));
  });

  it("posting rolls back party+treasury when voucher persist fails", () => {
    const customer = createCustomer(customerForm("CUS-PERS"));
    const before = getCashboxById("cb-main")!.balance;
    const draft = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "33",
      currency: "USD",
      documentDate: "2026-01-05",
      notes: "",
    });

    const storage = globalThis.localStorage;
    const originalSet = storage.setItem.bind(storage);
    // Fail only the vouchers key so party/treasury can still compensate via their stores.
    storage.setItem = (key: string, value: string) => {
      if (String(key).includes("receipts-payments")) {
        throw new Error("quota");
      }
      return originalSet(key, value);
    };

    try {
      assert.throws(() => postReceiptPayment(draft.id), (e: unknown) => {
        return e instanceof ReceiptPaymentError && e.code === "persist-failed";
      });
    } finally {
      storage.setItem = originalSet;
    }

    assert.equal(getReceiptPaymentById(draft.id)!.status, "draft");
    assert.equal(getCashboxById("cb-main")!.balance, before);
    // Master totalReceipts should not keep the rolled-back posting
    assert.equal(getCustomerById(customer.id)!.totalReceipts, 0);
  });

  it("PO UI helper must not treat master supplier.balance as AP SoT", () => {
    // Purchasing surfaces must call derived AP, not the legacy master scalar.
    const supplier = createSupplier(supplierForm(`SG-${Date.now().toString(36)}`));
    const raw = getSupplierById(supplier.id)!;
    (raw as { balance: number }).balance = 9999;
    const derived = postedPurchaseInvoiceOutstandingByCurrency(supplier.id);
    assert.equal(derived.USD + derived.EGP, 0);
    assert.notEqual(raw.balance, derived.USD + derived.EGP);
  });

  it("overview KPIs and aging CSV reconcile with derived rows", () => {
    const customer = createCustomer(customerForm("CUS-REC"));
    const supplier = createSupplier(supplierForm("SUP-REC"));
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-rec",
        number: "SI-REC",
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
            quantity: 1,
            unitPrice: 120,
            discount: 0,
          },
        ],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        settlementReceiptId: null,
      },
    ]);
    __resetPurchaseInvoicesStoreForTests([
      {
        id: "pi-rec",
        number: "PI-REC",
        supplierId: supplier.id,
        purchaseOrderId: "po",
        goodsReceiptIds: [],
        supplierInvoiceNumber: "v",
        invoiceDate: "2026-01-01",
        dueDate: "2026-01-31",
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
            quantity: 1,
            unitPrice: 80,
            goodsReceiptId: "",
          },
        ],
        outstandingAmount: 80,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        postedAt: "2026-01-01T00:00:00.000Z",
        voidedAt: null,
      },
    ]);

    const kpi = buildFinanceOverviewKpis();
    assert.equal(kpi.accountsReceivableUsd, 120);
    assert.equal(kpi.accountsPayableUsd, 80);
    assert.equal(
      listArAgingRows("2026-02-01").find((r) => r.invoiceId === "si-rec")
        ?.outstandingAmount,
      120,
    );
    assert.equal(
      listApAgingRows("2026-02-01").find((r) => r.invoiceId === "pi-rec")
        ?.outstandingAmount,
      80,
    );

    const arCsv = exportAgingCsv("ar", "2026-02-01");
    const apCsv = exportAgingCsv("ap", "2026-02-01");
    assert.match(arCsv, /SI-REC/);
    assert.match(apCsv, /PI-REC/);
    assert.match(arCsv, /120/);
    assert.match(apCsv, /80/);

    const stmt = exportCustomerStatementCsv(customer.id);
    assert.match(stmt, /SI-REC/);
  });
});
