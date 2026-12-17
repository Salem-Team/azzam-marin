import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_WAREHOUSES } from "@/config/mock-warehouses";
import { buildSupplierDerivedStatement, listApAgingRows } from "@/lib/accounts-payable";
import { __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { createGoodsReceipt, __resetGoodsReceiptsStoreForTests } from "@/lib/goods-receipts-store";
import { getStockQty, listStockMovements, __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  createPurchaseInvoice,
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  PurchaseInvoiceError,
  voidPurchaseInvoice,
  __resetPurchaseInvoicesStoreForTests,
} from "@/lib/purchase-invoices-store";
import { purchaseInvoicePaidAmount, purchaseInvoiceReturnCredit } from "@/lib/purchase-invoices-hub";
import { createPurchaseOrder, setPurchaseOrderStatus, __resetPurchaseOrdersStoreForTests } from "@/lib/purchase-orders-store";
import {
  createPurchaseReturn,
  deletePurchaseReturnDraft,
  postPurchaseReturn,
  PurchaseReturnError,
  returnableQty,
  updatePurchaseReturnDraft,
  voidPurchaseReturn,
  __resetPurchaseReturnsStoreForTests,
} from "@/lib/purchase-returns-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { getSupplierById, __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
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
  id: "sup-prt",
  code: "SUP-PRT",
  origin: "user",
  nameEn: "Return Supplier",
  nameAr: "مورد مرتجع",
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

const WH = INITIAL_WAREHOUSES[0]!.id;

/** PO → GR (10 in stock) → posted PI: 10 × 20 = 200 USD outstanding. */
function postedInvoice(): { invoice: PurchaseInvoiceRecord; itemId: string } {
  const item = createItem({ ...EMPTY_ITEM_FORM, itemCode: "IT-PRT", nameEn: "Return item", nameAr: "صنف", status: "active", costUsd: "10" });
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
  const gr = createGoodsReceipt({
    purchaseOrderId: po.id,
    warehouseId: WH,
    receiptDate: "2026-03-05",
    notes: "",
    lines: [{ itemId: item.id, quantity: "10" }],
  });
  const draft = createPurchaseInvoice({
    supplierId: supplier.id,
    purchaseOrderId: po.id,
    goodsReceiptIds: [gr.id],
    supplierInvoiceNumber: "S-1",
    invoiceDate: "2026-03-06",
    dueDate: "2026-04-06",
    currency: "USD",
    notes: "",
    lines: [{ itemId: item.id, quantity: "10", unitPrice: "20", goodsReceiptId: gr.id }],
  });
  return { invoice: postPurchaseInvoice(draft.id), itemId: item.id };
}

function form(invoice: PurchaseInvoiceRecord, qty: string) {
  return {
    invoiceId: invoice.id,
    warehouseId: WH,
    returnDate: "2026-03-10",
    reason: "Damaged on arrival",
    notes: "",
    lines: [{ invoiceLineId: invoice.lines[0]!.id, quantity: qty }],
  };
}

const supplierRow = () => buildSupplierBalanceRows().find((r) => r.supplierId === supplier.id)!;

describe("purchase returns (TA3-PRT)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetPurchaseOrdersStoreForTests([]);
    __resetGoodsReceiptsStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
    __resetPurchaseReturnsStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetWarehousesStoreForTests(INITIAL_WAREHOUSES);
    __resetInventoryStockStoreForTests();
    __resetCashboxesStoreForTests();
  });

  it("post issues stock, credits the invoice and supplier; void reverses once", () => {
    const { invoice, itemId } = postedInvoice();
    assert.equal(getStockQty(WH, itemId), 10);
    assert.equal(supplierRow().outstandingUsd, 200);

    const draft = createPurchaseReturn(form(invoice, "3"));
    assert.equal(draft.status, "draft");
    assert.match(draft.number, /^PRT-\d{4}-0001$/);
    assert.equal(draft.lines[0]!.unitCost, 20);
    assert.equal(getStockQty(WH, itemId), 10, "drafts do not move stock");

    const posted = postPurchaseReturn(draft.id);
    assert.equal(posted.status, "posted");
    assert.equal(posted.creditAmount, 60);
    assert.equal(posted.appliedToInvoice, 60);
    assert.equal(getStockQty(WH, itemId), 7);
    assert.equal(getPurchaseInvoiceById(invoice.id)!.outstandingAmount, 140);
    // Return credit is not a payment on the invoice's Paid figure.
    assert.equal(purchaseInvoiceReturnCredit(getPurchaseInvoiceById(invoice.id)!), 60);
    assert.equal(purchaseInvoicePaidAmount(getPurchaseInvoiceById(invoice.id)!), 0);
    assert.equal(supplierRow().outstandingUsd, 140);
    assert.equal(supplierRow().returnCreditsUsd, 60);
    assert.equal(getSupplierById(supplier.id)!.totalPurchases, 140);
    const mv = listStockMovements().filter((m) => m.referenceType === "purchase-return" && m.referenceId === posted.id);
    assert.equal(mv.length, 1);
    assert.equal(mv[0]!.direction, "out");
    const stmt = buildSupplierDerivedStatement(supplier.id).find((l) => l.id === posted.id);
    assert.equal(stmt?.kind, "credit");
    assert.equal(stmt?.credit, 60);

    // Idempotent post.
    assert.equal(postPurchaseReturn(draft.id).status, "posted");
    assert.equal(getStockQty(WH, itemId), 7);

    const voided = voidPurchaseReturn(draft.id);
    assert.equal(voided.status, "void");
    assert.equal(getStockQty(WH, itemId), 10);
    assert.equal(getPurchaseInvoiceById(invoice.id)!.outstandingAmount, 200);
    assert.equal(supplierRow().outstandingUsd, 200);
    assert.equal(getSupplierById(supplier.id)!.totalPurchases, 200);
    assert.equal(voidPurchaseReturn(draft.id).status, "void");
    assert.equal(getStockQty(WH, itemId), 10, "void is idempotent");
  });

  it("caps qty at invoiced − already returned (TA3-PRT-02)", () => {
    const { invoice } = postedInvoice();
    const lineId = invoice.lines[0]!.id;
    postPurchaseReturn(createPurchaseReturn(form(invoice, "4")).id);
    assert.equal(returnableQty(getPurchaseInvoiceById(invoice.id)!, lineId), 6);
    assert.throws(
      () => createPurchaseReturn(form(invoice, "7")),
      (e: unknown) => e instanceof PurchaseReturnError && e.code === "exceeds-returnable",
    );
    // Two drafts may each fit, but posting re-checks against posted returns.
    const a = createPurchaseReturn(form(invoice, "5"));
    const b = createPurchaseReturn(form(invoice, "5"));
    postPurchaseReturn(a.id);
    assert.throws(
      () => postPurchaseReturn(b.id),
      (e: unknown) => e instanceof PurchaseReturnError && e.code === "exceeds-returnable",
    );
  });

  it("refuses when on-hand stock is short and rolls back nothing", () => {
    const { invoice, itemId } = postedInvoice();
    const draft = createPurchaseReturn(form(invoice, "5"));
    // Another warehouse holds none of the goods.
    const other = INITIAL_WAREHOUSES.find((w) => w.id !== WH && w.status === "active")!;
    updatePurchaseReturnDraft(draft.id, { ...form(invoice, "5"), warehouseId: other.id });
    assert.throws(
      () => postPurchaseReturn(draft.id),
      (e: unknown) => e instanceof PurchaseReturnError && e.code === "insufficient-stock",
    );
    assert.equal(getStockQty(WH, itemId), 10);
    assert.equal(getPurchaseInvoiceById(invoice.id)!.outstandingAmount, 200);
  });

  it("credit beyond the invoice outstanding stays as supplier credit (DEC-TA3-PRT-AP)", () => {
    const { invoice } = postedInvoice();
    // Paid down to 50 outstanding by applying 150 directly on the record.
    __resetPurchaseInvoicesStoreForTests([{ ...getPurchaseInvoiceById(invoice.id)!, outstandingAmount: 50 }]);
    const posted = postPurchaseReturn(createPurchaseReturn(form(invoice, "5")).id);
    assert.equal(posted.creditAmount, 100);
    assert.equal(posted.appliedToInvoice, 50);
    assert.equal(getPurchaseInvoiceById(invoice.id)!.outstandingAmount, 0);
    // Aging works from documents: 200 − 100 return = 100 still open (no payment voucher exists).
    assert.equal(listApAgingRows().find((r) => r.invoiceId === invoice.id)?.outstandingAmount, 100);
  });

  it("only posted invoices; drafts only edit/delete; invoice void blocked by returns", () => {
    const { invoice } = postedInvoice();
    assert.throws(
      () => createPurchaseReturn({ ...form(invoice, "1"), invoiceId: "missing" }),
      (e: unknown) => e instanceof PurchaseReturnError && e.code === "invoice-not-found",
    );
    assert.throws(
      () => createPurchaseReturn(form(invoice, "0")),
      (e: unknown) => e instanceof PurchaseReturnError && e.code === "no-lines",
    );
    const draft = createPurchaseReturn(form(invoice, "1"));
    deletePurchaseReturnDraft(draft.id);
    const posted = postPurchaseReturn(createPurchaseReturn(form(invoice, "1")).id);
    assert.throws(
      () => deletePurchaseReturnDraft(posted.id),
      (e: unknown) => e instanceof PurchaseReturnError && e.code === "not-draft",
    );
    assert.throws(
      () => voidPurchaseInvoice(invoice.id),
      (e: unknown) => e instanceof PurchaseInvoiceError && e.code === "has-returns",
    );
  });
});
