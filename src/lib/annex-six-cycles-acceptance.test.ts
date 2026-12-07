/**
 * Annex-required six full business cycles — domain SoT acceptance.
 * Gap-closure evidence 2026-12-06. Does not claim WA/email/RBAC PASS.
 */

import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";

import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import { listCashboxes, __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import {
  createCustomer,
  EMPTY_CUSTOMER_FORM,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { __resetDocumentNumberingForTests } from "@/lib/settings/document-numbering-store";
import {
  createGoodsReceipt,
  listGoodsReceipts,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import {
  getStockQty,
  receiveStock,
  transferStock,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import {
  createPurchaseInvoice,
  postPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  getPurchaseOrderById,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  convertAcceptedQuotationToInvoice,
  createQuotation,
  markQuotationAccepted,
  markQuotationSent,
  quotationTotal,
  __resetQuotationsStoreForTests,
} from "@/lib/quotations-store";
import { downloadQuotationPdf } from "@/lib/quotation-pdf";
import {
  createReceiptPayment,
  postReceiptPayment,
  salesInvoiceReceiptOutstanding,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import {
  createSalesInvoice,
  getSalesInvoiceById,
  postSalesInvoice,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import {
  createSalesReturn,
  postSalesReturn,
  salesReturnFinancialCredit,
  __resetSalesReturnsStoreForTests,
} from "@/lib/sales-returns-store";
import {
  applyStocktakingSession,
  approveStocktakingSession,
  createStocktakingSession,
  getStocktakingSession,
  setStocktakingLineCount,
  submitStocktakingSession,
  __resetStocktakingStoreForTests,
} from "@/lib/stocktaking-store";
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
import type { CustomerFormValues } from "@/types/customer";
import type { SupplierFormValues } from "@/types/supplier";
import type { WarehouseFormValues } from "@/types/warehouse";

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

function ensurePdfDom() {
  if (typeof globalThis.Blob === "undefined") {
    (globalThis as { Blob: new (parts?: BlobPart[], opts?: BlobPropertyBag) => Blob }).Blob =
      class FakeBlob {
        constructor(
          public parts: BlobPart[] = [],
          public opts?: BlobPropertyBag,
        ) {}
      } as unknown as typeof Blob;
  }
  if (typeof globalThis.URL === "undefined") {
    (globalThis as unknown as {
      URL: {
        createObjectURL: (obj: Blob | MediaSource) => string;
        revokeObjectURL: (url: string) => void;
      };
    }).URL = {
      createObjectURL: () => "blob:test",
      revokeObjectURL: () => undefined,
    };
  } else {
    if (typeof globalThis.URL.createObjectURL !== "function") {
      globalThis.URL.createObjectURL = () => "blob:test";
    }
    if (typeof globalThis.URL.revokeObjectURL !== "function") {
      globalThis.URL.revokeObjectURL = () => undefined;
    }
  }
  if (!globalThis.document) {
    (globalThis as { document: Document }).document = {
      body: {
        appendChild() {
          return null;
        },
        removeChild() {
          return null;
        },
      },
      createElement(tag: string) {
        if (tag === "a") {
          return {
            href: "",
            download: "",
            click() {},
            style: {},
          };
        }
        return {};
      },
    } as unknown as Document;
  }
}

function supplierForm(
  overrides: Partial<SupplierFormValues> = {},
): SupplierFormValues {
  return {
    ...EMPTY_SUPPLIER_FORM,
    code: "SUP-6C",
    nameEn: "Six Cycle Supplier",
    nameAr: "مورد الدورات",
    countryCode: "JP",
    category: "other",
    status: "active",
    ...overrides,
  };
}

function customerForm(
  overrides: Partial<CustomerFormValues> = {},
): CustomerFormValues {
  return {
    ...EMPTY_CUSTOMER_FORM,
    code: "CUS-6C",
    nameEn: "Six Cycle Customer",
    nameAr: "عميل الدورات",
    countryCode: "EG",
    status: "active",
    ...overrides,
  };
}

function whForm(
  overrides: Partial<WarehouseFormValues> = {},
): WarehouseFormValues {
  return {
    ...EMPTY_WAREHOUSE_FORM,
    code: "WH-6A",
    nameEn: "Cycle WH A",
    nameAr: "مخزن الدورة أ",
    status: "active",
    ...overrides,
  };
}

function seed() {
  const supplier = createSupplier(supplierForm());
  const customer = createCustomer(customerForm());
  const whA = createWarehouse(whForm({ code: "WH-6A", nameEn: "Cycle WH A" }));
  const whB = createWarehouse(
    whForm({ code: "WH-6B", nameEn: "Cycle WH B", nameAr: "مخزن الدورة ب" }),
  );
  const item = createItem({
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-6C",
    nameEn: "Cycle Oil",
    nameAr: "زيت الدورة",
    status: "active",
    costUsd: "10",
    sellUsd: "25",
  });
  return { supplier, customer, whA, whB, item };
}

describe("annex six full cycles acceptance", () => {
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
    __resetQuotationsStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();
    __resetStocktakingStoreForTests();
  });

  it("A — PO → partial+full GR → PI → supplier payment", () => {
    const { supplier, whA, item } = seed();
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      warehouseId: whA.id,
      orderDate: "2026-12-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "12" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: whA.id,
      receiptDate: "2026-12-02",
      notes: "partial",
      lines: [{ itemId: item.id, quantity: "4" }],
    });
    assert.equal(getStockQty(whA.id, item.id), 4);
    assert.equal(getPurchaseOrderById(po.id)!.status, "partially_received");

    createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: whA.id,
      receiptDate: "2026-12-03",
      notes: "remainder",
      lines: [{ itemId: item.id, quantity: "6" }],
    });
    assert.equal(getStockQty(whA.id, item.id), 10);
    assert.equal(getPurchaseOrderById(po.id)!.status, "received");

    const grIds = listGoodsReceipts()
      .filter((g) => g.purchaseOrderId === po.id)
      .map((g) => g.id);
    const draft = createPurchaseInvoice({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: grIds,
      supplierInvoiceNumber: "SUP-INV-6C",
      invoiceDate: "2026-12-04",
      dueDate: "2026-12-31",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "12" }],
    });
    const pi = postPurchaseInvoice(draft.id);
    assert.equal(pi.status, "posted");
    assert.equal(pi.outstandingAmount, 120);

    const cashId = listCashboxes()[0]!.id;
    const fundCustomer = createCustomer(
      customerForm({ code: "CUS-6C-FUND", nameEn: "Fund", nameAr: "تمويل" }),
    );
    const fund = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: fundCustomer.id,
      funding: "cashbox",
      cashboxId: cashId,
      bankAccountId: "",
      amount: "120",
      currency: "USD",
      documentDate: "2026-12-05",
      notes: "",
    });
    postReceiptPayment(fund.id);

    const pay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: cashId,
      bankAccountId: "",
      amount: "120",
      currency: "USD",
      documentDate: "2026-12-05",
      notes: "",
      purchaseInvoiceId: pi.id,
    });
    postReceiptPayment(pay.id);
    assert.equal(
      buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!
        .outstandingUsd,
      0,
    );
  });

  it("B — SI → stock↓ → receipt → AR↓", () => {
    const { customer, whA, item } = seed();
    receiveStock({
      itemId: item.id,
      warehouseId: whA.id,
      qty: 5,
      reason: "seed-si",
    });
    const inv = createSalesInvoice({
      customerId: customer.id,
      warehouseId: whA.id,
      invoiceDate: "2026-12-06",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        { itemId: item.id, quantity: "2", unitPrice: "25", discount: "0" },
      ],
    });
    const posted = postSalesInvoice(inv.id);
    assert.equal(getStockQty(whA.id, item.id), 3);
    assert.equal(salesInvoiceReceiptOutstanding(posted.id), 50);
    assert.ok(buildCustomerHistorySummary(customer.id).outstanding >= 50);

    const cashId = listCashboxes()[0]!.id;
    const rct = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: cashId,
      bankAccountId: "",
      amount: "50",
      currency: "USD",
      documentDate: "2026-12-06",
      notes: "",
      salesInvoiceId: posted.id,
    });
    postReceiptPayment(rct.id);
    assert.equal(salesInvoiceReceiptOutstanding(posted.id), 0);
    assert.equal(buildCustomerHistorySummary(customer.id).outstanding, 0);
  });

  it("C — SR → restock → financial credit", () => {
    const { customer, whA, item } = seed();
    receiveStock({
      itemId: item.id,
      warehouseId: whA.id,
      qty: 5,
      reason: "seed-sr",
    });
    const inv = createSalesInvoice({
      customerId: customer.id,
      warehouseId: whA.id,
      invoiceDate: "2026-12-06",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        { itemId: item.id, quantity: "2", unitPrice: "25", discount: "0" },
      ],
    });
    const posted = postSalesInvoice(inv.id);
    const before = getStockQty(whA.id, item.id);
    const ret = createSalesReturn({
      invoiceId: posted.id,
      warehouseId: whA.id,
      returnDate: "2026-12-07",
      reason: "defect",
      notes: "",
      lines: [{ itemId: item.id, quantity: "1", condition: "sellable" }],
    });
    const credit = salesReturnFinancialCredit(ret);
    assert.ok(credit);
    assert.equal(credit!.amount, 25);
    postSalesReturn(ret.id);
    assert.equal(getStockQty(whA.id, item.id), before + 1);
    assert.equal(buildCustomerHistorySummary(customer.id).outstanding, 25);
  });

  it("D — Quotation → PDF download path → convert once", () => {
    const { customer, whA, item } = seed();
    receiveStock({
      itemId: item.id,
      warehouseId: whA.id,
      qty: 3,
      reason: "seed-qt",
    });
    const q = createQuotation({
      customerId: customer.id,
      quoteDate: "2026-12-01",
      validUntil: "2026-12-31",
      currency: "USD",
      notes: "six-cycle",
      lines: [
        { itemId: item.id, quantity: "1", unitPrice: "25", discount: "0" },
      ],
    });
    assert.ok(quotationTotal(q) > 0);

    ensurePdfDom();
    downloadQuotationPdf({
      number: q.number,
      customerName: "Six Cycle Customer",
      quoteDate: q.quoteDate,
      validUntil: q.validUntil,
      currency: q.currency,
      total: quotationTotal(q),
      notes: q.notes,
      lines: q.lines.map((l) => ({
        itemCode: item.itemCode,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        discount: l.discount,
      })),
    });

    markQuotationSent(q.id);
    markQuotationAccepted(q.id);
    const first = convertAcceptedQuotationToInvoice(q.id, {
      warehouseId: whA.id,
      paymentMethod: "credit",
    });
    assert.ok(first.quotation.convertToInvoiceId);
    const second = convertAcceptedQuotationToInvoice(q.id, {
      warehouseId: whA.id,
      paymentMethod: "credit",
    });
    assert.equal(second.invoice.id, first.invoice.id);
    assert.ok(getSalesInvoiceById(first.invoice.id));
    assert.equal(getStockQty(whA.id, item.id), 3);
    postSalesInvoice(first.invoice.id);
    assert.equal(getStockQty(whA.id, item.id), 2);
    postSalesInvoice(first.invoice.id);
    assert.equal(getStockQty(whA.id, item.id), 2);
  });

  it("E — warehouse transfer conserves stock", () => {
    const { whA, whB, item } = seed();
    receiveStock({
      itemId: item.id,
      warehouseId: whA.id,
      qty: 8,
      reason: "seed-xfer",
    });
    transferStock({
      itemId: item.id,
      fromWarehouseId: whA.id,
      toWarehouseId: whB.id,
      qty: 3,
      reason: "cycle-transfer",
    });
    assert.equal(getStockQty(whA.id, item.id), 5);
    assert.equal(getStockQty(whB.id, item.id), 3);
    assert.equal(
      getStockQty(whA.id, item.id) + getStockQty(whB.id, item.id),
      8,
    );
  });

  it("F — stocktaking count → approve → apply updates ledger", () => {
    const { whA, item } = seed();
    receiveStock({
      itemId: item.id,
      warehouseId: whA.id,
      qty: 4,
      reason: "seed-stk",
    });
    const session = createStocktakingSession({
      kind: "periodic",
      warehouseId: whA.id,
      scopeMode: "selected",
      itemIds: [item.id],
    });
    const live = getStocktakingSession(session.id)!;
    const line = live.lines.find((l) => l.itemId === item.id)!;
    setStocktakingLineCount(session.id, line.id, 6);
    submitStocktakingSession(session.id);
    approveStocktakingSession(session.id);
    applyStocktakingSession(session.id);
    assert.equal(getStockQty(whA.id, item.id), 6);
  });
});
