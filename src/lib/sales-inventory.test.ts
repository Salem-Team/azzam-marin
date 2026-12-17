import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { INITIAL_CUSTOMERS } from "@/config/mock-customers";
import { __resetClientActivityStoreForTests } from "@/lib/client-activity-store";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import {
  __resetInventoryStockStoreForTests,
  getStockQty,
  issueStock,
  listStockMovements,
  receiveStock,
} from "@/lib/inventory-stock-store";
import { buildBestSellingReport } from "@/lib/inventory-reports";
import { isSalesInventoryIntegrationAvailable } from "@/lib/inventory-sales-integration";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetItemsStoreForTests,
  createItem,
  listItems,
} from "@/lib/items-store";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  listReceiptsPayments,
  postReceiptPayment,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  __resetSalesInvoicesStoreForTests,
  cancelSalesInvoice,
  createSalesInvoice,
  getSalesInvoiceById,
  postSalesInvoice,
  SalesInvoiceError,
} from "@/lib/sales-invoices-store";
import {
  __resetSalesReturnsStoreForTests,
  createSalesReturn,
  eligibleReturnQty,
  netSoldQuantityByItem,
  postSalesReturn,
  SalesReturnError,
} from "@/lib/sales-returns-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
} from "@/lib/warehouses-store";
import type { ItemFormValues } from "@/types/catalog";
import type { SalesInvoiceFormValues } from "@/types/sales";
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

function itemForm(overrides: Partial<ItemFormValues> = {}): ItemFormValues {
  return {
    ...EMPTY_ITEM_FORM,
    itemCode: "ITM-SI-1",
    nameEn: "Sales Part",
    nameAr: "قطعة بيع",
    itemType: "spare_part",
    unitOfMeasure: "pcs",
    minStock: "1",
    costUsd: "10",
    status: "active",
    ...overrides,
  };
}

function whForm(): WarehouseFormValues {
  return {
    code: "WH-SI",
    nameEn: "Sales WH",
    nameAr: "مخزن بيع",
    kind: "main",
    status: "active",
    addressEn: "Cairo",
    addressAr: "القاهرة",
    notes: "",
  };
}

describe("sales-inventory integration", () => {
  let warehouseId = "";
  let itemId = "";
  let customerId = "";

  beforeEach(() => {
    ensureLocalStorage();
    __resetClientActivityStoreForTests();
    __resetItemsStoreForTests([]);
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();
    __resetReceiptsPaymentsStoreForTests();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetCustomersStoreForTests(INITIAL_CUSTOMERS);
    customerId = INITIAL_CUSTOMERS[0]!.id;
    const wh = createWarehouse(whForm());
    warehouseId = wh.id;
    const item = createItem(itemForm());
    itemId = item.id;
    receiveStock({ warehouseId, itemId, qty: 100, reason: "seed" });
  });

  it("marks sales inventory integration available", () => {
    assert.equal(isSalesInventoryIntegrationAvailable(), true);
  });

  it("draft invoice does not issue stock", () => {
    createSalesInvoice(invoiceValues(warehouseId, customerId, itemId, 5));
    assert.equal(getStockQty(warehouseId, itemId), 100);
  });

  it("posting issues stock once; duplicate post does not re-issue", () => {
    const inv = createSalesInvoice(
      invoiceValues(warehouseId, customerId, itemId, 10),
    );
    postSalesInvoice(inv.id);
    assert.equal(getStockQty(warehouseId, itemId), 90);
    postSalesInvoice(inv.id);
    assert.equal(getStockQty(warehouseId, itemId), 90);
    const issues = listStockMovements().filter(
      (m) =>
        m.referenceType === "sales-invoice" && m.referenceId === inv.id,
    );
    assert.equal(issues.length, 1);
  });

  it("rejects post when insufficient stock and leaves balances unchanged", () => {
    const inv = createSalesInvoice(
      invoiceValues(warehouseId, customerId, itemId, 200),
    );
    assert.throws(
      () => postSalesInvoice(inv.id),
      (e: unknown) =>
        e instanceof SalesInvoiceError && e.code === "insufficient-stock",
    );
    assert.equal(getStockQty(warehouseId, itemId), 100);
  });

  it("cancel posted invoice reverses stock once", () => {
    const inv = createSalesInvoice(
      invoiceValues(warehouseId, customerId, itemId, 8),
    );
    postSalesInvoice(inv.id);
    assert.equal(getStockQty(warehouseId, itemId), 92);
    cancelSalesInvoice(inv.id);
    assert.equal(getStockQty(warehouseId, itemId), 100);
    cancelSalesInvoice(inv.id);
    assert.equal(getStockQty(warehouseId, itemId), 100);
  });

  it("AM-02: cancel is refused after a posted return; stock and invoice unchanged", () => {
    const inv = createSalesInvoice(invoiceValues(warehouseId, customerId, itemId, 5));
    postSalesInvoice(inv.id);
    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-01-15",
      reason: "customer return",
      notes: "",
      lines: [{ itemId, quantity: "2", condition: "sellable" }],
    });
    postSalesReturn(ret.id);
    assert.equal(getStockQty(warehouseId, itemId), 97);
    const movementsBefore = listStockMovements().length;
    assert.throws(
      () => cancelSalesInvoice(inv.id),
      (e: unknown) => e instanceof SalesInvoiceError && e.code === "cancel-has-returns",
    );
    // Before the fix cancel restocked all 5 again (102 > the 100 ever received).
    assert.equal(getStockQty(warehouseId, itemId), 97);
    assert.equal(listStockMovements().length, movementsBefore);
    assert.equal(getSalesInvoiceById(inv.id)!.status, "posted");
  });

  it("AM-03: cancel is refused while a customer receipt is applied; allowed after it is voided", () => {
    const inv = createSalesInvoice({
      ...invoiceValues(warehouseId, customerId, itemId, 4),
      paymentMethod: "credit",
    });
    postSalesInvoice(inv.id);
    const receipt = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customerId,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "10",
      currency: "USD",
      documentDate: "2026-01-16",
      notes: "partial payment",
      salesInvoiceId: inv.id,
    });
    postReceiptPayment(receipt.id);
    assert.throws(
      () => cancelSalesInvoice(inv.id),
      (e: unknown) => e instanceof SalesInvoiceError && e.code === "cancel-has-receipts",
    );
    assert.equal(getSalesInvoiceById(inv.id)!.status, "posted");
    assert.equal(getStockQty(warehouseId, itemId), 96);
    assert.equal(listReceiptsPayments().find((r) => r.id === receipt.id)!.status, "posted");

    voidReceiptPayment(receipt.id);
    cancelSalesInvoice(inv.id);
    assert.equal(getSalesInvoiceById(inv.id)!.status, "cancelled");
    assert.equal(getStockQty(warehouseId, itemId), 100);
  });

  it("return cannot exceed eligible sold qty; posted restocks sellable once", () => {
    const inv = createSalesInvoice(
      invoiceValues(warehouseId, customerId, itemId, 20),
    );
    postSalesInvoice(inv.id);
    assert.equal(eligibleReturnQty(inv.id, itemId), 20);

    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-01-15",
      reason: "customer return",
      notes: "",
      lines: [{ itemId, quantity: "5", condition: "sellable" }],
    });
    assert.equal(getStockQty(warehouseId, itemId), 80);
    postSalesReturn(ret.id);
    assert.equal(getStockQty(warehouseId, itemId), 85);
    postSalesReturn(ret.id);
    assert.equal(getStockQty(warehouseId, itemId), 85);
    assert.equal(eligibleReturnQty(inv.id, itemId), 15);

    assert.throws(
      () =>
        createSalesReturn({
          invoiceId: inv.id,
          warehouseId,
          returnDate: "2026-01-16",
          reason: "too many",
          notes: "",
          lines: [{ itemId, quantity: "16", condition: "sellable" }],
        }),
      (e: unknown) =>
        e instanceof SalesReturnError && e.code === "exceeds-eligible",
    );
  });

  it("damaged return does not restock ledger qty", () => {
    const inv = createSalesInvoice(
      invoiceValues(warehouseId, customerId, itemId, 4),
    );
    postSalesInvoice(inv.id);
    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-01-15",
      reason: "damaged",
      notes: "",
      lines: [{ itemId, quantity: "2", condition: "damaged" }],
    });
    postSalesReturn(ret.id);
    assert.equal(getStockQty(warehouseId, itemId), 96);
  });

  it("best-selling uses net sold after returns, not stock issues", () => {
    const inv = createSalesInvoice(
      invoiceValues(warehouseId, customerId, itemId, 30),
    );
    postSalesInvoice(inv.id);
    const ret = createSalesReturn({
      invoiceId: inv.id,
      warehouseId,
      returnDate: "2026-01-20",
      reason: "partial",
      notes: "",
      lines: [{ itemId, quantity: "10", condition: "sellable" }],
    });
    postSalesReturn(ret.id);

    receiveStock({ warehouseId, itemId, qty: 50, reason: "extra" });
    issueStock({
      warehouseId,
      itemId,
      qty: 3,
      reason: "manual issue",
    });

    const net = netSoldQuantityByItem();
    assert.equal(net.get(itemId), 20);
    const rows = buildBestSellingReport(listItems(), { netSoldByItem: net });
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.netSoldQty, 20);
    assert.equal(rows[0]!.rank, 1);
  });

  it("cash post creates settlement receipt so AR outstanding is zero", () => {
    const inv = createSalesInvoice(
      invoiceValues(warehouseId, customerId, itemId, 4),
    );
    postSalesInvoice(inv.id);
    const posted = getSalesInvoiceById(inv.id)!;
    assert.ok(posted.settlementReceiptId);
    assert.equal(
      listReceiptsPayments().filter((v) => v.status === "posted").length,
      1,
    );
    const summary = buildCustomerHistorySummary(customerId);
    assert.equal(summary.outstanding, 0);
  });

  it("credit post does not create settlement receipt", () => {
    const inv = createSalesInvoice({
      ...invoiceValues(warehouseId, customerId, itemId, 3),
      paymentMethod: "credit",
    });
    postSalesInvoice(inv.id);
    const posted = getSalesInvoiceById(inv.id)!;
    assert.equal(posted.settlementReceiptId ?? null, null);
    const summary = buildCustomerHistorySummary(customerId);
    assert.equal(summary.outstanding, 75);
  });
});

function invoiceValues(
  warehouseId: string,
  customerId: string,
  itemId: string,
  qty: number,
): SalesInvoiceFormValues {
  return {
    customerId,
    warehouseId,
    invoiceDate: "2026-01-10",
    paymentMethod: "cash",
    currency: "USD",
    notes: "",
    lines: [
      {
        itemId,
        quantity: String(qty),
        unitPrice: "25",
        discount: "0",
      },
    ],
  };
}
