import "@/lib/test-support/install-local-storage";
import "@/lib/test-support/fixture-legacy-demo-in-real";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isDashboardSalesSeedId } from "@/config/mock-dashboard-ops";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { listCustomers } from "@/lib/customers-store";
import { cleanLegacyDemoRecords, hasLegacyDemoRecords } from "@/lib/demo-data";
import { listImportShipments } from "@/lib/import-shipments-store";
import {
  getStockQty,
  listStockBalances,
  receiveStock,
} from "@/lib/inventory-stock-store";
import {
  createReceiptPayment,
  listReceiptsPayments,
  postReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  createSalesInvoice,
  listSalesInvoices,
} from "@/lib/sales-invoices-store";

describe("legacy demo cleanup keeps every real record (PH0-05, PH0-08)", () => {
  let realInvoiceId = "";

  it("setup: real records next to legacy demo records", () => {
    const customer = listCustomers()[0]!;
    const receipt = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: customer.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "100",
      currency: "USD",
      documentDate: "2026-12-01",
      notes: "real",
    });
    postReceiptPayment(receipt.id);
    // Real receipt on an item that also has a legacy (movement-less) balance.
    receiveStock({ warehouseId: "wh-main", itemId: "item-001", qty: 5, reason: "real" });
    realInvoiceId = createSalesInvoice({
      customerId: customer.id,
      warehouseId: "wh-main",
      invoiceDate: "2026-12-01",
      paymentMethod: "credit",
      currency: "USD",
      notes: "real draft",
      lines: [{ itemId: "item-002", quantity: "1", unitPrice: "10", discount: "0" }],
    }).id;
    assert.equal(hasLegacyDemoRecords(), true);
  });

  it("removes only legacy demo records and reports what was kept", () => {
    const report = cleanLegacyDemoRecords();
    assert.ok(report.removed.invoices > 0);
    assert.ok(report.removed.shipments > 0);
    assert.ok(report.removed.stockRows > 0);
    assert.equal(report.removed.treasuryAccounts, 4);
    assert.equal(report.preserved.invoices, 1);
    assert.equal(report.preserved.receiptsPayments, 1);

    assert.deepEqual(listSalesInvoices().map((i) => i.id), [realInvoiceId]);
    assert.ok(!listSalesInvoices().some((i) => isDashboardSalesSeedId(i.id)));
    assert.equal(listImportShipments().length, 0);
    assert.equal(listReceiptsPayments().length, 1);
  });

  it("real cash stays exactly as the real documents say", () => {
    assert.equal(listCashboxes().find((c) => c.id === "cb-main")!.balance, 100);
    for (const acc of [...listCashboxes(), ...listBankAccounts()]) {
      assert.ok(acc.movements.every((m) => !m.id.endsWith("-open")), acc.id);
      if (acc.id !== "cb-main") assert.equal(acc.balance, 0, acc.id);
    }
  });

  it("stock rows with real history keep only the real qty; movement-less demo rows go", () => {
    // 80 legacy seeded (no movement) + 5 real receipt: only the real 5 remain.
    // Before the Codex P1 fix the seeded 80 stayed and inflated real stock.
    assert.equal(getStockQty("wh-main", "item-001"), 5);
    assert.ok(listStockBalances().some((b) => b.itemId === "item-001"));
    assert.ok(!listStockBalances().some((b) => b.itemId === "item-002"));
    assert.equal(hasLegacyDemoRecords(), false);
    assert.equal(globalThis.localStorage.getItem("azzam-marine:dashboard-reference-seed:v7"), null);
  });
});
