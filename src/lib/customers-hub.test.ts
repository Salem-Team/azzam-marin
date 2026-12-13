import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { CATALOG_ITEMS } from "@/config/mock-catalog";
import {
  buildCustomerProfile,
  buildCustomerStatement,
  buildCustomersHub,
  deleteCustomerIfUnused,
} from "@/lib/customers-hub";
import {
  __resetCustomersStoreForTests,
  getCustomerById,
} from "@/lib/customers-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import { __resetQuotationsStoreForTests } from "@/lib/quotations-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import type { CustomerRecord } from "@/types/customer";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type { SalesInvoiceRecord, SalesReturnRecord } from "@/types/sales";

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

const CID = "cus-hub-test";
const ITEM_ID = "itm-hub-test";

function customer(overrides: Partial<CustomerRecord> = {}): CustomerRecord {
  return {
    id: CID,
    code: "CUS-HUB",
    nameEn: "Hub Test",
    nameAr: "اختبار",
    countryCode: "EG",
    phone: "",
    email: "",
    whatsapp: "",
    taxId: "",
    addressEn: "",
    addressAr: "",
    notes: "",
    status: "active",
    totalSales: 0,
    totalReceipts: 0,
    balance: 0,
    receiptIds: [],
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...overrides,
  };
}

function invoice(overrides: Partial<SalesInvoiceRecord> = {}): SalesInvoiceRecord {
  return {
    id: "si-1",
    number: "SI-1001",
    customerId: CID,
    warehouseId: "wh-1",
    invoiceDate: "2026-02-01",
    paymentMethod: "credit",
    status: "posted",
    currency: "USD",
    notes: "",
    lines: [
      {
        itemId: ITEM_ID,
        itemCode: "ITM-HUB",
        descriptionEn: "Part",
        descriptionAr: "قطعة",
        quantity: 10,
        unitPrice: 100,
        discount: 100,
      },
    ],
    createdAt: "2026-02-01T10:00:00.000Z",
    updatedAt: "2026-02-01T10:00:00.000Z",
    ...overrides,
  };
}

function salesReturn(overrides: Partial<SalesReturnRecord> = {}): SalesReturnRecord {
  return {
    id: "sr-1",
    number: "SR-1001",
    invoiceId: "si-1",
    warehouseId: "wh-1",
    returnDate: "2026-02-05",
    reason: "partial",
    status: "posted",
    notes: "",
    lines: [{ itemId: ITEM_ID, quantity: 2, condition: "sellable" }],
    createdAt: "2026-02-05T10:00:00.000Z",
    updatedAt: "2026-02-05T10:00:00.000Z",
    ...overrides,
  };
}

function receipt(overrides: Partial<ReceiptPaymentRecord> = {}): ReceiptPaymentRecord {
  return {
    id: "rp-1",
    number: "RV-1001",
    type: "receipt",
    partyType: "customer",
    partyId: CID,
    cashboxId: "cb-1",
    bankAccountId: null,
    amount: 300,
    currency: "USD",
    status: "posted",
    documentDate: "2026-02-10",
    notes: "",
    purchaseInvoiceId: null,
    salesInvoiceId: null,
    postedAt: "2026-02-10T10:00:00.000Z",
    voidedAt: null,
    partyBalanceApplied: true,
    createdAt: "2026-02-10T10:00:00.000Z",
    updatedAt: "2026-02-10T10:00:00.000Z",
    ...overrides,
  };
}

function seedItem(costUsd: number) {
  const base = CATALOG_ITEMS[0]!;
  // costEgp: null — the seed row carries an EGP cost; NEW-B04 now counts it, and
  // these cases control cost through costUsd only.
  __resetItemsStoreForTests([{ ...base, id: ITEM_ID, costUsd, costEgp: null, lastLandedCostUsd: null }]);
}

describe("customers-hub", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCustomersStoreForTests([customer()]);
    __resetSalesInvoicesStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetQuotationsStoreForTests([]);
    seedItem(40);
  });

  it("TA2-PFI-02: separates discounts and returns from net sales and estimates gross profit", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    __resetSalesReturnsStoreForTests([salesReturn()]);

    const p = buildCustomerProfile(CID, { asOf: "2026-02-28" }).profitability;
    // Gross 10×100 = 1000; line discount 100 → net line 900 (90/unit); return 2×90 = 180.
    assert.equal(p.grossSales, 1000);
    assert.equal(p.discounts, 100);
    assert.equal(p.returns, 180);
    assert.equal(p.netSales, 720);
    // COGS 10×40 − 2 sellable × 40 = 320 → gross profit 400.
    assert.equal(p.estimatedCogs, 320);
    assert.equal(p.grossProfit, 400);
    assert.equal(p.costIncomplete, false);
    assert.equal(p.netProfit, null);
  });

  it("flags incomplete cost instead of inventing profit", () => {
    seedItem(0);
    __resetSalesInvoicesStoreForTests([invoice()]);
    const p = buildCustomerProfile(CID).profitability;
    assert.equal(p.costIncomplete, true);
  });

  it("keeps AR outstanding separate and marks invoice settlement", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    __resetReceiptsPaymentsStoreForTests([receipt()]);

    const profile = buildCustomerProfile(CID, { asOf: "2026-02-28" });
    // 900 − 180 − 300 = 420
    assert.equal(profile.outstanding.USD, 420);
    assert.equal(profile.invoices[0]!.outstanding, 420);
    assert.equal(profile.invoices[0]!.settlement, "partial");
    assert.equal(profile.lastTransaction, "2026-02-10");
  });

  it("cash invoices settle on post", () => {
    __resetSalesInvoicesStoreForTests([invoice({ paymentMethod: "cash" })]);
    const row = buildCustomerProfile(CID).invoices[0]!;
    assert.equal(row.outstanding, 0);
    assert.equal(row.settlement, "paid");
  });

  it("statement carries opening balance and running balance per currency", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    __resetSalesReturnsStoreForTests([salesReturn()]);
    __resetReceiptsPaymentsStoreForTests([receipt()]);

    const [usd] = buildCustomerStatement(CID, { from: "2026-02-03", to: "2026-02-28" });
    assert.ok(usd);
    assert.equal(usd.currency, "USD");
    assert.equal(usd.opening, 900);
    assert.deepEqual(
      usd.entries.map((e) => [e.kind, e.balance]),
      [
        ["return", 720],
        ["receipt", 420],
      ],
    );
    assert.equal(usd.closing, 420);
  });

  it("TA2-SAN-01-02: counts balances older than 30 days as overdue", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    const hub = buildCustomersHub({ from: "2026-01-01", to: "2026-04-30" }, { asOf: "2026-04-15" });
    assert.equal(hub.overdue.USD, 900);
    assert.equal(hub.overdueCustomerCount, 1);
    assert.equal(hub.rows[0]!.worstBucket, "d61_90");
    assert.equal(hub.periodNetSales, 900);
  });

  it("blocks deleting a customer with documents", () => {
    __resetSalesInvoicesStoreForTests([invoice()]);
    assert.equal(deleteCustomerIfUnused(CID), "blocked");
    assert.ok(getCustomerById(CID));

    __resetSalesInvoicesStoreForTests([]);
    assert.equal(deleteCustomerIfUnused(CID), "deleted");
    assert.equal(getCustomerById(CID), undefined);
  });
});
