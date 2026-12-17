import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  __resetBankAccountsStoreForTests,
  createBankAccount,
  getBankAccountById,
  updateBankAccount,
} from "@/lib/bank-accounts-store";
import {
  __applyCashboxMovement,
  __resetCashboxesStoreForTests,
  createCashbox,
  getCashboxById,
  listCashboxes,
  updateCashbox,
} from "@/lib/cashboxes-store";
import {
  __resetCustomersStoreForTests,
  getCustomerById,
} from "@/lib/customers-store";
import {
  __resetSuppliersStoreForTests,
  createSupplier,
} from "@/lib/suppliers-store";
import {
  amendPostedReceipt,
  createReceiptPayment,
  getReceiptPaymentById,
  paymentFundingShortfall,
  pickFundedTreasuryAccount,
  postReceiptPayment,
  ReceiptPaymentError,
  updateReceiptPaymentDraft,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import type { CustomerRecord } from "@/types/customer";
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

  it("picks funded EGP cashbox and blocks shortfall before party mutate", () => {
    __resetSuppliersStoreForTests([]);
    const supplier = createSupplier({
      code: "SUP-FUND",
      nameEn: "Fund",
      nameAr: "تمويل",
      countryCode: "EG",
      category: "engines",
      taxId: "",
      phone: "",
      email: "",
      whatsapp: "",
      contactPerson: "",
      website: "",
      addressEn: "",
      addressAr: "",
      paymentTerms: "",
      notesEn: "",
      notesAr: "",
      bankName: "",
      accountName: "",
      iban: "",
      swift: "",
      status: "active",
    } satisfies SupplierFormValues);

    const pick = pickFundedTreasuryAccount({
      funding: "cashbox",
      currency: "EGP",
      amount: 5820,
    });
    assert.equal(pick.cashboxId, "cb-egp");

    const empty = createCashbox({
      code: "EMPTY-EGP",
      nameEn: "Empty EGP",
      nameAr: "فارغ",
      currency: "EGP",
      status: "active",
      openingBalance: "0",
    });
    const draft = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: empty.id,
      bankAccountId: "",
      amount: "100",
      currency: "EGP",
      documentDate: "2026-05-01",
      notes: "",
    });
    assert.ok(paymentFundingShortfall(draft) > 0);
    assert.throws(
      () => postReceiptPayment(draft.id),
      (e: unknown) =>
        e instanceof ReceiptPaymentError && e.code === "insufficient-funds",
    );
  });

  it("rejects settled sales invoice instead of defaulting a fake amount", async () => {
    const { __resetSalesInvoicesStoreForTests } = await import(
      "@/lib/sales-invoices-store"
    );
    const { __resetSalesReturnsStoreForTests } = await import(
      "@/lib/sales-returns-store"
    );
    __resetSalesReturnsStoreForTests([]);
    __resetSalesInvoicesStoreForTests([
      {
        id: "si-settled",
        number: "SI-SETTLED",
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

    // Fully allocate with a posted receipt first
    const full = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "100",
      currency: "USD",
      documentDate: "2026-05-02",
      notes: "",
      salesInvoiceId: "si-settled",
    });
    postReceiptPayment(full.id);

    assert.throws(
      () =>
        createReceiptPayment({
          type: "receipt",
          partyType: "customer",
          partyId: customer.id,
          funding: "cashbox",
          cashboxId: "cb-main",
          bankAccountId: "",
          amount: "100",
          currency: "USD",
          documentDate: "2026-05-03",
          notes: "",
          salesInvoiceId: "si-settled",
        }),
      (e: unknown) =>
        e instanceof ReceiptPaymentError &&
        e.code === "invoice-already-settled",
    );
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
describe("amendPostedReceipt (legacy تعديل سداد العملاء)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetCustomersStoreForTests([customer]);
    __resetReceiptsPaymentsStoreForTests();
  });

  const receipt = (amount: string) => ({
    type: "receipt" as const,
    partyType: "customer" as const,
    partyId: customer.id,
    funding: "cashbox" as const,
    cashboxId: "cb-main",
    bankAccountId: "",
    amount,
    currency: "USD" as const,
    documentDate: "2026-05-01",
    notes: "",
  });

  it("voids the original, posts the correction and moves balances by the difference only", () => {
    const cashBefore = listCashboxes()[0]!.balance;
    const first = postReceiptPayment(createReceiptPayment(receipt("250")).id);

    const fixed = amendPostedReceipt(first.id, receipt("200"));

    assert.equal(fixed.status, "posted");
    assert.equal(fixed.amount, 200);
    assert.equal(fixed.amendsId, first.id);
    const old = getReceiptPaymentById(first.id)!;
    assert.equal(old.status, "void");
    assert.equal(old.amendedById, fixed.id);
    assert.equal(listCashboxes()[0]!.balance, cashBefore + 200);
    const c = getCustomerById(customer.id);
    assert.equal(c?.totalReceipts, 200);
    assert.equal(c?.balance, 1000 - 200);
  });

  it("works when the cashbox was spent below the original amount", () => {
    const first = postReceiptPayment(createReceiptPayment(receipt("250")).id);
    const box = listCashboxes()[0]!;
    // Leave less in the box than the original receipt: voiding first would fail.
    __applyCashboxMovement(box.id, -(box.balance - 100), "test-spend", "spend", "صرف");
    const fixed = amendPostedReceipt(first.id, receipt("260"));
    assert.equal(fixed.amount, 260);
    assert.equal(listCashboxes()[0]!.balance, 100 + 10);
  });

  it("refuses drafts and leaves everything unchanged on failure", () => {
    const draft = createReceiptPayment(receipt("250"));
    assert.throws(
      () => amendPostedReceipt(draft.id, receipt("200")),
      (e: unknown) => e instanceof ReceiptPaymentError && e.code === "not-posted",
    );
    const first = postReceiptPayment(createReceiptPayment(receipt("250")).id);
    const cash = listCashboxes()[0]!.balance;
    assert.throws(() => amendPostedReceipt(first.id, receipt("0")));
    assert.equal(getReceiptPaymentById(first.id)!.status, "posted");
    assert.equal(listCashboxes()[0]!.balance, cash);
    assert.equal(getCustomerById(customer.id)?.totalReceipts, 250);
  });
});

describe("financial dialogs — edit rules", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetCustomersStoreForTests([customer]);
    __resetReceiptsPaymentsStoreForTests();
  });

  const draftValues = {
    type: "receipt" as const,
    partyType: "customer" as const,
    partyId: customer.id,
    funding: "cashbox" as const,
    cashboxId: "cb-main",
    bankAccountId: "",
    amount: "100",
    currency: "USD" as const,
    documentDate: "2026-05-01",
    notes: "",
  };

  it("edits a draft voucher without touching treasury balances", () => {
    const cashBefore = getCashboxById("cb-main")!.balance;
    const draft = createReceiptPayment(draftValues);
    const updated = updateReceiptPaymentDraft(draft.id, { ...draftValues, amount: "175", notes: "fixed" });
    assert.equal(updated.number, draft.number);
    assert.equal(updated.amount, 175);
    assert.equal(updated.notes, "fixed");
    assert.equal(updated.status, "draft");
    assert.equal(getCashboxById("cb-main")!.balance, cashBefore);
  });

  it("refuses to edit posted vouchers or change the voucher type", () => {
    const draft = createReceiptPayment(draftValues);
    assert.throws(
      () => updateReceiptPaymentDraft(draft.id, { ...draftValues, type: "payment" }),
      (e: unknown) => e instanceof ReceiptPaymentError && e.code === "type-locked",
    );
    postReceiptPayment(draft.id);
    assert.throws(
      () => updateReceiptPaymentDraft(draft.id, { ...draftValues, amount: "1" }),
      (e: unknown) => e instanceof ReceiptPaymentError && e.code === "not-draft",
    );
  });

  it("edits cash box / bank profiles but keeps code, currency and balance", () => {
    const box = createCashbox({ code: "CB-EDIT", nameEn: "Box", nameAr: "صندوق", currency: "EGP", status: "active", openingBalance: "50" });
    // A funded box cannot be deactivated (NEW-BLB-02) — its 50 would vanish from liquidity.
    assert.throws(
      () => updateCashbox(box.id, { nameEn: "Front desk", nameAr: "الاستقبال", status: "inactive" }),
      (e: unknown) => (e as { code?: string }).code === "has-balance",
    );
    const b2 = updateCashbox(box.id, { nameEn: "Front desk", nameAr: "الاستقبال", status: "active" });
    assert.equal(b2.code, "CB-EDIT");
    assert.equal(b2.currency, "EGP");
    assert.equal(b2.balance, 50);
    assert.equal(b2.nameEn, "Front desk");
    assert.equal(b2.status, "active");
    const empty = createCashbox({ code: "CB-EMPTY", nameEn: "Empty", nameAr: "فارغ", currency: "EGP", status: "active", openingBalance: "0" });
    const off = updateCashbox(empty.id, { nameEn: "Empty", nameAr: "فارغ", status: "inactive" });
    assert.equal(off.status, "inactive");
    assert.equal(off.code, "CB-EMPTY");
    assert.equal(off.currency, "EGP");
    assert.throws(() => updateCashbox(box.id, { nameEn: "x", nameAr: "", status: "active" }));
    const arOnly = createCashbox({ code: "CB-AR", nameEn: "", nameAr: "خزينة", currency: "EGP", status: "active", openingBalance: "0" });
    assert.equal(arOnly.nameEn, "خزينة"); // blank English falls back to the Arabic name

    const bank = createBankAccount({
      code: "BNK-EDIT", nameEn: "Ops", nameAr: "تشغيل", bankName: "A", accountNumber: "1",
      currency: "USD", status: "active", openingBalance: "10",
    });
    updateBankAccount(bank.id, { nameEn: "Ops 2", nameAr: "تشغيل 2", bankName: "B", accountNumber: "2", status: "active" });
    const after = getBankAccountById(bank.id)!;
    assert.equal(after.bankName, "B");
    assert.equal(after.accountNumber, "2");
    assert.equal(after.code, "BNK-EDIT");
    assert.equal(after.balance, 10);
  });
});
