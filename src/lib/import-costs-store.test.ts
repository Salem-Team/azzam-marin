import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  allocateImportCosts,
  __resetImportCostsStoreForTests,
  upsertImportCost,
  getImportCostByShipmentId,
  submitImportCostForReview,
} from "@/lib/import-costs-store";
import {
  __resetImportShipmentsStoreForTests,
  createImportShipment,
  getImportShipmentById,
} from "@/lib/import-shipments-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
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

const supplier: SupplierRecord = {
  id: "sup-alloc",
  code: "SUP-ALLOC",
  origin: "user",
  nameEn: "Alloc Supplier",
  nameAr: "مورد توزيع",
  countryCode: "EG",
  category: "spareParts",
  taxId: "",
  phone: "",
  email: "",
  whatsapp: "",
  bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" },
  status: "active",
  totalPurchases: 0,
  totalPayments: 0,
  balance: 0,
  lastTransactionDate: "2026-01-01",
  purchaseOrderIds: [],
  purchaseIds: [],
  paymentIds: [],
};

describe("import-costs-store allocateCosts", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetImportShipmentsStoreForTests();
    __resetImportCostsStoreForTests();

  });

  it("allocates once and preserves original unitCost", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-ALLOC",
      nameEn: "Alloc item",
      nameAr: "صنف",
      status: "active",
      costUsd: "10",
    });
    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "draft",
      expectedArrivalDate: "2026-04-01",
      actualArrivalDate: "",
      containerNumber: "CNTR1",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId: item.id, quantity: "10", unitCost: "100", weightKg: "50" }],
    });

    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [{ kind: "freight", descriptionEn: "Freight", descriptionAr: "شحن", amount: "200" }],
    });

    submitImportCostForReview(getImportCostByShipmentId(shipment.id)!.id); // D11: approve follows review
    const first = allocateImportCosts(shipment.id);
    assert.ok(first.allocatedAt);
    assert.equal(first.allocationTotalCharges, 200);

    const updated = getImportShipmentById(shipment.id);
    assert.ok(updated);
    const line = updated.lines[0];
    assert.equal(line?.unitCost, 100);
    assert.equal(line?.allocatedUnitCost, 120);

    const second = allocateImportCosts(shipment.id);
    assert.equal(second.allocatedAt, first.allocatedAt);
    assert.equal(second.allocationTotalAllocated, first.allocationTotalAllocated);
  });
});