/**
 * Shared metric consistency — one definition per business value (ITM-0001 class).
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  EMPTY_CUSTOMER_FORM,
  createCustomer,
  __resetCustomersStoreForTests,
} from "@/lib/customers-store";
import {
  getStockQty,
  listStockBalances,
  receiveStock,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { buildLowStockReport } from "@/lib/inventory-reports";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  createItem,
  getItemById,
  __resetItemsStoreForTests,
} from "@/lib/items-store";
import { listLowStockRows } from "@/lib/inventory-low-stock";
import {
  createSalesInvoice,
  postSalesInvoice,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import {
  createWarehouse,
  listWarehouses,
  __resetWarehousesStoreForTests,
} from "@/lib/warehouses-store";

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

describe("shared metric consistency", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetInventoryStockStoreForTests();
    __resetWarehousesStoreForTests();
    __resetItemsStoreForTests();
    __resetCustomersStoreForTests();
    __resetSalesInvoicesStoreForTests();
  });

  it("catalog seed is never treated as available qty across on-hand + low-stock", () => {
    const wh = createWarehouse({
      code: "WH-CMC",
      nameEn: "Consistency WH",
      nameAr: "مخزن",
      kind: "main",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-CMC-SEED",
      nameEn: "Seeded",
      nameAr: "بذرة",
      itemType: "spare_part",
      unitOfMeasure: "EA",
      minStock: "10",
      costUsd: "1",
      sellUsd: "2",
      status: "active",
    });
    const seeded = { ...item, qtyOnHand: 48 };
    const onHand = resolveItemOnHand(seeded);
    assert.equal(onHand.qty, 0);
    assert.equal(onHand.catalogSeedQty, 48);
    assert.equal(getStockQty(wh.id, item.id), 0);

    const company = listLowStockRows([seeded]);
    const companyRow = company.find((r) => r.itemId === item.id);
    assert.ok(companyRow);
    assert.equal(companyRow!.current, 0);

    const report = buildLowStockReport(
      listStockBalances(),
      listWarehouses(),
      [seeded],
    );
    const reportRow = report.find((r) => r.itemId === item.id);
    assert.ok(reportRow);
    assert.equal(reportRow!.qty, 0);
  });

  it("after receive + SI, on-hand matches warehouse qty used by sales posting", () => {
    const wh = createWarehouse({
      code: "WH-CMC2",
      nameEn: "CMC2",
      nameAr: "م2",
      kind: "main",
      status: "active",
      addressEn: "",
      addressAr: "",
      notes: "",
    });
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "ITM-CMC-2",
      nameEn: "Part",
      nameAr: "قطعة",
      itemType: "spare_part",
      unitOfMeasure: "EA",
      minStock: "2",
      costUsd: "3",
      sellUsd: "9",
      status: "active",
    });
    const customer = createCustomer({
      ...EMPTY_CUSTOMER_FORM,
      code: "CUS-CMC",
      nameEn: "C",
      nameAr: "ع",
    });

    receiveStock({
      warehouseId: wh.id,
      itemId: item.id,
      qty: 20,
      reason: "gr",
    });
    const before = resolveItemOnHand(getItemById(item.id)!);
    assert.equal(before.qty, 20);
    assert.equal(before.source, "ledger");
    assert.equal(getStockQty(wh.id, item.id), 20);

    const inv = createSalesInvoice({
      customerId: customer.id,
      warehouseId: wh.id,
      invoiceDate: "2026-03-01",
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        { itemId: item.id, quantity: "7", unitPrice: "9", discount: "0" },
      ],
    });
    postSalesInvoice(inv.id);

    const after = resolveItemOnHand(getItemById(item.id)!);
    assert.equal(after.qty, 13);
    assert.equal(getStockQty(wh.id, item.id), 13);

    const company = listLowStockRows([getItemById(item.id)!]);
    const row = company.find((r) => r.itemId === item.id);
    // min 2, current 13 → not low; still must match ledger qty if present
    if (row) {
      assert.equal(row.current, 13);
    }
  });
});
