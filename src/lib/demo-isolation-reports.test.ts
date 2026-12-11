import "@/lib/test-support/install-local-storage";
import "@/lib/test-support/fixture-demo-workspace-present";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isDashboardSalesSeedId, isDashboardShipmentSeedId } from "@/config/mock-dashboard-ops";
import { listBankAccounts } from "@/lib/bank-accounts-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { buildCustomerDerivedStatement, listArAgingRows } from "@/lib/customer-ar";
import { listCustomers } from "@/lib/customers-store";
import { buildDashboardKpis } from "@/lib/dashboard-metrics";
import { hasLegacyDemoRecords } from "@/lib/demo-data";
import { getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { listImportShipments } from "@/lib/import-shipments-store";
import {
  isDemoStockMovement,
  listStockBalances,
  listStockMovements,
  receiveStock,
} from "@/lib/inventory-stock-store";
import { listItems } from "@/lib/items-store";
import { buildProfitByCustomer, buildProfitReport } from "@/lib/profit-reports";
import {
  createSalesInvoice,
  listSalesInvoices,
  postSalesInvoice,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { getActiveWorkspace } from "@/lib/demo-data";
import { listRawDemoKeys } from "@/lib/storage-workspace";
import { listWarehouses } from "@/lib/warehouses-store";

/**
 * A complete demo workspace sits in raw storage (e.g. another tab is in the
 * demo) while this page runs the REAL workspace. No real calculation may see
 * a single demo record.
 */
describe("real calculations ignore the demo workspace (PH0-04, PH0-10..13)", () => {
  let realTotal = 0;
  let realCustomerId = "";

  it("setup: demo workspace present; real data entered", () => {
    assert.ok(listRawDemoKeys().length >= 5);
    assert.equal(getActiveWorkspace(), "real");
    const wh = listWarehouses().find((w) => w.status === "active")!;
    const item = listItems().find((i) => i.status === "active")!;
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 10, reason: "real" });
    realCustomerId = listCustomers()[0]!.id;
    const draft = createSalesInvoice({
      customerId: realCustomerId,
      warehouseId: wh.id,
      invoiceDate: new Date().toISOString().slice(0, 10),
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [{ itemId: item.id, quantity: "2", unitPrice: "40", discount: "0" }],
    });
    const posted = postSalesInvoice(draft.id);
    realTotal = salesInvoiceTotal(posted);
    assert.equal(realTotal, 80);
  });

  it("stores expose real records only", () => {
    assert.equal(listSalesInvoices().length, 1);
    assert.ok(!listSalesInvoices().some((i) => isDashboardSalesSeedId(i.id)));
    assert.equal(listImportShipments().length, 0);
    assert.ok(!listImportShipments().some((s) => isDashboardShipmentSeedId(s.id)));
    assert.equal(listStockBalances().length, 1);
    assert.ok(!listStockMovements().some(isDemoStockMovement));
    for (const acc of [...listCashboxes(), ...listBankAccounts()]) {
      assert.equal(acc.balance, 0, `${acc.id} must not show the demo opening`);
    }
    assert.equal(hasLegacyDemoRecords(), false);
  });

  it("PH0-10: dashboard KPIs reflect real data only", () => {
    const kpis = Object.fromEntries(buildDashboardKpis().map((k) => [k.id, k.value]));
    assert.equal(kpis["liquidity"], 0, "no demo cash/bank openings");
    assert.equal(kpis["shipments"], 0, "no demo shipments");
    // Sales: exactly the one real USD 80 invoice, in EGP at the stored FX.
    const fx = getLatestExchangeRate();
    assert.ok(fx, "seeded FX rate expected");
    assert.equal(kpis["total-sales"], Math.round(80 * fx!.egpPerUsd * 100) / 100);
  });

  it("PH0-11: profit reports contain no demo invoice", () => {
    const rows = buildProfitReport();
    assert.ok(rows.every((r) => !JSON.stringify(r).includes("si-ref-")));
    assert.ok(buildProfitByCustomer().every((r) => !JSON.stringify(r).includes("si-ref-")));
  });

  it("PH0-12: customer statement and AR aging show real records only", () => {
    for (const c of listCustomers()) {
      const lines = buildCustomerDerivedStatement(c.id);
      assert.ok(lines.every((l) => !JSON.stringify(l).includes("si-ref-")), c.id);
    }
    const aging = listArAgingRows();
    assert.ok(aging.every((r) => !JSON.stringify(r).includes("si-ref-")));
    const statement = buildCustomerDerivedStatement(realCustomerId);
    assert.ok(statement.length >= 1);
  });

  it("PH0-13: supplier balances show real records only (none here)", () => {
    for (const row of buildSupplierBalanceRows()) {
      assert.equal(row.outstandingUsd ?? 0, 0, row.supplierId);
    }
  });
});
