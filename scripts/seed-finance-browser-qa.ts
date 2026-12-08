/**
 * Seeds isolated Accounting browser-QA fixtures and writes a localStorage dump.
 * Usage: npx tsx scripts/seed-finance-browser-qa.ts > /tmp/finance-browser-qa.json
 */
import assert from "node:assert/strict";

import { postedPurchaseInvoiceOutstandingByCurrency } from "@/lib/accounts-payable";
import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  getBankAccountById,
  listBankAccounts,
  transferBetweenBankAccounts,
} from "@/lib/bank-accounts-store";
import {
  __resetCashboxesStoreForTests,
  getCashboxById,
} from "@/lib/cashboxes-store";
import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import {
  __resetCustomersStoreForTests,
  createCustomer,
} from "@/lib/customers-store";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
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
} from "@/lib/suppliers-store";
import type { CustomerFormValues } from "@/types/customer";
import type { SupplierFormValues } from "@/types/supplier";

function ensureLocalStorage(): Map<string, string> {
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
  return map;
}

const customerForm = (code: string): CustomerFormValues => ({
  code,
  nameEn: "QA Browser Customer",
  nameAr: "عميل اختبار المتصفح",
  countryCode: "EG",
  phone: "",
  email: "",
  whatsapp: "",
  taxId: "",
  addressEn: "",
  addressAr: "",
  notes: "browser-qa",
  status: "active",
});

const supplierForm = (code: string): SupplierFormValues => ({
  code,
  nameEn: "QA Browser Supplier",
  nameAr: "مورد اختبار المتصفح",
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
  notesEn: "browser-qa",
  notesAr: "",
  bankName: "",
  accountName: "",
  iban: "",
  swift: "",
  status: "active",
});

const map = ensureLocalStorage();
__resetCashboxesStoreForTests();
__resetBankAccountsStoreForTests();
__resetReceiptsPaymentsStoreForTests([]);
__resetSalesReturnsStoreForTests([]);
__resetSalesInvoicesStoreForTests([]);
__resetPurchaseInvoicesStoreForTests([]);
__resetCustomersStoreForTests([]);
__resetSuppliersStoreForTests([]);

const customer = createCustomer(customerForm("QA-CUST-01"));
const supplier = createSupplier(supplierForm("QA-SUP-01"));

__resetSalesInvoicesStoreForTests([
  {
    id: "si-qa-browser",
    number: "SI-QA-B",
    customerId: customer.id,
    warehouseId: "wh-main",
    invoiceDate: "2026-04-01",
    paymentMethod: "credit",
    status: "posted",
    currency: "USD",
    notes: "browser-qa",
    lines: [
      {
        itemId: "item-1",
        itemCode: "ITM",
        descriptionEn: "QA",
        descriptionAr: "QA",
        quantity: 1,
        unitPrice: 1000,
        discount: 0,
      },
    ],
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
    settlementReceiptId: null,
  },
]);

createBankAccount({
  code: "QA-BANK-A",
  nameEn: "QA Bank A",
  nameAr: "بنك أ",
  bankName: "QA",
  accountNumber: "111",
  currency: "USD",
  status: "active",
  openingBalance: "200",
});
createBankAccount({
  code: "QA-BANK-B",
  nameEn: "QA Bank B",
  nameAr: "بنك ب",
  bankName: "QA",
  accountNumber: "222",
  currency: "USD",
  status: "active",
  openingBalance: "100",
});

const bankA = listBankAccounts().find((b) => b.code === "QA-BANK-A")!;
const bankB = listBankAccounts().find((b) => b.code === "QA-BANK-B")!;

// Partial allocated receipt against SI (leave AR outstanding for UI checks).
const rPartial = createReceiptPayment({
  type: "receipt",
  partyType: "customer",
  partyId: customer.id,
  funding: "cashbox",
  cashboxId: "cb-main",
  bankAccountId: "",
  amount: "400",
  currency: "USD",
  documentDate: "2026-04-10",
  notes: "partial-qa",
  salesInvoiceId: "si-qa-browser",
});
postReceiptPayment(rPartial.id);

// Smaller unallocated receipt — FIFO toward remaining SI (600 → 450 left).
const rUnalloc = createReceiptPayment({
  type: "receipt",
  partyType: "customer",
  partyId: customer.id,
  funding: "cashbox",
  cashboxId: "cb-main",
  bankAccountId: "",
  amount: "150",
  currency: "USD",
  documentDate: "2026-04-12",
  notes: "unallocated-fifo-qa",
});
postReceiptPayment(rUnalloc.id);

__resetPurchaseInvoicesStoreForTests([
  {
    id: "pi-qa-browser",
    number: "PI-QA-B",
    supplierId: supplier.id,
    purchaseOrderId: "po-seed",
    goodsReceiptIds: [],
    supplierInvoiceNumber: "V-QA",
    invoiceDate: "2026-04-05",
    dueDate: "2026-05-05",
    currency: "USD",
    status: "posted",
    warehouseId: "",
    origin: "matched",
    notes: "browser-qa",
    lines: [
      {
        id: "pi-qa-browser-l1",
        itemId: "item-1",
        itemCode: "ITM",
        descriptionEn: "QA buy",
        descriptionAr: "QA",
        quantity: 1,
        unitPrice: 600,
        goodsReceiptId: "",
      },
    ],
    outstandingAmount: 600,
    createdAt: "2026-04-05T00:00:00.000Z",
    updatedAt: "2026-04-05T00:00:00.000Z",
    postedAt: "2026-04-05T00:00:00.000Z",
    voidedAt: null,
  },
]);
applySupplierPurchasePosting(supplier.id, 600, "pi-qa-browser");

const payPartial = createReceiptPayment({
  type: "payment",
  partyType: "supplier",
  partyId: supplier.id,
  funding: "cashbox",
  cashboxId: "cb-main",
  bankAccountId: "",
  amount: "200",
  currency: "USD",
  documentDate: "2026-04-15",
  notes: "partial-ap-qa",
  purchaseInvoiceId: "pi-qa-browser",
});
postReceiptPayment(payPartial.id);

transferBetweenBankAccounts({
  fromBankAccountId: bankA.id,
  toBankAccountId: bankB.id,
  amount: 50,
  notes: "qa-transfer",
});

const ar = buildCustomerHistorySummary(customer.id);
const ap = postedPurchaseInvoiceOutstandingByCurrency(supplier.id);
const kpis = buildFinanceOverviewKpis();

assert.ok(ar.outstandingUsd > 0, "AR should remain after partial");
assert.ok(ap.USD > 0, "AP should remain after partial");

const dump: Record<string, string> = {};
for (const [k, v] of map.entries()) dump[k] = v;

process.stdout.write(
  JSON.stringify(
    {
      dump,
      expect: {
        customerId: customer.id,
        supplierId: supplier.id,
        arOutstandingUsd: ar.outstandingUsd,
        apUsd: ap.USD,
        cashMain: getCashboxById("cb-main")!.balance,
        bankA: getBankAccountById(bankA.id)!.balance,
        bankB: getBankAccountById(bankB.id)!.balance,
        kpiCashUsd: kpis.cashUsd,
        kpiArUsd: kpis.accountsReceivableUsd,
        kpiApUsd: kpis.accountsPayableUsd,
      },
    },
    null,
    2,
  ),
);
