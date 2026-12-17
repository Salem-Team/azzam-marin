import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { listApAgingRows } from "@/lib/accounts-payable";
import {
  getCashboxById,
  listCashboxes,
  __resetCashboxesStoreForTests,
} from "@/lib/cashboxes-store";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import {
  createGoodsReceipt,
  __resetGoodsReceiptsStoreForTests,
} from "@/lib/goods-receipts-store";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  canConvertPurchaseOrderToInvoice,
  convertPurchaseOrderToInvoice,
  createPurchaseInvoice,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  PurchaseInvoiceError,
  remainingOrderedInvoiceableQty,
  voidPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import {
  createPurchaseOrder,
  setPurchaseOrderStatus,
  __resetPurchaseOrdersStoreForTests,
} from "@/lib/purchase-orders-store";
import {
  createReceiptPayment,
  postReceiptPayment,
  ReceiptPaymentError,
  __resetReceiptsPaymentsStoreForTests,
} from "@/lib/receipts-payments-store";
import {
  createCustomer,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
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
  id: "sup-ap",
  code: "SUP-AP",
  origin: "user",
  nameEn: "AP Supplier",
  nameAr: "مورد ذمم",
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

describe("purchase invoices + AP", () => {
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

  it("PO and GR alone do not create payables; posted invoice + payment do", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-AP",
      nameEn: "AP item",
      nameAr: "صنف",
      status: "active",
      costUsd: "10",
    });
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-03-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "20" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");

    const balancesAfterPo = buildSupplierBalanceRows().find(
      (r) => r.supplierId === supplier.id,
    )!;
    assert.equal(balancesAfterPo.outstandingUsd, 0);
    assert.ok(balancesAfterPo.poApprovedTotal > 0);

    const whId = INITIAL_WAREHOUSES[0]!.id;
    const gr = createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: whId,
      receiptDate: "2026-03-05",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10" }],
    });

    assert.throws(
      () =>
        createPurchaseInvoice({
          supplierId: "missing",
          purchaseOrderId: po.id,
          goodsReceiptIds: [gr.id],
          supplierInvoiceNumber: "S-1",
          invoiceDate: "2026-03-06",
          dueDate: "2026-04-06",
          currency: "USD",
          notes: "",
          lines: [{ itemId: item.id, quantity: "10", unitPrice: "20" }],
        }),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "unknown-supplier",
    );

    const draft = createPurchaseInvoice({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: [gr.id],
      supplierInvoiceNumber: "S-1",
      invoiceDate: "2026-03-06",
      dueDate: "2026-04-06",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "10", unitPrice: "20" }],
    });
    assert.equal(draft.status, "draft");
    assert.equal(
      buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!
        .outstandingUsd,
      0,
    );

    const posted = postPurchaseInvoice(draft.id);
    assert.equal(posted.status, "posted");
    assert.equal(posted.outstandingAmount, 200);
    assert.equal(getSupplierById(supplier.id)!.totalPurchases, 200);

    const ap = buildSupplierBalanceRows().find(
      (r) => r.supplierId === supplier.id,
    )!;
    assert.equal(ap.postedInvoicesUsd, 200);
    assert.equal(ap.outstandingUsd, 200);

    assert.throws(
      () =>
        createPurchaseInvoice({
          supplierId: supplier.id,
          purchaseOrderId: po.id,
          goodsReceiptIds: [gr.id],
          supplierInvoiceNumber: "S-2",
          invoiceDate: "2026-03-07",
          dueDate: "2026-04-07",
          currency: "USD",
          notes: "",
          lines: [{ itemId: item.id, quantity: "1", unitPrice: "20" }],
        }),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "qty-exceeds-received",
    );

    const cashId = listCashboxes()[0]!.id;
    const fundCustomer = createCustomer({
      code: "CUS-AP-FUND",
      nameEn: "Fund",
      nameAr: "تمويل",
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
    const fund = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: fundCustomer.id,
      funding: "cashbox",
      cashboxId: cashId,
      bankAccountId: "",
      amount: "50",
      currency: "USD",
      documentDate: "2026-03-07",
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
      amount: "50",
      currency: "USD",
      documentDate: "2026-03-08",
      notes: "",
      purchaseInvoiceId: posted.id,
    });
    postReceiptPayment(pay.id);
    assert.equal(getPurchaseInvoiceById(posted.id)!.outstandingAmount, 150);
    assert.equal(
      buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!
        .outstandingUsd,
      150,
    );

    assert.throws(
      () =>
        createReceiptPayment({
          type: "payment",
          partyType: "supplier",
          partyId: supplier.id,
          funding: "cashbox",
          cashboxId: cashId,
          bankAccountId: "",
          amount: "999",
          currency: "USD",
          documentDate: "2026-03-09",
          notes: "",
          purchaseInvoiceId: posted.id,
        }),
      (e: unknown) =>
        e instanceof ReceiptPaymentError && e.code === "overpayment",
    );

    const aging = listApAgingRows("2026-05-01");
    assert.ok(aging.some((r) => r.invoiceId === posted.id));
  });

  it("binds a cashbox and settles it into supplier AP on cash post", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-TR",
      nameEn: "Treasury item",
      nameAr: "صنف خزينة",
      status: "active",
      costUsd: "10",
    });
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-03-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "1", unitPrice: "40" }],
    });
    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    const whId = INITIAL_WAREHOUSES[0]!.id;
    const gr = createGoodsReceipt({
      purchaseOrderId: po.id,
      warehouseId: whId,
      receiptDate: "2026-03-05",
      notes: "",
      lines: [{ itemId: item.id, quantity: "1" }],
    });
    const cashId = listCashboxes()[0]!.id;
    const fundCustomer = createCustomer({
      code: "CUS-TR",
      nameEn: "Fund",
      nameAr: "تمويل",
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
    postReceiptPayment(
      createReceiptPayment({
        type: "receipt",
        partyType: "customer",
        partyId: fundCustomer.id,
        funding: "cashbox",
        cashboxId: cashId,
        bankAccountId: "",
        amount: "10",
        currency: "USD",
        documentDate: "2026-03-02",
        notes: "",
      }).id,
    );

    const draft = createPurchaseInvoice({
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: [gr.id],
      supplierInvoiceNumber: "S-TR",
      invoiceDate: "2026-03-06",
      dueDate: "2026-04-06",
      currency: "USD",
      notes: "",
      paymentMethod: "cash",
      cashboxId: cashId,
      lines: [{ itemId: item.id, quantity: "1", unitPrice: "40" }],
    });
    assert.equal(draft.cashboxId, cashId);
    assert.throws(
      () => postPurchaseInvoice(draft.id),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "insufficient-funds",
    );
    assert.equal(getCashboxById(cashId)!.balance, 10);
    assert.equal(getPurchaseInvoiceById(draft.id)!.status, "draft");
    assert.equal(getSupplierById(supplier.id)!.balance, 0);

    postReceiptPayment(
      createReceiptPayment({
        type: "receipt",
        partyType: "customer",
        partyId: fundCustomer.id,
        funding: "cashbox",
        cashboxId: cashId,
        bankAccountId: "",
        amount: "50",
        currency: "USD",
        documentDate: "2026-03-03",
        notes: "",
      }).id,
    );
    const posted = postPurchaseInvoice(draft.id);
    assert.equal(posted.paymentMethod, "cash");
    assert.ok(posted.settlementPaymentId);
    assert.equal(posted.outstandingAmount, 0);
    assert.equal(getCashboxById(cashId)!.balance, 20);
    assert.equal(getSupplierById(supplier.id)!.balance, 0);

    voidPurchaseInvoice(posted.id);
    assert.equal(getCashboxById(cashId)!.balance, 60);
    assert.equal(getPurchaseInvoiceById(posted.id)!.status, "void");
    assert.equal(getSupplierById(supplier.id)!.balance, 0);

    const partialValues = {
      supplierId: supplier.id,
      purchaseOrderId: po.id,
      goodsReceiptIds: [gr.id],
      supplierInvoiceNumber: "S-TR-P",
      invoiceDate: "2026-03-07",
      dueDate: "2026-04-07",
      currency: "USD" as const,
      notes: "",
      paymentMethod: "cash" as const,
      cashboxId: cashId,
      lines: [{ itemId: item.id, quantity: "1", unitPrice: "40" }],
    };
    assert.throws(
      () => createPurchaseInvoice({ ...partialValues, settlementAmount: "41" }),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError &&
        e.code === "settlement-exceeds-total",
    );
    const partialDraft = createPurchaseInvoice({
      ...partialValues,
      settlementAmount: "15",
    });
    assert.equal(partialDraft.settlementAmount, 15);
    const partial = postPurchaseInvoice(partialDraft.id);
    assert.ok(partial.settlementPaymentId);
    assert.equal(partial.outstandingAmount, 25);
    assert.equal(getCashboxById(cashId)!.balance, 45);
    assert.equal(getSupplierById(supplier.id)!.balance, 25);
  });

  it("converts approved PO to draft invoice before goods receipt", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-CONV",
      nameEn: "Convert item",
      nameAr: "صنف تحويل",
      status: "active",
      costUsd: "12",
    });
    const po = createPurchaseOrder({
      supplierId: supplier.id,
      orderDate: "2026-04-01",
      expectedDeliveryDate: "",
      currency: "USD",
      notes: "convert me",
      lines: [{ itemId: item.id, quantity: "4", unitPrice: "25" }],
    });
    assert.equal(canConvertPurchaseOrderToInvoice(po.id), false);
    assert.throws(
      () => convertPurchaseOrderToInvoice(po.id),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "po-not-convertible",
    );

    setPurchaseOrderStatus(po.id, "submitted");
    setPurchaseOrderStatus(po.id, "approved");
    assert.equal(canConvertPurchaseOrderToInvoice(po.id), true);
    assert.equal(remainingOrderedInvoiceableQty(po.id), 4);

    const draft = convertPurchaseOrderToInvoice(po.id);
    assert.equal(draft.status, "draft");
    assert.equal(draft.origin, "matched");
    assert.equal(draft.purchaseOrderId, po.id);
    assert.equal(draft.lines.length, 1);
    assert.equal(draft.lines[0]!.quantity, 4);
    assert.equal(draft.lines[0]!.unitPrice, 25);
    assert.equal(remainingOrderedInvoiceableQty(po.id), 0);
    assert.equal(canConvertPurchaseOrderToInvoice(po.id), false);

    assert.throws(
      () => convertPurchaseOrderToInvoice(po.id),
      (e: unknown) =>
        e instanceof PurchaseInvoiceError && e.code === "nothing-to-invoice",
    );

    const posted = postPurchaseInvoice(draft.id);
    assert.equal(posted.outstandingAmount, 100);
    assert.equal(getSupplierById(supplier.id)!.totalPurchases, 100);
  });
});
