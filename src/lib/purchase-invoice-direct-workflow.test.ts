import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import {
  createGoodsReceipt,
  listGoodsReceipts,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  getStockQty,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  createDirectPurchaseInvoice,
  createPurchaseInvoice,
  listPurchaseInvoices,
  postPurchaseInvoice,
  purchaseInvoiceCanReceiveGoods,
  purchaseInvoiceOutstandingReceiveQty,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  getPurchaseOrderById,
  listPurchaseOrders,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  createReceiptPayment,
  postReceiptPayment,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import {
  createCashbox,
  getCashboxById,
  __resetCashboxesStoreForTests,
} from "@/lib/cashboxes-store";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import {
  getSupplierById,
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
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

const supplier: SupplierRecord = {
  id: "sup-direct-pi",
  code: "SUP-DPI",
  origin: "user",
  nameEn: "Direct PI Supplier",
  nameAr: "مورد فاتورة مباشرة",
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

describe("direct purchase invoice workflow", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
    __resetCashboxesStoreForTests();
    __resetCustomersStoreForTests([]);
  });

  it("creates direct PI with linked commitment PO without increasing stock", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-DPI-1",
      nameEn: "Direct item",
      nameAr: "صنف",
      status: "active",
      costUsd: "45",
    });
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const before = getStockQty(whId, item.id);

    const draft = createDirectPurchaseInvoice({
      supplierId: supplier.id,
      warehouseId: whId,
      supplierInvoiceNumber: "SUP-INV-100",
      invoiceDate: "2026-12-08",
      dueDate: "2027-01-08",
      currency: "USD",
      notes: "direct path",
      lines: [
        { itemId: item.id, quantity: "10", unitPrice: "45" },
      ],
    });

    assert.equal(draft.origin, "direct");
    assert.equal(draft.status, "draft");
    assert.equal(draft.supplierId, supplier.id);
    assert.equal(purchaseInvoiceTotal(draft), 450);
    assert.equal(getStockQty(whId, item.id), before);

    const po = getPurchaseOrderById(draft.purchaseOrderId);
    assert.ok(po);
    assert.equal(po!.origin, "direct_invoice");
    assert.equal(po!.status, "approved");
    assert.equal(po!.linkedPurchaseInvoiceId, draft.id);
    assert.equal(po!.lines[0]!.quantity, 10);
    assert.ok(purchaseInvoiceCanReceiveGoods(draft));
    assert.equal(purchaseInvoiceOutstandingReceiveQty(draft), 10);
  });

  it("rejects duplicate item lines and missing warehouse on direct PI", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-DPI-2",
      nameEn: "Dup",
      nameAr: "مكرر",
      status: "active",
      costUsd: "10",
    });
    const whId = INITIAL_WAREHOUSES[0]!.id;

    assert.throws(
      () =>
        createDirectPurchaseInvoice({
          supplierId: supplier.id,
          warehouseId: "",
          supplierInvoiceNumber: "",
          invoiceDate: "2026-12-08",
          dueDate: "2026-12-08",
          currency: "USD",
          notes: "",
          lines: [{ itemId: item.id, quantity: "1", unitPrice: "10" }],
        }),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "warehouse-required",
    );

    assert.throws(
      () =>
        createDirectPurchaseInvoice({
          supplierId: supplier.id,
          warehouseId: whId,
          supplierInvoiceNumber: "",
          invoiceDate: "2026-12-08",
          dueDate: "2026-12-08",
          currency: "USD",
          notes: "",
          lines: [
            { itemId: item.id, quantity: "1", unitPrice: "10" },
            { itemId: item.id, quantity: "2", unitPrice: "10" },
          ],
        }),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "duplicate-line-item",
    );
  });

  it("partial then full receive posts stock exactly once per qty; PI post does not duplicate stock", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-DPI-3",
      nameEn: "Recv",
      nameAr: "استلام",
      status: "active",
      costUsd: "12",
    });
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const before = getStockQty(whId, item.id);

    const draft = createDirectPurchaseInvoice({
      supplierId: supplier.id,
      warehouseId: whId,
      supplierInvoiceNumber: "R-1",
      invoiceDate: "2026-12-08",
      dueDate: "2026-12-20",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "12" }],
    });

    const posted = postPurchaseInvoice(draft.id);
    assert.equal(posted.status, "posted");
    assert.equal(posted.outstandingAmount, 120);
    assert.equal(getStockQty(whId, item.id), before);
    assert.equal(getSupplierById(supplier.id)!.totalPurchases, 120);

    createGoodsReceipt({
      purchaseOrderId: posted.purchaseOrderId,
      warehouseId: whId,
      receiptDate: "2026-12-09",
      notes: "partial",
      lines: [{ itemId: item.id, quantity: "4" }],
      clientRequestId: "dpi-gr-partial-1",
    });
    assert.equal(getStockQty(whId, item.id), before + 4);
    assert.equal(purchaseInvoiceOutstandingReceiveQty(posted), 6);

    createGoodsReceipt({
      purchaseOrderId: posted.purchaseOrderId,
      warehouseId: whId,
      receiptDate: "2026-12-10",
      notes: "remainder",
      lines: [{ itemId: item.id, quantity: "6" }],
      clientRequestId: "dpi-gr-full-2",
    });
    assert.equal(getStockQty(whId, item.id), before + 10);
    assert.equal(purchaseInvoiceOutstandingReceiveQty(posted), 0);
    assert.equal(purchaseInvoiceCanReceiveGoods(posted), false);

    // Duplicate client request returns same receipt — no extra stock
    createGoodsReceipt({
      purchaseOrderId: posted.purchaseOrderId,
      warehouseId: whId,
      receiptDate: "2026-12-10",
      notes: "remainder",
      lines: [{ itemId: item.id, quantity: "6" }],
      clientRequestId: "dpi-gr-full-2",
    });
    assert.equal(getStockQty(whId, item.id), before + 10);
    assert.equal(listGoodsReceipts().length, 2);

    // Re-post invoice is idempotent and does not touch stock
    postPurchaseInvoice(posted.id);
    assert.equal(getStockQty(whId, item.id), before + 10);
  });

  it("payment links to posted direct PI and clears AP via opening-funded cashbox", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-DPI-4",
      nameEn: "Pay",
      nameAr: "سداد",
      status: "active",
      costUsd: "50",
    });
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const draft = createDirectPurchaseInvoice({
      supplierId: supplier.id,
      warehouseId: whId,
      supplierInvoiceNumber: "PAY-1",
      invoiceDate: "2026-12-08",
      dueDate: "2026-12-15",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "2", unitPrice: "50" }],
    });
    const posted = postPurchaseInvoice(draft.id);

    const fund = createCashbox({
      code: "CB-DPI-PAY",
      nameEn: "DPI opening fund",
      nameAr: "افتتاحي",
      currency: "USD",
      status: "active",
      openingBalance: "100",
    });
    assert.equal(fund.balance, 100);

    const voucher = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: fund.id,
      bankAccountId: "",
      amount: "100",
      currency: "USD",
      documentDate: "2026-12-08",
      notes: "pay direct PI",
      purchaseInvoiceId: posted.id,
    });
    postReceiptPayment(voucher.id);

    assert.equal(getCashboxById(fund.id)?.balance, 0);
    const ap = buildSupplierBalanceRows().find(
      (r) => r.supplierId === supplier.id,
    )!;
    assert.ok(ap.outstandingUsd < 0.01);
  });

  it("preserves historical manual POs and does not auto-convert them", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-DPI-5",
      nameEn: "Hist",
      nameAr: "تاريخي",
      status: "active",
      costUsd: "8",
    });

    const historical = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-01-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "legacy",
      lines: [{ itemId: item.id, quantity: "3", unitPrice: "8" }],
    });
    setPurchaseOrderStatus(historical.id, "submitted");
    setPurchaseOrderStatus(historical.id, "approved");

    const beforeCount = listPurchaseOrders().length;
    const beforeInvoices = listPurchaseInvoices().length;

    const whId = INITIAL_WAREHOUSES[0]!.id;
    createDirectPurchaseInvoice({
      supplierId: supplier.id,
      warehouseId: whId,
      supplierInvoiceNumber: "NEW",
      invoiceDate: "2026-12-08",
      dueDate: "2026-12-08",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "1", unitPrice: "8" }],
    });

    const legacy = getPurchaseOrderById(historical.id);
    assert.ok(legacy);
    assert.equal(legacy!.origin, "manual");
    assert.equal(legacy!.status, "approved");
    assert.equal(legacy!.linkedPurchaseInvoiceId, null);
    assert.equal(listPurchaseOrders().length, beforeCount + 1);
    assert.equal(listPurchaseInvoices().length, beforeInvoices + 1);

    // Classic matched create still requires received qty
    assert.throws(
      () =>
        createPurchaseInvoice({
          supplierId: supplier.id,
          purchaseOrderId: historical.id,
          goodsReceiptIds: [],
          supplierInvoiceNumber: "X",
          invoiceDate: "2026-12-08",
          dueDate: "2026-12-08",
          currency: "USD",
          notes: "",
          lines: [{ itemId: item.id, quantity: "1", unitPrice: "8" }],
        }),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "qty-exceeds-received",
    );
  });
});
