import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { buildSupplierDerivedStatement, listApAgingRows } from "@/lib/accounts-payable";
import { createBankAccount, getBankAccountById, __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import {
  bounceCheque,
  cancelCheque,
  ChequeError,
  chequesDueWithin,
  clearCheque,
  collectCheque,
  createCheque,
  depositCheque,
  updateCheque,
  __resetChequesStoreForTests,
} from "@/lib/cheques-store";
import { buildCustomerDerivedStatement, buildCustomerHistorySummary, listArAgingRows } from "@/lib/customer-ar";
import { createCustomer, __resetCustomersStoreForTests } from "@/lib/customers-store";
import { buildCustomerBalanceRows, buildSupplierBalanceRows } from "@/lib/finance-balances";
import { classifyMovement as classifyCategory } from "@/lib/finance-hub";
import { classifyMovement } from "@/lib/financial-reports-hub";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetPurchaseReturnsStoreForTests } from "@/lib/purchase-returns-store";
import {
  purchaseInvoiceEffectiveOutstanding,
  salesInvoiceEffectiveOutstanding,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import { __resetSettlementDiscountsStoreForTests } from "@/lib/settlement-discounts-store";
import { computeSmartAlerts } from "@/lib/smart-alerts";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import type { ChequeFormValues } from "@/types/cheque";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { SalesInvoiceRecord } from "@/types/sales";
import type { SupplierRecord } from "@/types/supplier";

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

const supplier: SupplierRecord = {
  id: "sup-sds",
  code: "SUP-SDS",
  origin: "user",
  nameEn: "Discount Supplier",
  nameAr: "مورد خصم",
  countryCode: "EG",
  category: "spareParts",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" },
  status: "active",
  totalPurchases: 0,
  totalPayments: 0,
  balance: 0,
  lastTransactionDate: "2026-01-01",
  purchaseOrderIds: [],
  purchaseIds: [],
  paymentIds: [],
};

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

function purchaseInvoice(p: Partial<PurchaseInvoiceRecord> & Pick<PurchaseInvoiceRecord, "id" | "invoiceDate">): PurchaseInvoiceRecord {
  const lines = p.lines ?? [
    { id: `${p.id}-l1`, itemId: "item-1", itemCode: "ITM-1", descriptionEn: "Part", descriptionAr: "قطعة", quantity: 10, unitPrice: 50, goodsReceiptId: null },
  ];
  const total = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  return {
    number: p.id,
    supplierId: supplier.id,
    purchaseOrderId: "",
    goodsReceiptIds: [],
    supplierInvoiceNumber: "",
    dueDate: p.invoiceDate,
    currency: "USD",
    status: "posted",
    warehouseId: "wh-1",
    origin: "direct",
    notes: "",
    lines,
    paymentMethod: "credit",
    outstandingAmount: total,
    postedAt: STAMP,
    voidedAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...p,
  };
}

let customerId = "";
let bankId = "";

function form(p: Partial<ChequeFormValues> & Pick<ChequeFormValues, "direction" | "partyId">): ChequeFormValues {
  return {
    chequeNumber: "100200",
    drawerBank: "NBE",
    bankAccountId: "",
    amount: "300",
    currency: "USD",
    issueDate: "2026-03-05",
    dueDate: "2026-04-05",
    documentDate: "2026-03-05",
    notes: "",
    ...p,
  };
}

const isCode = (code: string) => (e: unknown) => e instanceof ChequeError && e.code === code;

describe("cheques register (TA3-CHQ)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCustomersStoreForTests([]);
    __resetSuppliersStoreForTests([supplier]);
    __resetSalesInvoicesStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
    __resetPurchaseReturnsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetSettlementDiscountsStoreForTests([]);
    __resetBankAccountsStoreForTests();
    __resetChequesStoreForTests([]);
    customerId = createCustomer({
      code: "CUS-CHQ",
      nameEn: "Cheque Customer",
      nameAr: "عميل شيكات",
      countryCode: "EG",
      phone: "",
      email: "",
      whatsapp: "",
      taxId: "",
      addressEn: "",
      addressAr: "",
      notes: "",
      status: "active",
    }).id;
    bankId = createBankAccount({
      code: "BANK-CHQ",
      nameEn: "Cheque bank",
      nameAr: "بنك الشيكات",
      bankName: "NBE",
      accountNumber: "1",
      currency: "USD",
      status: "active",
      openingBalance: "1000",
    }).id;
  });

  it("received cheque credits the customer on receipt; collection moves money in once (TA3-CHQ-02)", () => {
    __resetSalesInvoicesStoreForTests([salesInvoice(customerId)]);
    const c = createCheque(form({ direction: "received", partyId: customerId }));
    assert.match(c.number, /^CHR-/);
    assert.equal(c.status, "received");
    assert.equal(buildCustomerHistorySummary(customerId).outstandingUsd, 700);
    assert.equal(salesInvoiceEffectiveOutstanding("si-1"), 700, "FIFO against the oldest invoice");
    assert.equal(listArAgingRows("2026-03-31")[0]!.outstandingAmount, 700);
    assert.equal(listArAgingRows("2026-03-04")[0]!.outstandingAmount, 1000, "not counted before it was received");
    assert.equal(buildCustomerBalanceRows().find((r) => r.customerId === customerId)!.chequesUsd, 300);
    assert.equal(getBankAccountById(bankId)!.balance, 1000, "no money until collected");

    assert.throws(() => collectCheque(c.id), isCode("invalid-transition"), "must be deposited first");
    depositCheque(c.id, bankId);
    collectCheque(c.id, "2026-04-06");
    collectCheque(c.id, "2026-04-06");
    assert.equal(getBankAccountById(bankId)!.balance, 1300);
    const m = getBankAccountById(bankId)!.movements[0]!;
    assert.equal(m.referenceType, "cheque");
    assert.equal(classifyMovement(m), "customer_collection");
    assert.equal(classifyCategory(m).category, "collection");
    assert.equal(buildCustomerHistorySummary(customerId).outstandingUsd, 700, "collection does not credit twice");
    assert.throws(() => bounceCheque(c.id), isCode("invalid-transition"));
  });

  it("bounce restores the customer balance and shows both lines on the statement", () => {
    __resetSalesInvoicesStoreForTests([salesInvoice(customerId)]);
    const c = createCheque(form({ direction: "received", partyId: customerId }));
    depositCheque(c.id, bankId);
    bounceCheque(c.id, "2026-04-07");
    assert.equal(buildCustomerHistorySummary(customerId).outstandingUsd, 1000);
    assert.equal(getBankAccountById(bankId)!.balance, 1000);
    assert.equal(listArAgingRows("2026-04-01")[0]!.outstandingAmount, 700, "still counted before the bounce date");
    assert.equal(listArAgingRows("2026-04-08")[0]!.outstandingAmount, 1000);
    const lines = buildCustomerDerivedStatement(customerId).filter((l) => l.href?.includes(c.id));
    assert.deepEqual(
      lines.map((l) => [l.date, l.debit, l.credit]),
      [
        ["2026-03-05", 0, 300],
        ["2026-04-07", 300, 0],
      ],
    );
  });

  it("issued cheque settles the supplier on issue, clearing debits the bank, cancel restores (TA3-CHQ-03)", () => {
    __resetPurchaseInvoicesStoreForTests([purchaseInvoice({ id: "pi-1", invoiceDate: "2026-03-01" })]);
    assert.throws(() => createCheque(form({ direction: "issued", partyId: supplier.id })), isCode("bank-required"));
    const c = createCheque(form({ direction: "issued", partyId: supplier.id, bankAccountId: bankId, amount: "200" }));
    assert.match(c.number, /^CHI-/);
    assert.equal(listApAgingRows("2026-03-31")[0]!.outstandingAmount, 300);
    assert.equal(purchaseInvoiceEffectiveOutstanding("pi-1"), 300);
    assert.equal(buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!.outstandingUsd, 300);
    clearCheque(c.id, "2026-04-05");
    assert.equal(getBankAccountById(bankId)!.balance, 800);
    assert.equal(classifyMovement(getBankAccountById(bankId)!.movements[0]!), "supplier_payment");
    assert.throws(() => cancelCheque(c.id), isCode("invalid-transition"));

    const c2 = createCheque(form({ direction: "issued", partyId: supplier.id, bankAccountId: bankId, amount: "100", chequeNumber: "100201" }));
    assert.equal(listApAgingRows("2026-03-31")[0]!.outstandingAmount, 200);
    cancelCheque(c2.id, "2026-04-01");
    assert.equal(listApAgingRows("2026-04-02")[0]!.outstandingAmount, 300);
    assert.equal(getBankAccountById(bankId)!.balance, 800, "cancelled cheque never touched the bank");
    const stmt = buildSupplierDerivedStatement(supplier.id).filter((l) => l.href?.includes(c2.id));
    assert.deepEqual(stmt.map((l) => [l.debit, l.credit]), [[0, 100], [100, 0]]);
  });

  it("clearing refuses when the bank is short", () => {
    const c = createCheque(form({ direction: "issued", partyId: supplier.id, bankAccountId: bankId, amount: "1500" }));
    assert.throws(() => clearCheque(c.id), isCode("insufficient-funds"));
    assert.equal(getBankAccountById(bankId)!.balance, 1000);
  });

  it("validates input, blocks duplicates and locks financial fields after recording (TA3-CHQ-01)", () => {
    assert.throws(() => createCheque(form({ direction: "received", partyId: "" })), isCode("party-required"));
    assert.throws(() => createCheque(form({ direction: "received", partyId: supplier.id })), isCode("party-not-found"));
    assert.throws(() => createCheque(form({ direction: "received", partyId: customerId, chequeNumber: " " })), isCode("cheque-number-required"));
    assert.throws(() => createCheque(form({ direction: "received", partyId: customerId, amount: "0" })), isCode("invalid-amount"));
    assert.throws(() => createCheque(form({ direction: "received", partyId: customerId, dueDate: "2026-03-01" })), isCode("due-before-issue"));
    const c = createCheque(form({ direction: "received", partyId: customerId }));
    assert.throws(() => createCheque(form({ direction: "received", partyId: customerId })), isCode("duplicate"));
    const edited = updateCheque(c.id, form({ direction: "received", partyId: customerId, dueDate: "2026-05-01", notes: "postdated" }));
    assert.equal(edited.dueDate, "2026-05-01");
    assert.throws(() => updateCheque(c.id, form({ direction: "received", partyId: customerId, amount: "350" })), isCode("locked-fields"));
    depositCheque(c.id, bankId);
    assert.throws(() => updateCheque(c.id, form({ direction: "received", partyId: customerId })), isCode("not-editable"));
  });

  it("due list and smart alert cover open cheques within N days (TA3-CHQ-04)", () => {
    const soon = createCheque(form({ direction: "received", partyId: customerId, dueDate: "2026-04-05" }));
    createCheque(form({ direction: "received", partyId: customerId, chequeNumber: "2", dueDate: "2026-06-01" }));
    const past = createCheque(form({ direction: "issued", partyId: supplier.id, bankAccountId: bankId, chequeNumber: "3", dueDate: "2026-03-20", amount: "50" }));
    const due = chequesDueWithin(7, "2026-04-01");
    assert.deepEqual(due.map((c) => c.id), [past.id, soon.id]);
    const alerts = computeSmartAlerts("2026-04-01").filter((a) => a.type === "cheque_due");
    assert.equal(alerts.length, 2);
    assert.equal(alerts.find((a) => a.entityId === past.id)!.severity, "warning", "12 days past due");
    assert.equal(alerts.find((a) => a.entityId === soon.id)!.severity, "info");
    const later = computeSmartAlerts("2026-04-04").find((a) => a.entityId === past.id)!;
    assert.equal(later.severity, "critical", "15 days past due ≥ 14 critical days");
    clearCheque(past.id);
    assert.ok(!computeSmartAlerts("2026-04-04").some((a) => a.entityId === past.id), "cleared cheques drop out");
  });
});
