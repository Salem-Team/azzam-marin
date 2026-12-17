import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import {
  __resetImportShipmentsStoreForTests,
  advanceImportShipmentStage,
  createImportShipment,
  ImportShipmentError,
  postImportShipmentReceipt,
  setImportShipmentStatus,
  updateImportShipment,
  importShipmentToForm,
} from "@/lib/import-shipments-store";
import { nextStageOptions, resolveShipmentStage } from "@/lib/import-shipment-stages";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
import {
  __resetItemsStoreForTests,
  createItem,
} from "@/lib/items-store";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import {
  __resetWarehousesStoreForTests,
  createWarehouse,
} from "@/lib/warehouses-store";
import type { SupplierRecord } from "@/types/supplier";
import type { WarehouseFormValues } from "@/types/warehouse";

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
  id: "sup-imp-stage",
  code: "SUP-IMP",
  origin: "user",
  nameEn: "Import Supplier",
  nameAr: "مورد استيراد",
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

function whForm(overrides: Partial<WarehouseFormValues> = {}): WarehouseFormValues {
  return {
    code: "WH-IMP",
    nameEn: "Import WH",
    nameAr: "مخزن استيراد",
    kind: "other",
    status: "active",
    addressEn: "",
    addressAr: "",
    notes: "",
    ...overrides,
  };
}

function code(err: unknown) {
  return err instanceof ImportShipmentError ? err.code : String(err);
}

describe("import shipment tracking stages (TA2-CSM-02)", () => {
  let itemId = "";
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetWarehousesStoreForTests([]);
    __resetInventoryStockStoreForTests();
    __resetImportShipmentsStoreForTests();
    itemId = createItem({ ...EMPTY_ITEM_FORM, itemCode: "IT-STG-1", nameEn: "Stage item", nameAr: "صنف", status: "active" }).id;
  });

  function make(stage?: "at_factory" | "preparing" | "in_transit") {
    return createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "draft",
      stage,
      shipDate: "2026-05-01",
      expectedArrivalDate: "2026-06-01",
      actualArrivalDate: "",
      containerNumber: "MSCU1234567",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId, quantity: "4", unitCost: "10", weightKg: "2" }],
    });
  }

  it("starts in the chosen pre-arrival stage and maps the lifecycle status", () => {
    const s = make("in_transit");
    assert.equal(s.status, "in_transit");
    assert.equal(resolveShipmentStage(s), "in_transit");
    assert.equal(s.statusHistory[0]?.stage, "in_transit");
  });

  it("rejects skipping a lifecycle status and moving backwards", () => {
    const s = make("at_factory");
    assert.throws(() => advanceImportShipmentStage(s.id, "at_port"), (e) => code(e) === "invalid-status-transition");
    const moved = advanceImportShipmentStage(s.id, "preparing", { note: "packing" });
    assert.equal(moved.status, "draft");
    assert.equal(moved.statusHistory.at(-1)?.note, "packing");
    assert.throws(() => advanceImportShipmentStage(s.id, "at_factory"), (e) => code(e) === "invalid-status-transition");
  });

  it("stamps the actual arrival on reaching port and gates receipt on stock", () => {
    const s = make("in_transit");
    const port = advanceImportShipmentStage(s.id, "at_port", { actualArrivalDate: "2026-05-28" });
    assert.equal(port.status, "arrived");
    assert.equal(port.actualArrivalDate, "2026-05-28");
    advanceImportShipmentStage(s.id, "in_customs");
    advanceImportShipmentStage(s.id, "customs_cleared");
    assert.ok(nextStageOptions(port).every((o) => o.stage !== "customs_cleared" || !o.blocked));
    assert.throws(() => advanceImportShipmentStage(s.id, "received"), (e) => code(e) === "stock-required");
    const wh = createWarehouse(whForm());
    postImportShipmentReceipt(s.id, wh.id);
    const received = advanceImportShipmentStage(s.id, "received");
    assert.equal(received.status, "cleared");
    const closed = advanceImportShipmentStage(s.id, "closed");
    assert.equal(closed.status, "closed");
    assert.throws(() => advanceImportShipmentStage(s.id, "closed"), (e) => code(e) === "not-editable");
  });

  it("rejects an ETA before the ship date", () => {
    assert.throws(
      () =>
        createImportShipment({
          supplierId: supplier.id,
          purchaseOrderId: "",
          status: "draft",
          shipDate: "2026-05-10",
          expectedArrivalDate: "2026-05-01",
          actualArrivalDate: "",
          containerNumber: "",
          sealNumber: "",
          vesselName: "",
          billOfLading: "",
          documentNotes: "",
          lines: [{ itemId, quantity: "1", unitCost: "1", weightKg: "0" }],
        }),
      (e) => code(e) === "eta-before-ship",
    );
  });

  it("locks contents and cancellation once stock is posted", () => {
    const s = make("in_transit");
    advanceImportShipmentStage(s.id, "at_port");
    const wh = createWarehouse(whForm());
    const posted = postImportShipmentReceipt(s.id, wh.id);
    const form = importShipmentToForm(posted);
    assert.throws(
      () => updateImportShipment(s.id, { ...form, lines: [{ ...form.lines[0]!, quantity: "9" }] }),
      (e) => code(e) === "lines-locked-posted",
    );
    assert.doesNotThrow(() => updateImportShipment(s.id, { ...form, vesselName: "MSC Aurora" }));
    assert.throws(() => setImportShipmentStatus(s.id, "cancelled", "late"), (e) => code(e) === "cancel-after-receipt");
  });

  it("records a cancellation reason", () => {
    const s = make();
    const c = setImportShipmentStatus(s.id, "cancelled", "Supplier withdrew");
    assert.equal(c.statusHistory.at(-1)?.note, "Supplier withdrew");
  });
});
