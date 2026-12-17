import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { buildSupplierDerivedStatement, listApAgingRows } from "@/lib/accounts-payable";
import {
  buildCustomerDerivedStatement,
  buildCustomerHistorySummary,
  listArAgingRows,
} from "@/lib/customer-ar";
import { createCustomer, __resetCustomersStoreForTests } from "@/lib/customers-store";
import { buildCustomerBalanceRows, buildSupplierBalanceRows } from "@/lib/finance-balances";
import { netProfitStatus } from "@/lib/profit-reports-hub";
import {
  getPurchaseInvoiceById,
  PurchaseInvoiceError,
  voidPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import { __resetPurchaseReturnsStoreForTests } from "@/lib/purchase-returns-store";
import {
  purchaseInvoiceEffectiveOutstanding,
  salesInvoiceEffectiveOutstanding,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import { salesInvoiceFinancials } from "@/lib/sales-invoices-hub";
import { cancelSalesInvoice, SalesInvoiceError, __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import {
  createSettlementDiscount,
  deleteSettlementDiscountDraft,
  getSettlementDiscountById,
  postSettlementDiscount,
  settlementDiscountCap,
  SettlementDiscountError,
  updateSettlementDiscountDraft,
  voidSettlementDiscount,
  __resetSettlementDiscountsStoreForTests,
} from "@/lib/settlement-discounts-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { SalesInvoiceRecord } from "@/types/sales";
import type { SettlementDiscountFormValues } from "@/types/settlement-discount";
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

function form(p: Partial<SettlementDiscountFormValues> & Pick<SettlementDiscountFormValues, "kind" | "partyId">): SettlementDiscountFormValues {
  return { currency: "USD", documentDate: "2026-03-10", amount: "100", invoiceId: "", notes: "", ...p };
}

let customerId = "";

describe("settlement discounts (TA3-SDS)", () => {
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
    customerId = createCustomer({
      code: "CUS-SDS",
      nameEn: "Discount Customer",
      nameAr: "عميل خصم",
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
  });

  it("discount allowed on an invoice reduces AR everywhere without cash; void restores once", () => {
    __resetSalesInvoicesStoreForTests([salesInvoice(customerId)]);
    const d = createSettlementDiscount(form({ kind: "allowed", partyId: customerId, invoiceId: "si-1", amount: "100" }));
    assert.equal(d.status, "draft");
    assert.match(d.number, /^DSA-/);
    assert.equal(buildCustomerHistorySummary(customerId).outstandingUsd, 1000, "draft changes nothing");

    postSettlementDiscount(d.id);
    postSettlementDiscount(d.id); // idempotent
    assert.equal(buildCustomerHistorySummary(customerId).outstandingUsd, 900);
    assert.equal(buildCustomerHistorySummary(customerId).discountsUsd, 100);
    assert.equal(listArAgingRows("2026-12-31")[0]!.outstandingAmount, 900);
    assert.equal(salesInvoiceEffectiveOutstanding("si-1"), 900);
    assert.equal(salesInvoiceFinancials(salesInvoice(customerId)).outstanding, 900);
    assert.equal(salesInvoiceFinancials(salesInvoice(customerId)).settlementDiscount, 100);
    const row = buildCustomerBalanceRows().find((r) => r.customerId === customerId)!;
    assert.equal(row.outstandingUsd, 900);
    assert.equal(row.receiptsUsd, 0, "not a receipt");
    const stmt = buildCustomerDerivedStatement(customerId);
    assert.equal(stmt.find((l) => l.id === d.id)?.credit, 100);

    assert.throws(() => cancelSalesInvoice("si-1"), (e: unknown) => e instanceof SalesInvoiceError && e.code === "cancel-has-discounts");

    voidSettlementDiscount(d.id);
    voidSettlementDiscount(d.id); // idempotent
    assert.equal(buildCustomerHistorySummary(customerId).outstandingUsd, 1000);
    assert.equal(salesInvoiceEffectiveOutstanding("si-1"), 1000);
  });

  it("caps at what is owed and re-checks the cap when posting", () => {
    __resetSalesInvoicesStoreForTests([salesInvoice(customerId)]);
    assert.equal(settlementDiscountCap({ kind: "allowed", partyId: customerId, currency: "USD", invoiceId: "si-1" }), 1000);
    const a = createSettlementDiscount(form({ kind: "allowed", partyId: customerId, invoiceId: "si-1", amount: "700" }));
    const b = createSettlementDiscount(form({ kind: "allowed", partyId: customerId, invoiceId: "si-1", amount: "400" }));
    postSettlementDiscount(a.id);
    assert.throws(() => postSettlementDiscount(b.id), (e: unknown) => e instanceof SettlementDiscountError && e.code === "exceeds-outstanding");
    assert.equal(getSettlementDiscountById(b.id)!.status, "draft");
    assert.equal(buildCustomerHistorySummary(customerId).outstandingUsd, 300);
  });

  it("unlinked discount allowed applies FIFO to the oldest invoice and caps at the customer balance", () => {
    __resetSalesInvoicesStoreForTests([
      salesInvoice(customerId, { id: "si-1", number: "SI-1", invoiceDate: "2026-02-01" }),
      salesInvoice(customerId, { id: "si-2", number: "SI-2", invoiceDate: "2026-03-01" }),
    ]);
    assert.equal(settlementDiscountCap({ kind: "allowed", partyId: customerId, currency: "USD" }), 2000);
    const d = createSettlementDiscount(form({ kind: "allowed", partyId: customerId, amount: "1200" }));
    postSettlementDiscount(d.id);
    const aging = listArAgingRows("2026-12-31");
    assert.equal(aging.length, 1);
    assert.equal(aging[0]!.invoiceId, "si-2");
    assert.equal(aging[0]!.outstandingAmount, 800);
    assert.equal(salesInvoiceEffectiveOutstanding("si-1"), 0);
    assert.equal(salesInvoiceEffectiveOutstanding("si-2"), 800);
    const tooMuch = createSettlementDiscount(form({ kind: "allowed", partyId: customerId, amount: "900" }));
    assert.throws(() => postSettlementDiscount(tooMuch.id), (e: unknown) => e instanceof SettlementDiscountError && e.code === "exceeds-outstanding");
  });

  it("discount earned on a purchase invoice reduces AP and the invoice; void restores; blocks invoice void", () => {
    __resetPurchaseInvoicesStoreForTests([purchaseInvoice({ id: "pi-1", invoiceDate: "2026-03-01" })]);
    const d = createSettlementDiscount(form({ kind: "earned", partyId: supplier.id, invoiceId: "pi-1", amount: "50" }));
    assert.match(d.number, /^DSE-/);
    postSettlementDiscount(d.id);
    assert.equal(getPurchaseInvoiceById("pi-1")!.outstandingAmount, 450);
    assert.equal(getSettlementDiscountById(d.id)!.appliedToInvoice, 50);
    assert.equal(listApAgingRows("2026-12-31")[0]!.outstandingAmount, 450);
    assert.equal(purchaseInvoiceEffectiveOutstanding("pi-1"), 450);
    const row = buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!;
    assert.equal(row.outstandingUsd, 450);
    assert.equal(row.discountsEarnedUsd, 50);
    assert.equal(row.paymentsUsd, 0, "not a payment");
    assert.equal(buildSupplierDerivedStatement(supplier.id).find((l) => l.id === d.id)?.credit, 50);

    assert.throws(() => voidPurchaseInvoice("pi-1"), (e: unknown) => e instanceof PurchaseInvoiceError && e.code === "has-discounts");

    voidSettlementDiscount(d.id);
    assert.equal(getPurchaseInvoiceById("pi-1")!.outstandingAmount, 500);
    assert.equal(listApAgingRows("2026-12-31")[0]!.outstandingAmount, 500);
  });

  it("unlinked discount earned applies FIFO by due date", () => {
    __resetPurchaseInvoicesStoreForTests([
      purchaseInvoice({ id: "pi-1", invoiceDate: "2026-02-01", dueDate: "2026-02-15" }),
      purchaseInvoice({ id: "pi-2", invoiceDate: "2026-03-01", dueDate: "2026-03-15" }),
    ]);
    const d = createSettlementDiscount(form({ kind: "earned", partyId: supplier.id, amount: "600" }));
    postSettlementDiscount(d.id);
    const aging = listApAgingRows("2026-12-31");
    assert.deepEqual(aging.map((r) => [r.invoiceId, r.outstandingAmount]), [["pi-2", 400]]);
    assert.equal(purchaseInvoiceEffectiveOutstanding("pi-2"), 400);
    assert.equal(getPurchaseInvoiceById("pi-1")!.outstandingAmount, 500, "unlinked discount does not touch the stored invoice");
  });

  it("validates party, invoice and amount; drafts edit and delete only", () => {
    __resetSalesInvoicesStoreForTests([
      salesInvoice(customerId),
      salesInvoice(customerId, { id: "si-d", number: "SI-D", status: "draft" }),
      salesInvoice("someone-else", { id: "si-x", number: "SI-X" }),
    ]);
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return e instanceof SettlementDiscountError ? e.code : String(e);
      }
      return "no-error";
    };
    assert.equal(code(() => createSettlementDiscount(form({ kind: "allowed", partyId: "" }))), "party-required");
    assert.equal(code(() => createSettlementDiscount(form({ kind: "allowed", partyId: "nope" }))), "party-not-found");
    assert.equal(code(() => createSettlementDiscount(form({ kind: "earned", partyId: customerId }))), "party-not-found");
    assert.equal(code(() => createSettlementDiscount(form({ kind: "allowed", partyId: customerId, amount: "0" }))), "invalid-amount");
    assert.equal(code(() => createSettlementDiscount(form({ kind: "allowed", partyId: customerId, invoiceId: "si-d" }))), "invoice-not-posted");
    assert.equal(code(() => createSettlementDiscount(form({ kind: "allowed", partyId: customerId, invoiceId: "si-x" }))), "invoice-party-mismatch");

    const d = createSettlementDiscount(form({ kind: "allowed", partyId: customerId, invoiceId: "si-1", amount: "100" }));
    const edited = updateSettlementDiscountDraft(d.id, form({ kind: "earned", partyId: customerId, invoiceId: "si-1", amount: "150" }));
    assert.equal(edited.kind, "allowed", "kind cannot change on edit");
    assert.equal(edited.amount, 150);
    assert.equal(code(() => voidSettlementDiscount(d.id)), "not-posted");
    postSettlementDiscount(d.id);
    assert.equal(code(() => updateSettlementDiscountDraft(d.id, form({ kind: "allowed", partyId: customerId }))), "not-draft");
    assert.equal(code(() => deleteSettlementDiscountDraft(d.id)), "not-draft");
    const draft = createSettlementDiscount(form({ kind: "allowed", partyId: customerId, amount: "10" }));
    deleteSettlementDiscountDraft(draft.id);
    assert.equal(getSettlementDiscountById(draft.id), undefined);
  });

  it("net profit: allowed reduces, earned increases (DEC-TA3-SDS-PL)", () => {
    __resetSalesInvoicesStoreForTests([salesInvoice(customerId)]);
    __resetPurchaseInvoicesStoreForTests([purchaseInvoice({ id: "pi-1", invoiceDate: "2026-03-01" })]);
    postSettlementDiscount(createSettlementDiscount(form({ kind: "allowed", partyId: customerId, amount: "30" })).id);
    postSettlementDiscount(createSettlementDiscount(form({ kind: "earned", partyId: supplier.id, amount: "12" })).id);
    const net = netProfitStatus(
      { costIncomplete: false, grossProfit: 100 },
      { from: "2026-03-01", to: "2026-03-31", currency: "USD", scoped: false },
    );
    assert.equal(net.available, true);
    if (!net.available) return;
    assert.equal(net.discountsAllowed, 30);
    assert.equal(net.discountsEarned, 12);
    assert.equal(net.netProfit, 82);
    const outside = netProfitStatus(
      { costIncomplete: false, grossProfit: 100 },
      { from: "2026-04-01", to: "2026-04-30", currency: "USD", scoped: false },
    );
    assert.equal(outside.available && outside.netProfit, 100);
  });
});
