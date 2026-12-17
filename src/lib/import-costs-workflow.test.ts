import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  approveImportCostAllocation,
  computeImportCostAllocation,
  createImportCostDraft,
  deleteImportCostDraft,
  getImportCostById,
  ImportCostError,
  importCostStatus,
  returnImportCostForRevision,
  submitImportCostForReview,
  upsertImportCost,
  __resetImportCostsStoreForTests,
} from "@/lib/import-costs-store";
import { buildImportCostsHub } from "@/lib/import-costs-overview";
import {
  createImportShipment,
  getImportShipmentById,
  listImportShipments,
  __resetImportShipmentsStoreForTests,
} from "@/lib/import-shipments-store";
import { createItem, __resetItemsStoreForTests } from "@/lib/items-store";
import { __resetInventoryStockStoreForTests } from "@/lib/inventory-stock-store";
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

function isCode(code: string) {
  return (e: unknown) => e instanceof ImportCostError && e.code === code;
}

function setup() {
  const a = createItem({ ...EMPTY_ITEM_FORM, itemCode: "WF-A", nameEn: "A", nameAr: "أ", status: "active", costUsd: "10" });
  const b = createItem({ ...EMPTY_ITEM_FORM, itemCode: "WF-B", nameEn: "B", nameAr: "ب", status: "active", costUsd: "10" });
  const shipment = createImportShipment({
    supplierId: supplier.id,
    purchaseOrderId: "",
    status: "in_transit",
    expectedArrivalDate: "2026-05-10",
    actualArrivalDate: "",
    containerNumber: "WF1",
    sealNumber: "",
    vesselName: "",
    billOfLading: "",
    documentNotes: "",
    lines: [
      { itemId: a.id, quantity: "10", unitCost: "30", weightKg: "2" },
      { itemId: b.id, quantity: "10", unitCost: "70", weightKg: "1" },
    ],
  });
  return { a, b, shipment };
}

describe("import cost worksheet workflow (annex §33)", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetSuppliersStoreForTests([supplier]);
    __resetItemsStoreForTests();
    __resetImportShipmentsStoreForTests();
    __resetImportCostsStoreForTests();
    __resetInventoryStockStoreForTests();
  });

  it("creates an empty draft once per shipment and blocks submit without charges", () => {
    const { shipment } = setup();
    const draft = createImportCostDraft(shipment.id, "quantity");
    assert.equal(importCostStatus(draft), "draft");
    assert.equal(draft.charges.length, 0);
    assert.equal(draft.history?.[0]?.kind, "created");
    assert.equal(createImportCostDraft(shipment.id).id, draft.id);
    assert.throws(() => submitImportCostForReview(draft.id), isCode("no-charges"));
  });

  it("converts EGP charges with the entered rate and requires a rate", () => {
    const { shipment } = setup();
    assert.throws(
      () =>
        upsertImportCost({
          shipmentId: shipment.id,
          allocationMethod: "value",
          charges: [{ kind: "customs", descriptionEn: "C", descriptionAr: "ج", amount: "5000", currency: "EGP" }],
        }),
      isCode("missing-fx"),
    );
    const saved = upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        { kind: "customs", descriptionEn: "C", descriptionAr: "ج", amount: "5000", currency: "EGP", fxRate: "50", reference: "CUS-1" },
        { kind: "port", descriptionEn: "P", descriptionAr: "م", amount: "40" },
      ],
    });
    const customs = saved.charges.find((c) => c.kind === "customs")!;
    assert.equal(customs.amount, 100);
    assert.equal(customs.originalAmount, 5000);
    assert.equal(customs.fxRate, 50);
    assert.equal(customs.reference, "CUS-1");
    assert.equal(saved.charges.find((c) => c.kind === "port")!.amount, 40);
  });

  it("runs submit → return → resubmit → approve with a frozen allocation and record", () => {
    const { a, shipment } = setup();
    const draft = createImportCostDraft(shipment.id);
    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [{ kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "100" }],
    });
    const submitted = submitImportCostForReview(draft.id);
    assert.equal(importCostStatus(submitted), "pending_review");

    assert.throws(() => returnImportCostForRevision(draft.id, "  "), isCode("note-required"));
    const returned = returnImportCostForRevision(draft.id, "Missing port charges");
    assert.equal(importCostStatus(returned), "draft");
    assert.equal(returned.returnNote, "Missing port charges");

    upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "100" },
        { kind: "port", descriptionEn: "P", descriptionAr: "م", amount: "20", allocationMethod: "quantity" },
      ],
    });
    submitImportCostForReview(draft.id);
    // Editing a submitted worksheet sends it back to draft.
    const edited = upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "100" },
        { kind: "port", descriptionEn: "P", descriptionAr: "م", amount: "20", allocationMethod: "quantity" },
      ],
    });
    assert.equal(importCostStatus(edited), "draft");
    submitImportCostForReview(draft.id);

    approveImportCostAllocation(shipment.id);
    const approved = getImportCostById(draft.id)!;
    assert.equal(importCostStatus(approved), "approved");
    assert.ok(approved.catalogCostAppliedAt);
    assert.equal(approved.allocationSnapshot?.length, 2);
    // freight 100 by value (30%/70%) + port 20 by quantity (50/50) → A gets 30 + 10.
    const lineA = approved.allocationSnapshot!.find((l) => l.itemId === a.id)!;
    assert.equal(Math.round(lineA.shareTotal * 100) / 100, 40);
    assert.equal(Math.round(lineA.allocatedUnitCost * 100) / 100, 34);
    assert.deepEqual(
      approved.history?.map((e) => e.kind),
      ["created", "updated", "submitted", "returned", "updated", "submitted", "updated", "submitted", "approved", "catalog_applied"],
    );
    assert.ok(approved.history?.every((e) => e.actorUserId && e.at.includes("T")));
    assert.equal(getImportShipmentById(shipment.id)!.lines[0]!.allocatedUnitCost, lineA.allocatedUnitCost);

    assert.throws(() => deleteImportCostDraft(draft.id), isCode("already-allocated"));
    assert.throws(() => returnImportCostForRevision(draft.id, "x"), isCode("already-allocated"));
  });

  it("breaks the allocation down per charge and balances to the total", () => {
    const { shipment } = setup();
    const preview = computeImportCostAllocation(getImportShipmentById(shipment.id)!, {
      allocationMethod: "weight",
      manualShares: [],
      charges: [
        { id: "c1", amount: 90, allocationMethod: null },
        { id: "c2", amount: 30, allocationMethod: "value" },
      ],
    });
    assert.equal(Math.round(preview.totalAllocated * 100) / 100, 120);
    for (const line of preview.lines) {
      const sum = Object.values(line.chargeShares ?? {}).reduce((s, v) => s + v, 0);
      assert.equal(Math.round(sum * 100) / 100, Math.round(line.shareTotal * 100) / 100);
    }
    // weight: A 20kg, B 10kg → c1 60/30; value 300/700 → c2 9/21.
    assert.equal(Math.round(preview.lines[0]!.shareTotal * 100) / 100, 69);
  });

  it("builds hub metrics with awaiting shipments and uplift", () => {
    const { shipment } = setup();
    const other = createImportShipment({
      supplierId: supplier.id,
      purchaseOrderId: "",
      status: "draft",
      expectedArrivalDate: "2026-06-01",
      actualArrivalDate: "",
      containerNumber: "WF2",
      sealNumber: "",
      vesselName: "",
      billOfLading: "",
      documentNotes: "",
      lines: [{ itemId: getImportShipmentById(shipment.id)!.lines[0]!.itemId, quantity: "1", unitCost: "5", weightKg: "1" }],
    });
    const rec = upsertImportCost({
      shipmentId: shipment.id,
      allocationMethod: "value",
      charges: [
        { kind: "freight", descriptionEn: "F", descriptionAr: "ش", amount: "150" },
        { kind: "insurance", descriptionEn: "I", descriptionAr: "ت", amount: "50" },
      ],
    });
    const hub = buildImportCostsHub([rec], listImportShipments(), { from: "2026-01-01", to: "2026-12-31" });
    assert.equal(hub.rows.length, 1);
    assert.equal(hub.counts.draft, 1);
    assert.equal(hub.totalCharges, 200);
    assert.equal(hub.goodsValue, 1000);
    assert.equal(hub.upliftPct, 20);
    assert.deepEqual(hub.awaiting.map((s) => s.id), [other.id]);
    assert.deepEqual(hub.byKind.map((k) => k.kind), ["freight", "insurance"]);
    assert.equal(hub.trendBucket, "month");
    assert.equal(hub.trend.find((p) => p.key === "2026-05")?.charges, 200);
  });
});
