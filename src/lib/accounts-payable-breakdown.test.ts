import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  buildPurchaseInvoiceApBreakdown,
  listApAgingRows,
  postedPurchaseInvoiceOutstandingByCurrency,
} from "@/lib/accounts-payable";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import {
  createCashbox,
  __resetCashboxesStoreForTests,
} from "@/lib/cashboxes-store";
import { countInTransitImportShipments } from "@/lib/dashboard-metrics";
import {
  __resetCustomersStoreForTests,
  createCustomer,
} from "@/lib/customers-store";
import { __resetImportShipmentsStoreForTests } from "@/lib/import-shipments-store";
import {
  __resetPurchaseInvoicesStoreForTests,
  getPurchaseInvoiceById,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  postReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  __resetSuppliersStoreForTests,
  applySupplierPurchasePosting,
  createSupplier,
} from "@/lib/suppliers-store";
import type { CustomerFormValues } from "@/types/customer";
import type { SupplierFormValues } from "@/types/supplier";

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

const customerForm = (code: string): CustomerFormValues => ({
  code,
  nameEn: code,
  nameAr: code,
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

const supplierForm = (code: string): SupplierFormValues => ({
  code,
  nameEn: code,
  nameAr: code,
  countryCode: "JP",
  category: "engines",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  contactPerson: "",
  website: "",
  addressEn: "",
  addressAr: "",
  paymentTerms: "Net 30",
  notesEn: "",
  notesAr: "",
  bankName: "",
  accountName: "",
  iban: "",
  swift: "",
  status: "active",
});

/** Approved test funding: cashbox opening balance (not a fictitious customer receipt). */
function fundCashbox(amount: number) {
  return createCashbox({
    code: `CB-AP-${Date.now().toString(36).slice(-5)}`,
    nameEn: "AP test opening",
    nameAr: "افتتاحي اختبار",
    currency: "USD",
    status: "active",
    openingBalance: String(amount),
  });
}

describe("accounts-payable linked vs FIFO breakdown", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCashboxesStoreForTests();
    __resetBankAccountsStoreForTests();
    __resetReceiptsPaymentsStoreForTests([]);
    __resetPurchaseInvoicesStoreForTests([]);
    __resetCustomersStoreForTests([]);
    __resetSuppliersStoreForTests([]);
    __resetImportShipmentsStoreForTests();
  });

  it("separates linked outstanding (165) from FIFO aging remaining (100)", () => {
    const supplier = createSupplier(supplierForm(`AP-${Date.now().toString(36)}`));
    createCustomer(customerForm(`CUS-${Date.now().toString(36)}`));
    const box = fundCashbox(500);

    __resetPurchaseInvoicesStoreForTests([
      {
        id: "pi-fifo-1",
        number: "PI-FIFO-1",
        supplierId: supplier.id,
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
            id: "pi-fifo-1-l1",
            itemId: "item-1",
            itemCode: "ITM",
            descriptionEn: "x",
            descriptionAr: "x",
            quantity: 5,
            unitPrice: 50,
            goodsReceiptId: "",
          },
        ],
        outstandingAmount: 250,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        postedAt: "2026-01-01T00:00:00.000Z",
        voidedAt: null,
      },
    ]);
    applySupplierPurchasePosting(supplier.id, 250, "pi-fifo-1");

    const linked = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: box.id,
      bankAccountId: "",
      amount: "85",
      currency: "USD",
      documentDate: "2026-01-02",
      notes: "linked",
      purchaseInvoiceId: "pi-fifo-1",
    });
    postReceiptPayment(linked.id);

    for (const amount of ["25", "40"] as const) {
      const u = createReceiptPayment({
        type: "payment",
        partyType: "supplier",
        partyId: supplier.id,
        funding: "cashbox",
        cashboxId: box.id,
        bankAccountId: "",
        amount,
        currency: "USD",
        documentDate: "2026-01-03",
        notes: `unalloc-${amount}`,
      });
      postReceiptPayment(u.id);
    }

    const inv = getPurchaseInvoiceById("pi-fifo-1")!;
    assert.equal(purchaseInvoiceTotal(inv), 250);
    assert.equal(inv.outstandingAmount, 165);

    const asOf = "2026-01-10";
    const breakdown = buildPurchaseInvoiceApBreakdown(inv, asOf);
    assert.equal(breakdown.invoiceTotal, 250);
    assert.equal(breakdown.linkedPayments, 85);
    assert.equal(breakdown.linkedOutstanding, 165);
    assert.equal(breakdown.fifoAbsorbed, 65);
    assert.equal(breakdown.apAgingRemaining, 100);

    const aging = listApAgingRows(asOf).find((r) => r.invoiceId === "pi-fifo-1");
    assert.equal(aging?.outstandingAmount, 100);
    assert.equal(
      postedPurchaseInvoiceOutstandingByCurrency(supplier.id).USD,
      100,
    );
  });

  it("counts in-transit shipments from live import store only", () => {
    assert.equal(countInTransitImportShipments(), 0);
  });
});
