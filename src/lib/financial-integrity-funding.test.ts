/**
 * Financial integrity — supplier payment funding must not invent customer collections.
 * Approved FE test funding: cashbox opening balance (adjustment movement).
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  createCashbox,
  getCashboxById,
  __resetCashboxesStoreForTests,
} from "@/lib/cashboxes-store";
import {
  createCustomer,
  EMPTY_CUSTOMER_FORM,
  getCustomerById,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import { buildCustomerBalanceRows, buildSupplierBalanceRows } from "@/lib/finance-balances";
import { __resetDocumentNumberingForTests } from "@/lib/settings/document-numbering-store";
import {
  createGoodsReceipt,
  listGoodsReceipts,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createPurchaseInvoice,
  postPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  createReceiptPayment,
  listReceiptsPayments,
  postReceiptPayment,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import { EMPTY_SUPPLIER_FORM } from "@/lib/suppliers/supplier-validation";
import {
  createSupplier,
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
import {
  createWarehouse,
  EMPTY_WAREHOUSE_FORM,
  __resetWarehousesStoreForTests,
} from "@/lib/warehouses-store";

function ensureLocalStorage() {
  if (typeof globalThis.localStorage !== "undefined") return;
  const map = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
}

describe("financial integrity — supplier payment funding", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetDocumentNumberingForTests();
    __resetSuppliersStoreForTests([]);
    __resetCustomersStoreForTests([]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetCashboxesStoreForTests();
  });

  it("funds PI payment via opening cashbox without touching customer AR", () => {
    const supplier = createSupplier({
      ...EMPTY_SUPPLIER_FORM,
      code: "SUP-FI",
      nameEn: "Integrity Supplier",
      nameAr: "مورد سلامة",
      status: "active",
    });
    const bystander = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-FI",
      nameEn: "Bystander",
      nameAr: "عميل",
      countryCode: "EG",
      status: "active",
    });
    const wh = createWarehouse({
      ...EMPTY_WAREHOUSE_FORM,
      code: "WH-FI",
      nameEn: "FI WH",
      nameAr: "مخزن",
      kind: "main",
      status: "active",
    });
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-FI",
      nameEn: "Integrity part",
      nameAr: "قطعة",
      status: "active",
      sellUsd: "50",
      costUsd: "20",
    });
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      warehouseId: wh.id,
      orderDate: "2026-12-07",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      referenceNumber: "FI-PO",
      lines: [{ itemId: item.id, quantity: "5", unitPrice: "20" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: wh.id,
      receiptDate: "2026-12-07",
      notes: "",
      lines: [{ itemId: item.id, quantity: "5" }],
    });
    const grIds = listGoodsReceipts()
      .filter((g) => g.purchaseOrderId === po.id)
      .map((g) => g.id);
    const pi = postPurchaseInvoice(
      createPurchaseInvoice({
        supplierId: supplier.id,
        purchaseOrderId: po.id,
        goodsReceiptIds: grIds,
        supplierInvoiceNumber: "FI-INV",
        invoiceDate: "2026-12-07",
        dueDate: "2026-12-31",
        currency: "USD",
        notes: "",
        lines: [{ itemId: item.id, quantity: "5", unitPrice: "20" }],
      }).id,
    );
    assert.equal(pi.outstandingAmount, 100);

    const arBefore = buildCustomerBalanceRows().find(
      (r) => r.customerId === bystander.id,
    )!;
    const receiptsBefore = bystander.totalReceipts;
    const voucherCountBefore = listReceiptsPayments().length;

    const fund = createCashbox({
      code: "CB-FI-OPEN",
      nameEn: "Opening fund",
      nameAr: "افتتاحي",
      currency: "USD",
      status: "active",
      openingBalance: "100",
    });
    assert.equal(fund.balance, 100);
    assert.ok(
      fund.movements.some(
        (m) => m.referenceType === "adjustment" && m.amount === 100,
      ),
      "opening movement required",
    );
    assert.equal(listReceiptsPayments().length, voucherCountBefore);
    assert.equal(getCustomerById(bystander.id)?.totalReceipts, receiptsBefore);
    assert.equal(
      buildCustomerBalanceRows().find((r) => r.customerId === bystander.id)!
        .receiptsFromVouchers,
      arBefore.receiptsFromVouchers,
    );
    assert.equal(
      buildCustomerBalanceRows().find((r) => r.customerId === bystander.id)!
        .creditSurplusUsd,
      arBefore.creditSurplusUsd,
    );

    const payDraft = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: fund.id,
      bankAccountId: "",
      amount: "100",
      currency: "USD",
      documentDate: "2026-12-07",
      notes: "pay PI from opening",
      purchaseInvoiceId: pi.id,
    });
    assert.equal(payDraft.purchaseInvoiceId, pi.id);
    assert.equal(payDraft.currency, "USD");
    const pay = postReceiptPayment(payDraft.id);
    assert.equal(pay.status, "posted");
    assert.equal(pay.purchaseInvoiceId, pi.id);
    assert.equal(pay.cashboxId, fund.id);
    assert.equal(getCashboxById(fund.id)?.balance, 0);
    assert.equal(
      buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!
        .outstandingUsd,
      0,
    );
    assert.equal(getCustomerById(bystander.id)?.totalReceipts, receiptsBefore);
    assert.equal(
      listReceiptsPayments().filter(
        (v) =>
          v.type === "receipt" &&
          v.partyType === "customer" &&
          v.partyId === bystander.id,
      ).length,
      0,
    );
  });
});
