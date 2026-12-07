/**
 * Scalar party posting must not double-apply the same voucher id.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  applyCustomerReceiptPosting,
  createCustomer,
  EMPTY_CUSTOMER_FORM,
  getCustomerById,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import { EMPTY_SUPPLIER_FORM } from "@/lib/suppliers/supplier-validation";
import {
  applySupplierPaymentPosting,
  createSupplier,
  getSupplierById,
  __resetSuppliersStoreForTests,
} from "@/lib/suppliers-store";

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
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
  } as Storage;
}

describe("party posting idempotency", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetCustomersStoreForTests();
    __resetSuppliersStoreForTests();
  });

  it("does not double-apply the same customer receipt id", () => {
    const customer = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-IDEM",
      nameEn: "Idem Customer",
      nameAr: "عميل",
    });
    applyCustomerReceiptPosting(customer.id, 100, "rp-1");
    applyCustomerReceiptPosting(customer.id, 100, "rp-1");
    const again = getCustomerById(customer.id)!;
    assert.equal(again.totalReceipts, 100);
    assert.deepEqual(again.receiptIds, ["rp-1"]);
  });

  it("does not double-apply the same supplier payment id", () => {
    const supplier = createSupplier({
      ...EMPTY_SUPPLIER_FORM,
      code: "SUP-IDEM",
      nameEn: "Idem Supplier",
      nameAr: "مورد",
      countryCode: "EG",
      category: "other",
      phone: "+20-100-000-0099",
      email: "idem@example.com",
      whatsapp: "+20-100-000-0099",
    });
    applySupplierPaymentPosting(supplier.id, 50, "pay-1");
    applySupplierPaymentPosting(supplier.id, 50, "pay-1");
    const again = getSupplierById(supplier.id)!;
    assert.equal(again.totalPayments, 50);
    assert.ok(again.paymentIds.includes("pay-1"));
  });
});
