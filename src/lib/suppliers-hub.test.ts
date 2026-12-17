import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_SUPPLIERS } from "@/config/mock-suppliers";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetPurchaseOrdersStoreForTests } from "@/lib/purchase-orders-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import {
  buildSupplierProfile,
  buildSupplierStatement,
  buildSuppliersHub,
} from "@/lib/suppliers-hub";
import { __resetSuppliersStoreForTests, listSuppliers } from "@/lib/suppliers-store";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { PurchaseOrderRecord } from "@/types/purchase-order";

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

const SUPPLIER = INITIAL_SUPPLIERS[0]!;
const SID = SUPPLIER.id;
const AS_OF = "2026-06-30";

function invoice(overrides: Partial<PurchaseInvoiceRecord> = {}): PurchaseInvoiceRecord {
  return {
    id: "pi-1",
    number: "PI-1",
    supplierId: SID,
    purchaseOrderId: "",
    goodsReceiptIds: [],
    supplierInvoiceNumber: "SUP-INV-1",
    invoiceDate: "2026-03-01",
    dueDate: "2026-04-01",
    currency: "USD",
    status: "posted",
    warehouseId: "",
    origin: "direct",
    notes: "",
    lines: [
      {
        id: "l1",
        itemId: "itm-a",
        itemCode: "A-1",
        descriptionEn: "Filter",
        descriptionAr: "فلتر",
        quantity: 10,
        unitPrice: 100,
        goodsReceiptId: null,
      },
    ],
    outstandingAmount: 1000,
    postedAt: "2026-03-01T10:00:00.000Z",
    voidedAt: null,
    createdAt: "2026-03-01T10:00:00.000Z",
    updatedAt: "2026-03-01T10:00:00.000Z",
    ...overrides,
  };
}

function payment(overrides: Partial<ReceiptPaymentRecord> = {}): ReceiptPaymentRecord {
  return {
    id: "pay-1",
    number: "PV-1",
    type: "payment",
    partyType: "supplier",
    partyId: SID,
    cashboxId: "cb-1",
    bankAccountId: null,
    amount: 400,
    currency: "USD",
    status: "posted",
    documentDate: "2026-03-20",
    notes: "",
    purchaseInvoiceId: "pi-1",
    salesInvoiceId: null,
    postedAt: "2026-03-20T10:00:00.000Z",
    voidedAt: null,
    partyBalanceApplied: true,
    createdAt: "2026-03-20T10:00:00.000Z",
    updatedAt: "2026-03-20T10:00:00.000Z",
    ...overrides,
  };
}

function order(overrides: Partial<PurchaseOrderRecord> = {}): PurchaseOrderRecord {
  return {
    id: "po-1",
    number: "PO-1",
    supplierId: SID,
    orderDate: "2026-05-01",
    expectedDeliveryDate: "2026-07-01",
    currency: "USD",
    status: "partially_received",
    notes: "",
    warehouseId: "",
    cashboxId: "",
    brandIds: [],
    referenceNumber: "",
    origin: "manual",
    linkedPurchaseInvoiceId: null,
    exchangeRateEgpPerUsd: null,
    lines: [
      {
        id: "pol-1",
        itemId: "itm-a",
        itemCode: "A-1",
        descriptionEn: "Filter",
        descriptionAr: "فلتر",
        quantity: 10,
        unitPrice: 50,
        receivedQty: 4,
      },
    ],
    createdByUserId: "u",
    createdByNameEn: "U",
    createdByNameAr: "U",
    createdAt: "2026-05-01T10:00:00.000Z",
    updatedAt: "2026-05-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("suppliers hub (TA-07 / TA-10-04)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([SUPPLIER]);
    __resetPurchaseInvoicesStoreForTests([
      invoice({ outstandingAmount: 600 }),
      invoice({ id: "pi-draft", number: "PI-D", status: "draft", postedAt: null }),
    ]);
    __resetReceiptsPaymentsStoreForTests([payment()]);
    __resetPurchaseOrdersStoreForTests([order()]);
  });

  it("derives payables from posted invoices and payments only", () => {
    const hub = buildSuppliersHub({ from: "2026-01-01", to: AS_OF }, { suppliers: listSuppliers(), asOf: AS_OF });
    assert.equal(hub.periodPurchases, 1000);
    assert.equal(hub.periodInvoiceCount, 1);
    assert.equal(hub.periodPayments, 400);
    assert.equal(hub.paymentRatePct, 40);
    assert.equal(hub.outstanding.USD, 600);
    assert.equal(hub.draftInvoices, 1);
    // Due 2026-04-01, as of 2026-06-30 → 90 days past due.
    assert.equal(hub.overdue.USD, 600);
    assert.equal(hub.overdueSupplierCount, 1);
    assert.equal(hub.rows[0]!.worstBucket, "d61_90");
  });

  it("values open purchase orders at the quantity still to receive", () => {
    const hub = buildSuppliersHub({ from: "2026-01-01", to: AS_OF }, { suppliers: listSuppliers(), asOf: AS_OF });
    assert.equal(hub.openOrders.count, 1);
    assert.equal(hub.openOrders.USD, 300);
    assert.equal(hub.rows[0]!.openOrders, 1);
  });

  it("builds the supplier file with settlement, items and statement", () => {
    const profile = buildSupplierProfile(SID, { asOf: AS_OF });
    const posted = profile.invoices.find((i) => i.id === "pi-1")!;
    assert.equal(posted.paid, 400);
    assert.equal(posted.outstanding, 600);
    assert.equal(posted.settlement, "partial");
    assert.equal(posted.daysOverdue, 90);
    assert.equal(profile.invoices.find((i) => i.id === "pi-draft")!.settlement, null);
    assert.equal(profile.items[0]!.quantity, 10);
    assert.equal(profile.items[0]!.lastUnitPrice, 100);
    assert.equal(profile.orders[0]!.receivedPct, 40);

    const [usd] = buildSupplierStatement(SID, { from: "2026-03-10", to: AS_OF });
    assert.equal(usd!.opening, 1000);
    assert.equal(usd!.payments, 400);
    assert.equal(usd!.closing, 600);
    assert.equal(usd!.entries.length, 1);
  });

  it("reports payments beyond purchases as an advance, not a negative balance", () => {
    __resetReceiptsPaymentsStoreForTests([
      payment(),
      payment({ id: "pay-2", number: "PV-2", amount: 900, purchaseInvoiceId: null, documentDate: "2026-04-10" }),
    ]);
    const profile = buildSupplierProfile(SID, { asOf: AS_OF });
    assert.equal(profile.outstanding.USD, 0);
    assert.equal(profile.advance.USD, 300);
  });

  it("ignores payments linked to a voided invoice", () => {
    __resetPurchaseInvoicesStoreForTests([invoice({ status: "void", voidedAt: "2026-03-25T00:00:00.000Z" })]);
    const profile = buildSupplierProfile(SID, { asOf: AS_OF });
    assert.equal(profile.paid.USD, 0);
    assert.equal(profile.purchased.USD, 0);
  });
});
