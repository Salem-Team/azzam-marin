/** B1 / AM-42 — a PO with received goods or a live purchase invoice cannot be cancelled. */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { __resetItemsStoreForTests } from "@/lib/items-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import {
  applyReceiptToPurchaseOrder,
  createPurchaseOrder,
  getPurchaseOrderById,
  purchaseOrderCancelBlocker,
  reverseReceiptOnPurchaseOrder,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { PurchaseOrderFormValues } from "@/types/purchase-order";
import type { SupplierRecord } from "@/types/supplier";

const activeSupplier: SupplierRecord = {
  id: "sup-test",
  code: "SUP-TEST",
  origin: "seed",
  nameEn: "Test Supplier",
  nameAr: "مورد تجريبي",
  countryCode: "EG",
  category: "spareParts",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  bank: {
    bankName: "",
    accountName: "",
    iban: "",
    swift: "",
    currency: "USD",
  },
  status: "active",
  totalPurchases: 0,
  totalPayments: 0,
  balance: 0,
  lastTransactionDate: "2026-01-01",
  purchaseOrderIds: [],
  purchaseIds: [],
  paymentIds: [],
};

function poForm(
  overrides: Partial<PurchaseOrderFormValues> = {},
): PurchaseOrderFormValues {
  return {
    supplierId: "sup-test",
    orderDate: "2026-03-01",
    expectedDeliveryDate: "",
    currency: "USD",
    notes: "",
    lines: [
      { itemId: "item-001", quantity: "2", unitPrice: "100" },
      { itemId: "item-002", quantity: "1", unitPrice: "50" },
    ],
    ...overrides,
  };
}

function approved() {
  const o = createPurchaseOrder(poForm());
  setPurchaseOrderStatus(o.id, "submitted");
  setPurchaseOrderStatus(o.id, "approved");
  return o.id;
}

const failsWith = (fn: () => void, code: string) =>
  assert.throws(fn, (e: unknown) => e instanceof Error && e.message === code);

function invoiceFor(poId: string, status: PurchaseInvoiceRecord["status"]): PurchaseInvoiceRecord {
  return {
    id: `pi-${status}`,
    number: `PI-${status}`,
    supplierId: "sup-test",
    purchaseOrderId: poId,
    goodsReceiptIds: [],
    currency: "USD",
    status,
    lines: [],
  } as unknown as PurchaseInvoiceRecord;
}

describe("purchase order cancel guard", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    __resetSuppliersStoreForTests([activeSupplier]);
    __resetItemsStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
  });

  it("an approved PO with nothing against it can be cancelled", () => {
    const id = approved();
    assert.equal(purchaseOrderCancelBlocker(getPurchaseOrderById(id)!), null);
    assert.equal(setPurchaseOrderStatus(id, "cancelled").status, "cancelled");
  });

  it("refuses to cancel a partially received PO until its receipt is reversed", () => {
    const id = approved();
    applyReceiptToPurchaseOrder(id, [{ itemId: "item-001", qty: 1 }]);
    assert.equal(getPurchaseOrderById(id)!.status, "partially_received");
    failsWith(() => setPurchaseOrderStatus(id, "cancelled"), "has-receipts");
    assert.equal(getPurchaseOrderById(id)!.status, "partially_received");
    reverseReceiptOnPurchaseOrder(id, [{ itemId: "item-001", qty: 1 }]);
    assert.notEqual(setPurchaseOrderStatus(id, "cancelled").status, "partially_received");
  });

  it("refuses while a draft or posted invoice references the PO; a void one does not block", () => {
    const id = approved();
    __resetPurchaseInvoicesStoreForTests([invoiceFor(id, "posted")]);
    failsWith(() => setPurchaseOrderStatus(id, "cancelled"), "has-invoices");
    __resetPurchaseInvoicesStoreForTests([invoiceFor(id, "draft")]);
    failsWith(() => setPurchaseOrderStatus(id, "cancelled"), "has-invoices");
    __resetPurchaseInvoicesStoreForTests([invoiceFor(id, "void")]);
    assert.equal(setPurchaseOrderStatus(id, "cancelled").status, "cancelled");
  });
});
