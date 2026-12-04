import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { buildSalesTrendMonths } from "@/lib/dashboard-sales-trend";
import { __resetExchangeRatesStoreForTests } from "@/lib/exchange-rates-store";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
import { __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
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

describe("dashboard-sales-trend", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetExchangeRatesStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetPurchaseInvoicesStoreForTests();
  });

  it("buckets posted sales into the matching month", () => {
    const inv: SalesInvoiceRecord = {
      id: "si-trend",
      number: "SI-T1",
      customerId: "cus-1",
      warehouseId: "wh-1",
      invoiceDate: "2026-06-15",
      paymentMethod: "cash",
      status: "posted",
      currency: "USD",
      notes: "",
      lines: [
        {
          itemId: "i1",
          itemCode: "I1",
          descriptionEn: "x",
          descriptionAr: "س",
          quantity: 2,
          unitPrice: 50,
          discount: 0,
        },
      ],
      createdAt: "2026-06-15T10:00:00.000Z",
      updatedAt: "2026-06-15T10:00:00.000Z",
    };
    __resetSalesInvoicesStoreForTests([inv]);
    const rows = buildSalesTrendMonths("2026-12-01");
    assert.equal(rows.length, 12);
    const june = rows.find((r) => r.key === "2026-06");
    assert.ok(june);
    assert.ok((june?.sales ?? 0) > 0);
  });
});
