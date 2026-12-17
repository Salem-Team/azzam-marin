import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { createBankAccount, __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { createCashbox, __resetCashboxesStoreForTests } from "@/lib/cashboxes-store";
import { createCustomer, __resetCustomersStoreForTests } from "@/lib/customers-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetReceiptsPaymentsStoreForTests } from "@/lib/receipts-payments-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import { combinedNetWorth, computeNetWorth, listNetWorthSnapshots, saveNetWorthSnapshot, __resetNetWorthStoreForTests } from "@/lib/net-worth-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import type { SalesInvoiceRecord } from "@/types/sales";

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


describe("net-worth snapshot (TA3-NWS)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests([]);
    __resetBankAccountsStoreForTests([]);
    __resetCustomersStoreForTests([]);
    __resetSuppliersStoreForTests([]);
    __resetSalesInvoicesStoreForTests([]);
    __resetSalesReturnsStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
    __resetReceiptsPaymentsStoreForTests([]);
    __resetNetWorthStoreForTests([]);
  });

  it("sums treasury and receivables per currency without blending, and saves a frozen snapshot", () => {
    createCashbox({ code: "CB", nameEn: "C", nameAr: "خ", currency: "EGP", status: "active", openingBalance: "5000" });
    createBankAccount({ code: "BK", nameEn: "B", nameAr: "ب", bankName: "X", accountNumber: "1", currency: "USD", status: "active", openingBalance: "300" });
    const cus = createCustomer({ code: "CUS-NW", nameEn: "C", nameAr: "ع", countryCode: "EG", phone: "", email: "", whatsapp: "", taxId: "", addressEn: "", addressAr: "", notes: "", status: "active" }).id;
    const inv: SalesInvoiceRecord = {
      id: "si-nw", number: "SI-NW", customerId: cus, warehouseId: "wh-1", invoiceDate: "2026-03-01", paymentMethod: "credit", status: "posted", currency: "USD", notes: "",
      lines: [{ itemId: "item-x", itemCode: "X", descriptionEn: "X", descriptionAr: "X", quantity: 1, unitPrice: 200, discount: 0 }],
      createdAt: "2026-03-01T00:00:00.000Z", updatedAt: "2026-03-01T00:00:00.000Z",
    };
    __resetSalesInvoicesStoreForTests([inv]);
    const f = computeNetWorth();
    assert.equal(f.egp.cash, 5000);
    assert.equal(f.usd.bank, 300);
    assert.equal(f.usd.receivables, 200);
    assert.equal(f.usd.netWorth, 500 + f.usd.inventory);
    assert.equal(f.egp.netWorth, 5000 + f.egp.inventory);
    if (f.egpPerUsd) assert.equal(combinedNetWorth(f, "EGP"), Math.round((f.egp.netWorth + f.usd.netWorth * f.egpPerUsd) * 100) / 100);

    const s = saveNetWorthSnapshot("month end");
    assert.match(s.number, /^NWS-/);
    assert.equal(s.figures.usd.receivables, 200);
    assert.ok(s.userId);
    __resetSalesInvoicesStoreForTests([]);
    assert.equal(computeNetWorth().usd.receivables, 0);
    assert.equal(listNetWorthSnapshots()[0]!.figures.usd.receivables, 200, "saved figures stay frozen");
  });
});
