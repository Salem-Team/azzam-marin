import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  __resetBankAccountsStoreForTests,
  listBankAccounts,
} from "@/lib/bank-accounts-store";
import { getBrowserLocalStorage } from "@/lib/browser-entity-store";
import {
  __resetCashboxesStoreForTests,
  listCashboxes,
} from "@/lib/cashboxes-store";
import { __resetCustomersStoreForTests, createCustomer, listCustomers } from "@/lib/customers-store";
import {
  DemoDataError,
  enterDemoWorkspace,
  ensureDemoPackInstalled,
  exitDemoWorkspace,
  getActiveWorkspace,
  hasLegacyDemoRecords,
} from "@/lib/demo-data";
import {
  __resetImportShipmentsStoreForTests,
  listImportShipments,
} from "@/lib/import-shipments-store";
import {
  __resetInventoryStockStoreForTests,
  listStockBalances,
  listStockMovements,
  receiveStock,
} from "@/lib/inventory-stock-store";
import { listItems } from "@/lib/items-store";
import {
  __resetReceiptsPaymentsStoreForTests,
  createReceiptPayment,
  listReceiptsPayments,
  postReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  __resetSalesInvoicesStoreForTests,
  listSalesInvoices,
} from "@/lib/sales-invoices-store";
import { __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import {
  DEMO_KEY_PREFIX,
  WORKSPACE_FLAG_KEY,
  __resetStorageWorkspaceForTests,
  listRawDemoKeys,
} from "@/lib/storage-workspace";
import { listWarehouses } from "@/lib/warehouses-store";

/** Every raw key/value that belongs to the real workspace. */
function realSnapshot(): Map<string, string> {
  const out = new Map<string, string>();
  const raw = globalThis.localStorage;
  for (let i = 0; i < raw.length; i += 1) {
    const k = raw.key(i)!;
    if (k.startsWith(DEMO_KEY_PREFIX) || k === WORKSPACE_FLAG_KEY) continue;
    out.set(k, raw.getItem(k)!);
  }
  return out;
}

/** Simulates the page reload that follows a workspace switch. */
function simulateReload() {
  __resetStorageWorkspaceForTests();
  __resetSalesInvoicesStoreForTests();
  __resetImportShipmentsStoreForTests();
  __resetInventoryStockStoreForTests();
  __resetCashboxesStoreForTests();
  __resetBankAccountsStoreForTests();
  __resetReceiptsPaymentsStoreForTests();
  __resetSalesReturnsStoreForTests();
  __resetCustomersStoreForTests();
}

function stockReconciles(): boolean {
  return listStockBalances().every((b) => {
    const sum = listStockMovements()
      .filter((m) => m.itemId === b.itemId)
      .reduce((s, m) => {
        if (m.type === "transfer_out" && m.warehouseId === b.warehouseId) return s - m.qty;
        if (m.type === "issue" && m.warehouseId === b.warehouseId) return s - m.qty;
        if (m.type === "transfer_in" && (m.toWarehouseId ?? m.warehouseId) === b.warehouseId) return s + m.qty;
        if ((m.type === "receipt" || m.type === "adjustment") && m.warehouseId === b.warehouseId) return s + m.qty;
        return s;
      }, 0);
    return Math.abs(sum - b.qty) < 1e-6;
  });
}

let realCustomerId = "";
let realStockItem = "";
let before = new Map<string, string>();

describe("demo workspace lifecycle (RT-01 / RT-02)", () => {
  it("PH0-01: a fresh browser has no invoices, shipments, stock or money", () => {
    assert.equal(getActiveWorkspace(), "real");
    assert.equal(listSalesInvoices().length, 0);
    assert.equal(listImportShipments().length, 0);
    assert.equal(listStockBalances().length, 0);
    assert.equal(listStockMovements().length, 0);
    for (const acc of [...listCashboxes(), ...listBankAccounts()]) {
      assert.equal(acc.balance, 0, acc.id);
      assert.equal(acc.movements.length, 0, acc.id);
    }
    assert.equal(hasLegacyDemoRecords(), false);
  });

  it("real records are created in the real workspace", () => {
    const customer = createCustomer({
      code: "CUS-REAL-1",
      nameEn: "Real customer",
      nameAr: "عميل حقيقي",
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
    realCustomerId = customer.id;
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
    const wh = listWarehouses().find((w) => w.status === "active")!;
    const item = listItems().find((i) => i.status === "active")!;
    realStockItem = item.id;
    receiveStock({ warehouseId: wh.id, itemId: item.id, qty: 7, reason: "real" });
    assert.equal(listCashboxes().find((c) => c.id === "cb-main")!.balance, 100);
    before = realSnapshot();
  });

  it("PH0-02: entering the demo workspace is explicit and locks this page until reload", () => {
    enterDemoWorkspace();
    // Same page, other workspace now active → no storage at all (no cross-writes).
    assert.equal(getBrowserLocalStorage(), null);
    simulateReload();
    assert.equal(getActiveWorkspace(), "demo");
    assert.throws(
      () => enterDemoWorkspace(),
      (e: unknown) => e instanceof DemoDataError && e.code === "already-demo",
    );
  });

  it("PH0-03: the demo pack installs once; a second install is refused", () => {
    assert.equal(ensureDemoPackInstalled(), true);
    const count = listSalesInvoices().length;
    assert.ok(count > 0);
    assert.equal(ensureDemoPackInstalled(), false);
    assert.equal(listSalesInvoices().length, count);
  });

  it("PH0-04: the demo workspace never sees real records and never changes real keys", () => {
    assert.ok(!listCustomers().some((c) => c.id === realCustomerId && c.code === "CUS-REAL-1"));
    assert.equal(listReceiptsPayments().length, 0);
    // Demo cash = demo opening only; the real USD 100 receipt is not visible.
    assert.equal(listCashboxes().find((c) => c.id === "cb-main")!.balance, 50_000);
    assert.ok(!listStockMovements().some((m) => m.reason === "real"));
    assert.ok(listImportShipments().length > 0);
    // Demo-side activity: a new demo receipt.
    const demoReceipt = createReceiptPayment({
      type: "receipt",
      partyType: "customer",
      partyId: listCustomers()[0]!.id,
      funding: "cashbox",
      cashboxId: "cb-main",
      bankAccountId: "",
      amount: "25",
      currency: "USD",
      documentDate: "2026-12-02",
      notes: "demo",
    });
    postReceiptPayment(demoReceipt.id);
    assert.deepEqual(realSnapshot(), before);
  });

  it("PH0-09: demo stock balances reconcile with movements", () => {
    assert.ok(listStockBalances().length > 0);
    assert.ok(stockReconciles());
  });

  it("PH0-05 / PH0-08: exiting discards only demo data; real keys are byte-identical", () => {
    const report = exitDemoWorkspace();
    assert.equal(report.preservedRealRecords.receiptsPayments, 1);
    assert.ok(report.discardedRecords.salesInvoices > 0);
    assert.ok(report.discardedKeys > 0);
    assert.equal(listRawDemoKeys().length, 0);
    assert.equal(globalThis.localStorage.getItem(WORKSPACE_FLAG_KEY), null);
    // The demo page is locked until it reloads.
    assert.equal(getBrowserLocalStorage(), null);
    assert.deepEqual(realSnapshot(), before);
  });

  it("after reload the real workspace shows exactly the real records", () => {
    __resetStorageWorkspaceForTests();
    assert.equal(getActiveWorkspace(), "real");
    const raw = JSON.parse(globalThis.localStorage.getItem("azzam-marine:cashboxes:v1")!);
    const main = raw.records.find((c: { id: string }) => c.id === "cb-main");
    assert.equal(main.balance, 100);
    const stock = JSON.parse(globalThis.localStorage.getItem("azzam-marine:warehouse-stock:v1")!);
    assert.deepEqual(
      stock.balances.map((b: { itemId: string; qty: number }) => [b.itemId, b.qty]),
      [[realStockItem, 7]],
    );
  });
});
