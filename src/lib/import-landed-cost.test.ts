import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  allocateImportCosts,
  approveImportCostAllocation,
  ImportCostError,
  previewImportCostAllocation,
  upsertImportCost,
  __resetImportCostsStoreForTests,
  getImportCostByShipmentId,
  submitImportCostForReview,
} from "@/lib/import-costs-store";
import {
  createImportShipment,
  getImportShipmentById,
  __resetImportShipmentsStoreForTests,
} from "@/lib/import-shipments-store";
import {
  createItem,
  getItemById,
  __resetItemsStoreForTests,
} from "@/lib/items-store";
import { listStockMovements, __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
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
  id: "sup-landed",
  code: "SUP-L",
  origin: "user",
  nameEn: "Landed",
  nameAr: "مستورد",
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

describe("import landed cost → catalog", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetImportShipmentsStoreForTests();
    __resetImportCostsStoreForTests();
    __resetInventoryStockStoreForTests();
  });

  it("allocates by value / quantity / weight and rejects missing weight", () => {
    const a = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-A",
      nameEn: "A",
      nameAr: "أ",
      status: "active",
      costUsd: "10",
    });
    const b = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-B",
      nameEn: "B",
      nameAr: "ب",
      status: "active",
      costUsd: "10",
    });
    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "draft",
      expectedArrivalDate: "2026-04-01",
      actualArrivalDate: "",
      containerNumber: "C1",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [
        { itemId: a.id, quantity: "2", unitCost: "100", weightKg: "10" },
        { itemId: b.id, quantity: "8", unitCost: "50", weightKg: "5" },
      ],
    });

    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "100" },
      ],
    });
    const byValue = previewImportCostAllocation(shipment.id);
    assert.equal(Math.round(byValue.totalAllocated), 100);

    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "quantity",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "100" },
      ],
    });
    const byQty = previewImportCostAllocation(shipment.id);
    const lineA = byQty.lines.find((l) => l.itemId === a.id)!;
    assert.ok(Math.abs(lineA.shareTotal - 20) < 0.01);

    // Per-charge methods: freight by quantity, customs by value
    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        {
          kind: "freight",
          descriptionEn: "F",
          descriptionAr: "ش",
          amount: "100",
          allocationMethod: "quantity",
        },
        {
          kind: "customs",
          descriptionEn: "C",
          descriptionAr: "ج",
          amount: "100",
          allocationMethod: "value",
        },
      ],
    });
    const mixed = previewImportCostAllocation(shipment.id);
    assert.equal(Math.round(mixed.totalAllocated), 200);
    const mixedA = mixed.lines.find((l) => l.itemId === a.id)!;
    // qty share 20 + value share (200/600)*100 ≈ 33.33 → ≈ 53.33
    assert.ok(Math.abs(mixedA.shareTotal - (20 + 200 / 6)) < 0.05);

    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "weight",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "100" },
      ],
    });
    const byWeight = previewImportCostAllocation(shipment.id);
    assert.equal(Math.round(byWeight.totalAllocated), 100);

    const noWeight = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "draft",
      expectedArrivalDate: "2026-04-01",
      actualArrivalDate: "",
      containerNumber: "C2",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId: a.id, quantity: "1", unitCost: "10", weightKg: "0" }],
    });
    upsertImportCost({
      shipmentId: noWeight.id,
      allocationMethod: "weight",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "10" },
      ],
    });
    assert.throws(
      () => previewImportCostAllocation(noWeight.id),
      (e: unknown) => e instanceof ImportCostError && e.code === "missing-weight",
    );
  });

  it("rejects unbalanced manual allocation; preview does not mutate catalog", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-M",
      nameEn: "M",
      nameAr: "م",
      status: "active",
      costUsd: "25",
    });
    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "draft",
      expectedArrivalDate: "2026-04-01",
      actualArrivalDate: "",
      containerNumber: "CM",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId: item.id, quantity: "5", unitCost: "40", weightKg: "1" }],
    });
    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "manual",
      charges: [
        { kind: "customs", descriptionEn: "C", descriptionAr: "ج", amount: "50" },
      ],
      manualShares: [{ itemId: item.id, amount: "40" }],
    });
    assert.throws(
      () => previewImportCostAllocation(shipment.id),
      (e: unknown) =>
        e instanceof ImportCostError && e.code === "unbalanced-manual",
    );

    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "manual",
      charges: [
        { kind: "customs", descriptionEn: "C", descriptionAr: "ج", amount: "50" },
      ],
      manualShares: [{ itemId: item.id, amount: "50" }],
    });
    previewImportCostAllocation(shipment.id);
    const before = getItemById(item.id)!;
    assert.equal(before.lastLandedCostUsd ?? null, null);
    assert.equal(before.costUsd, 25);
  });

  it("approve updates landed cost without changing purchase cost or stock", () => {
    const item = createItem({
      ...EMPTY_ITEM_FORM,
      itemCode: "IT-L",
      nameEn: "L",
      nameAr: "ل",
      status: "active",
      costUsd: "80",
    });
    const shipment = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "draft",
      expectedArrivalDate: "2026-04-01",
      actualArrivalDate: "",
      containerNumber: "CL",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId: item.id, quantity: "10", unitCost: "100", weightKg: "2" }],
    });
    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "200" },
      ],
    });
    submitImportCostForReview(getImportCostByShipmentId(shipment.id)!.id); // D11: approve follows review
    const movementsBefore = listStockMovements().length;
    const approved = approveImportCostAllocation(shipment.id);
    assert.ok(approved.allocatedAt);
    assert.ok(approved.catalogCostAppliedAt);

    const updated = getItemById(item.id)!;
    assert.equal(updated.costUsd, 80);
    assert.equal(updated.lastLandedCostUsd, 120);
    assert.equal(updated.lastLandedShipmentId, shipment.id);

    const line = getImportShipmentById(shipment.id)!.lines[0]!;
    assert.equal(line.unitCost, 100);
    assert.equal(line.allocatedUnitCost, 120);

    assert.equal(listStockMovements().length, movementsBefore);

    const again = approveImportCostAllocation(shipment.id);
    assert.equal(again.catalogCostAppliedAt, approved.catalogCostAppliedAt);
    assert.equal(getItemById(item.id)!.costUsd, 80);

    allocateImportCosts(shipment.id);
    assert.equal(getItemById(item.id)!.lastLandedCostUsd, 120);
  });
});
