import "@/lib/test-support/install-local-storage";
import "@/lib/test-support/fixture-legacy-demo-in-real";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DemoDataError,
  cleanLegacyDemoRecords,
  hasLegacyDemoRecords,
} from "@/lib/demo-data";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  postReceiptPayment,
} from "@/lib/receipts-payments-store";
import { getSalesInvoiceById } from "@/lib/sales-invoices-store";
import {
  __resetSalesReturnsStoreForTests,
  createSalesReturn,
} from "@/lib/sales-returns-store";
import { listSuppliers } from "@/lib/suppliers-store";

function rawSnapshot(): string {
  const raw = globalThis.localStorage;
  const entries: Array<[string, string]> = [];
  for (let i = 0; i < raw.length; i += 1) {
    const k = raw.key(i)!;
    entries.push([k, raw.getItem(k)!]);
  }
  return JSON.stringify(entries.sort());
}

function expectRefused(code: DemoDataError["code"]) {
  const before = rawSnapshot();
  assert.throws(
    () => cleanLegacyDemoRecords(),
    (e: unknown) => e instanceof DemoDataError && e.code === code,
  );
  assert.equal(rawSnapshot(), before, "a refused cleanup must change nothing");
}

/**
 * Old builds wrote demo records into the real keys. Cleanup must refuse —
 * and change nothing — whenever a real document depends on them.
 */
describe("legacy demo cleanup refuses unsafe removals", () => {
  it("detects legacy demo records in the real workspace", () => {
    assert.equal(hasLegacyDemoRecords(), true);
  });

  it("PH0-06: a real receipt referencing a demo invoice blocks cleanup", () => {
    const inv = getSalesInvoiceById("si-ref-001")!;
    assert.ok(inv && inv.status === "posted");
    createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: inv.customerId,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "1",
      currency: inv.currency,
      documentDate: "2026-12-01",
      notes: "",
      salesInvoiceId: inv.id,
    });
    expectRefused("linked-documents");
    __resetReceiptsPaymentsStoreForTests();
  });

  it("PH0-07: a real return referencing a demo invoice blocks cleanup", () => {
    const inv = getSalesInvoiceById("si-ref-001")!;
    createSalesReturn({
      invoiceId: inv.id,
      warehouseId: inv.warehouseId,
      returnDate: "2026-12-01",
      reason: "test",
      notes: "",
      lines: [{ itemId: inv.lines[0]!.itemId, quantity: "1", condition: "sellable" }],
    });
    expectRefused("linked-documents");
    __resetSalesReturnsStoreForTests();
  });

  it("PH0-08: a real payment funded by a demo opening blocks cleanup", () => {
    const supplier = listSuppliers()[0]!;
    const pay = createReceiptPayment({
      type: "payment",
      partyType: "supplier",
      partyId: supplier.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "100",
      currency: "USD",
      documentDate: "2026-12-02",
      notes: "",
    });
    postReceiptPayment(pay.id);
    expectRefused("cash-consumed");
  });
});
