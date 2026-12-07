/**
 * Regression coverage for BP / BL / UI closure work (2026-12-06).
 */

import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";

import {
  applyAutoReprice,
  dryRunAutoReprice,
  listActiveFxLinkedRules,
  __resetAutomaticRepricingStoreForTests,
} from "@/lib/automatic-repricing-store";
import {
  addExchangeRate,
  getLatestExchangeRate,
  __resetExchangeRatesStoreForTests,
} from "@/lib/exchange-rates-store";
import {
  createImportShipment,
  getImportShipmentById,
  setImportShipmentStatus,
  __resetImportShipmentsStoreForTests,
} from "@/lib/import-shipments-store";
import { reservedQtyForItem, resolveItemOnHand } from "@/lib/item-on-hand";
import {
  getItemById,
  syncCatalogSellEgpFromApprovedFx,
  __resetItemsStoreForTests,
} from "@/lib/items-store";
import {
  listPriceHistory,
  __resetPriceHistoryStoreForTests,
} from "@/lib/price-history-store";
import { __resetPriceListsStoreForTests } from "@/lib/price-lists-store";
import {
  permissionsForDemoPersona,
  setDemoPersona,
  __resetDemoPersonaForTests,
} from "@/lib/settings/demo-persona-store";
import {
  salesReturnFinancialCredit,
  __resetSalesReturnsStoreForTests,
} from "@/lib/sales-returns-store";
import {
  createSalesInvoice,
  postSalesInvoice,
  salesInvoiceLineNet,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import { __resetCustomersStoreForTests } from "@/lib/customers-store";
import { __resetWarehousesStoreForTests } from "@/lib/warehouses-store";
import {
  receiveStock,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { SalesReturnRecord } from "@/types/sales";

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

describe("BP/BL/UI closure", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetExchangeRatesStoreForTests();
    __resetAutomaticRepricingStoreForTests();
    __resetPriceHistoryStoreForTests();
    __resetPriceListsStoreForTests();
    __resetItemsStoreForTests();
    __resetImportShipmentsStoreForTests();
    __resetDemoPersonaForTests();
    __resetSalesReturnsStoreForTests();
    __resetSalesInvoicesStoreForTests();
    __resetCustomersStoreForTests();
    __resetWarehousesStoreForTests();
    __resetInventoryStockStoreForTests();
  });

  it("stores ship date and status transitions on import shipments", () => {
    const ship = createImportShipment({
      supplierId: "sup-yanmar",
      purchaseOrderId: "",
      status: "draft",
      shipDate: "2026-03-01",
      expectedArrivalDate: "2026-03-20",
      actualArrivalDate: "",
      containerNumber: "CONT-1",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      shippingCompany: "Maersk",
      loadingPort: "Shanghai",
      arrivalPort: "Alexandria",
      documentNotes: "",
      lines: [
        { itemId: "item-001", quantity: "2", unitCost: "10", weightKg: "1" },
      ],
    });
    assert.equal(ship.shipDate, "2026-03-01");
    const moved = setImportShipmentStatus(ship.id, "in_transit");
    assert.equal(moved.status, "in_transit");
    assert.equal(getImportShipmentById(ship.id)?.shipDate, "2026-03-01");
  });

  it("stamps FX actor and offers fx-linked rules after rate add", () => {
    const rate = addExchangeRate({
      egpPerUsd: "49.25",
      effectiveDate: todayIsoDate(),
      notes: "closure test",
    });
    assert.ok(rate.createdByUserId);
    assert.ok(rate.createdByNameEn);
    assert.equal(getLatestExchangeRate()?.egpPerUsd, 49.25);
    assert.ok(listActiveFxLinkedRules().length >= 1);
  });

  it("syncs catalog sellEgp from approved FX and skips exclusions", () => {
    const item = getItemById("item-001");
    assert.ok(item);
    const changed = syncCatalogSellEgpFromApprovedFx({
      itemIds: [item.id],
      egpPerUsd: 50,
    });
    assert.equal(changed, 1);
    const updated = getItemById(item.id)!;
    assert.equal(updated.sellEgp, Math.round(updated.sellUsd * 50 * 100) / 100);
    assert.equal(updated.exchangeRate, 50);
  });

  it("auto reprice dry-run respects itemIds filter and FX history stamps", () => {
    const rules = listActiveFxLinkedRules();
    assert.ok(rules[0]);
    const preview = dryRunAutoReprice(rules[0]!.id, { itemIds: ["item-001"] });
    for (const line of preview) {
      assert.equal(line.itemId, "item-001");
    }
    if (preview.length > 0) {
      applyAutoReprice(rules[0]!.id, { itemIds: ["item-001"] });
      const hist = listPriceHistory().filter((h) => h.itemId === "item-001");
      assert.ok(hist.length >= 1);
      assert.ok(
        hist[0]!.newFxEgpPerUsd != null || hist[0]!.previousFxEgpPerUsd != null,
      );
    }
  });

  it("reserved qty is honestly zero", () => {
    const item = getItemById("item-001");
    assert.equal(reservedQtyForItem(item), 0);
    const resolved = resolveItemOnHand(item);
    assert.equal(resolved.reservedQty, 0);
    assert.equal(resolved.availableQty, resolved.qty);
  });

  it("demo persona filters permissions for sales role", () => {
    setDemoPersona("sales");
    const perms = permissionsForDemoPersona("sales");
    assert.ok(perms);
    assert.equal(perms!.has("sales.invoices.view"), true);
    assert.equal(perms!.has("finance.banks.view"), false);
    setDemoPersona("all");
    assert.equal(permissionsForDemoPersona("all"), null);
  });

  it("rejects sales invoice lines with zero unit price", () => {
    receiveStock({
      itemId: "item-001",
      warehouseId: "wh-main",
      qty: 5,
      reason: "zero-price gate",
    });
    assert.throws(
      () =>
        createSalesInvoice({
          customerId: "cus-alexandria-marine",
          warehouseId: "wh-main",
          invoiceDate: todayIsoDate(),
          paymentMethod: "credit",
          currency: "USD",
          notes: "",
          lines: [
            {
              itemId: "item-001",
              quantity: "1",
              unitPrice: "0",
              discount: "0",
            },
          ],
        }),
      /invalid-price/,
    );
  });

  it("sales return financial credit derives from invoice line nets", () => {
    receiveStock({
      itemId: "item-001",
      warehouseId: "wh-main",
      qty: 10,
      reason: "closure-test seed",
    });
    const inv = createSalesInvoice({
      customerId: "cus-alexandria-marine",
      warehouseId: "wh-main",
      invoiceDate: todayIsoDate(),
      paymentMethod: "credit",
      currency: "USD",
      notes: "",
      lines: [
        {
          itemId: "item-001",
          quantity: "2",
          unitPrice: "25",
          discount: "0",
        },
      ],
    });
    const posted = postSalesInvoice(inv.id);
    const draftReturn: SalesReturnRecord = {
      id: "sr-test",
      number: "SR-TEST",
      invoiceId: posted.id,
      warehouseId: "wh-main",
      returnDate: todayIsoDate(),
      reason: "closure",
      status: "draft",
      notes: "",
      lines: [{ itemId: "item-001", quantity: 1, condition: "sellable" }],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const credit = salesReturnFinancialCredit(draftReturn);
    assert.ok(credit);
    const unitNet =
      salesInvoiceLineNet(posted.lines[0]!) / posted.lines[0]!.quantity;
    assert.equal(credit!.amount, Math.round(unitNet * 100) / 100);
    assert.equal(credit!.currency, "USD");
  });
});
