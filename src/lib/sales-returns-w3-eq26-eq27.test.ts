import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, it } from "node:test";

import { listClientActivity } from "@/lib/client-activity-store";
import { EMPTY_CUSTOMER_FORM, createCustomer, __resetCustomersStoreForTests } from "@/lib/customers-store";
import { getStockQty, receiveStock, __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { createSalesInvoice, postSalesInvoice, __resetSalesInvoicesStoreForTests } from "@/lib/sales-invoices-store";
import { buildSalesReturnsHub, emptySalesReturnsHub } from "@/lib/sales-returns-hub";
import { createSalesReturn, postSalesReturn, __resetSalesReturnsStoreForTests } from "@/lib/sales-returns-store";
import { createWarehouse, __resetWarehousesStoreForTests } from "@/lib/warehouses-store";

/**
 * W3 (sales return after partial receipt) defects:
 * - EQ-26: the returns hub read stored returns during hydration, so the
 *   server's empty figures were replaced by stored ones (React #418).
 * - EQ-27: posting a return with no sellable line logged "sellable restocked".
 */

describe("W3: sales returns hub hydration and posting log", () => {
  let warehouseId = "";
  let customerId = "";
  let itemA = "";
  let itemB = "";

  beforeEach(() => {
    globalThis.localStorage.clear();
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests();
    __resetItemsStoreForTests();
    __resetCustomersStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetSalesReturnsStoreForTests();
    warehouseId = createWarehouse({
      code: "WH-W3", nameEn: "W3", nameAr: "و3", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "",
    }).id;
    const mk = (code: string) =>
      createItem({
        ...EMPTY_ITEM_FORM, itemCode: code, nameEn: code, nameAr: code, itemType: "spare_part",
        unitOfMeasure: "EA", minStock: "1", costUsd: "6", sellUsd: "10", status: "active",
      }).id;
    itemA = mk("ITM-W3-A");
    itemB = mk("ITM-W3-B");
    customerId = createCustomer({ ...EMPTY_CUSTOMER_FORM, code: "CUS-W3", nameEn: "W3 Customer", nameAr: "عميل" }).id;
    receiveStock({ warehouseId, itemId: itemA, qty: 20, reason: "seed" });
    receiveStock({ warehouseId, itemId: itemB, qty: 20, reason: "seed" });
  });

  function postedInvoice() {
    const inv = createSalesInvoice({
      customerId, warehouseId, invoiceDate: "2026-12-13", paymentMethod: "credit", currency: "USD", notes: "",
      lines: [
        { itemId: itemA, quantity: "10", unitPrice: "10", discount: "0" },
        { itemId: itemB, quantity: "10", unitPrice: "10", discount: "0" },
      ],
    });
    postSalesInvoice(inv.id);
    return inv;
  }

  function postReturn(invoiceId: string, lines: Array<{ itemId: string; quantity: string; condition: "sellable" | "damaged" | "quarantine" }>) {
    const r = createSalesReturn({ invoiceId, warehouseId, returnDate: "2026-12-13", reason: "w3", notes: "", lines });
    return postSalesReturn(r.id);
  }

  const lastPostSummary = () => listClientActivity().find((e) => e.entityType === "sales-return" && e.action === "post");

  it("EQ-26: the empty hub reads no store, matches the built hub's shape, and the page uses it until ready", () => {
    const inv = postedInvoice();
    postReturn(inv.id, [{ itemId: itemA, quantity: "2", condition: "sellable" }]);
    const period = { from: "2026-01-01", to: "2026-12-31" };
    const built = buildSalesReturnsHub(period);
    const empty = emptySalesReturnsHub(period);
    assert.equal(built.totals.documents, 1, "setup: a stored return exists");
    assert.equal(empty.totals.documents, 0);
    assert.equal(empty.rows.length, 0);
    assert.equal(empty.returnable.length, 0);
    assert.deepEqual(Object.keys(empty.totals).sort(), Object.keys(built.totals).sort());
    assert.equal(empty.trendBucket, built.trendBucket);
    assert.deepEqual(empty.trend.map((p) => p.key), built.trend.map((p) => p.key));

    const src = readFileSync(join(process.cwd(), "src/components/sales-returns/sales-returns-hub.tsx"), "utf8");
    assert.match(src, /ready \? buildSalesReturnsHub\(\{ from, to \}\) : emptySalesReturnsHub\(\{ from, to \}\)/);
  });

  it("EQ-27: a damaged-only return logs that nothing was restocked", () => {
    const inv = postedInvoice();
    postReturn(inv.id, [{ itemId: itemA, quantity: "2", condition: "damaged" }]);
    assert.equal(getStockQty(warehouseId, itemA), 10, "damaged units are not restocked");
    const e = lastPostSummary()!;
    assert.ok(!/sellable restocked/.test(e.summaryEn), e.summaryEn);
    assert.match(e.summaryEn, /nothing restocked \(2 damaged \/ quarantine\); AR credit 20 USD/);
    assert.match(e.summaryAr, /لم يُعد شيء للمخزون/);
  });

  it("EQ-27: mixed and sellable-only returns log the restocked count", () => {
    const inv = postedInvoice();
    postReturn(inv.id, [
      { itemId: itemA, quantity: "3", condition: "sellable" },
      { itemId: itemB, quantity: "2", condition: "quarantine" },
    ]);
    assert.equal(getStockQty(warehouseId, itemA), 13);
    assert.equal(getStockQty(warehouseId, itemB), 10);
    assert.match(lastPostSummary()!.summaryEn, /3 sellable restocked, 2 not restocked; AR credit 50 USD/);

    postReturn(inv.id, [{ itemId: itemA, quantity: "1", condition: "sellable" }]);
    assert.match(lastPostSummary()!.summaryEn, /— 1 sellable restocked; AR credit 10 USD/);
  });
});
