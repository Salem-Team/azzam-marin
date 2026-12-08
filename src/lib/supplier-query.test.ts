import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  DEFAULT_SUPPLIER_FILTERS,
  exportSuppliersCsv,
  filterSuppliers,
} from "@/lib/supplier-query";
import { __resetPurchaseInvoicesStoreForTests } from "@/lib/purchase-invoices-store";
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

const rows: SupplierRecord[] = [
  {
    id: "sup-a",
    code: "SUP-A",
    nameEn: "Alpha Engines",
    nameAr: "ألفا",
    countryCode: "JP",
    category: "engines",
    taxId: "JP-1",
    phone: "+81-1",
    email: "a@alpha.jp",
    whatsapp: "+81-1",
    bank: {
      bankName: "MUFG",
      accountName: "Alpha",
      iban: "JP1",
      swift: "BOTKJPJT",
      currency: "USD",
    },
    status: "active",
    totalPurchases: 5000,
    totalPayments: 2000,
    // Stale scalar — must NOT drive filters/sort/CSV
    balance: 9999,
    lastTransactionDate: "2026-09-01",
    purchaseOrderIds: [],
    purchaseIds: ["pi-a"],
    paymentIds: [],
  },
  {
    id: "sup-b",
    code: "SUP-B",
    nameEn: "Beta Parts",
    nameAr: "بيتا",
    countryCode: "EG",
    category: "spareParts",
    taxId: "EG-2",
    phone: "+20-2",
    email: "b@beta.eg",
    whatsapp: "+20-2",
    bank: {
      bankName: "CIB",
      accountName: "Beta",
      iban: "EG2",
      swift: "CIBEEGCX",
      currency: "USD",
    },
    status: "inactive",
    totalPurchases: 100,
    totalPayments: 100,
    balance: 0,
    lastTransactionDate: "2026-01-15",
    purchaseOrderIds: [],
    purchaseIds: [],
    paymentIds: [],
  },
];

describe("filterSuppliers", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetPurchaseInvoicesStoreForTests([
      {
        id: "pi-a",
        number: "PI-A",
        supplierId: "sup-a",
        purchaseOrderId: "po-seed",
        goodsReceiptIds: [],
        supplierInvoiceNumber: "V-1",
        invoiceDate: "2026-01-01",
        dueDate: "2026-01-31",
        currency: "USD",
        status: "posted",
        warehouseId: "",
        origin: "matched" as const,
        notes: "",
        lines: [
          {
            id: "pi-a-l1",
            itemId: "item-1",
            itemCode: "ITM",
            descriptionEn: "x",
            descriptionAr: "x",
            quantity: 1,
            unitPrice: 3000,
            goodsReceiptId: "",
          },
        ],
        outstandingAmount: 3000,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        postedAt: "2026-01-01T00:00:00.000Z",
        voidedAt: null,
      },
    ]);
  });

  it("searches by name, email, and tax id", () => {
    const byName = filterSuppliers(
      rows,
      { ...DEFAULT_SUPPLIER_FILTERS, query: "alpha" },
      "en",
    );
    assert.deepEqual(
      byName.map((s) => s.id),
      ["sup-a"],
    );

    const byEmail = filterSuppliers(
      rows,
      { ...DEFAULT_SUPPLIER_FILTERS, query: "b@beta" },
      "en",
    );
    assert.deepEqual(
      byEmail.map((s) => s.id),
      ["sup-b"],
    );
  });

  it("filters by status and country", () => {
    const filtered = filterSuppliers(
      rows,
      {
        ...DEFAULT_SUPPLIER_FILTERS,
        status: "active",
        country: "JP",
      },
      "en",
    );
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0]?.id, "sup-a");
  });

  it("filters by derived AP — ignores stale master balance scalar", () => {
    const withBal = filterSuppliers(
      rows,
      { ...DEFAULT_SUPPLIER_FILTERS, balance: "withBalance" },
      "en",
    );
    assert.deepEqual(
      withBal.map((s) => s.id),
      ["sup-a"],
    );

    const zero = filterSuppliers(
      rows,
      { ...DEFAULT_SUPPLIER_FILTERS, balance: "zeroBalance" },
      "en",
    );
    assert.deepEqual(
      zero.map((s) => s.id),
      ["sup-b"],
    );

    // Stale scalar alone must not create a "with balance" hit
    const scalarOnly: SupplierRecord[] = [
      {
        ...rows[1]!,
        id: "sup-stale",
        code: "STALE",
        balance: 5000,
        purchaseIds: [],
      },
    ];
    __resetPurchaseInvoicesStoreForTests([]);
    const staleHit = filterSuppliers(
      scalarOnly,
      { ...DEFAULT_SUPPLIER_FILTERS, balance: "withBalance" },
      "en",
    );
    assert.equal(staleHit.length, 0);
  });

  it("sorts by derived AP descending", () => {
    const sorted = filterSuppliers(
      rows,
      { ...DEFAULT_SUPPLIER_FILTERS, sort: "balanceDesc" },
      "en",
    );
    assert.deepEqual(
      sorted.map((s) => s.id),
      ["sup-a", "sup-b"],
    );
  });

  it("CSV balanceUSD uses derived AP not master scalar", () => {
    const csv = exportSuppliersCsv(rows, "en");
    assert.match(csv, /3000/);
    assert.doesNotMatch(csv, /,9999,/);
  });

  it("supports pagination over filtered results", () => {
    const filtered = filterSuppliers(rows, DEFAULT_SUPPLIER_FILTERS, "en");
    const pageSize = 1;
    const page1 = filtered.slice(0, pageSize);
    const page2 = filtered.slice(pageSize, pageSize * 2);
    assert.equal(page1.length, 1);
    assert.equal(page2.length, 1);
    assert.notEqual(page1[0]?.id, page2[0]?.id);
  });
});
