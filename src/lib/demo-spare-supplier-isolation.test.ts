import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { enterDemoWorkspace, exitDemoWorkspace, getActiveWorkspace } from "@/lib/demo-data";
import { getItemById, listItems, __rehydrateItemsStoreForTests } from "@/lib/items-store";
import { ITEM_SUPPLIER_STORAGE_KEY } from "@/lib/item-suppliers/item-supplier-persist";
import {
  __rehydrateItemSupplierStoreForTests,
  createItemSupplierLink,
  listItemSupplierLinks,
  updateItemSupplierLink,
} from "@/lib/item-suppliers-store";
import { __rehydrateMarineEnginesStoreForTests } from "@/lib/marine-engines-store";
import { exportBrowserBackup } from "@/lib/settings/browser-backup";
import { SPARE_PARTS_STORAGE_KEY } from "@/lib/spare-parts/spare-part-persist";
import { EMPTY_SPARE_FORM } from "@/lib/spare-parts/spare-part-validation";
import {
  __rehydrateSparePartsStoreForTests,
  createSparePart,
  listSpareParts,
  spareToFormValues,
  updateSparePart,
} from "@/lib/spare-parts-store";
import {
  DEMO_KEY_PREFIX,
  WORKSPACE_FLAG_KEY,
  __resetStorageWorkspaceForTests,
  listRawDemoKeys,
  toDemoKey,
} from "@/lib/storage-workspace";
import { __rehydrateSuppliersStoreForTests, listSuppliers } from "@/lib/suppliers-store";
import type { SparePartFormValues } from "@/types/catalog";

/**
 * Codex P1 (PR #1): spare-part and item-supplier persistence read raw
 * localStorage, so the demo workspace showed — and overwrote — real records.
 * Every assertion below is on the raw storage contents.
 */
const raw = () => globalThis.localStorage;

function realSnapshot(): Map<string, string> {
  const out = new Map<string, string>();
  for (let i = 0; i < raw().length; i += 1) {
    const k = raw().key(i)!;
    if (k.startsWith(DEMO_KEY_PREFIX) || k === WORKSPACE_FLAG_KEY) continue;
    out.set(k, raw().getItem(k)!);
  }
  return out;
}

function partNumbersIn(key: string): string[] {
  const parsed = JSON.parse(raw().getItem(key) ?? '{"records":[]}') as {
    records: Array<{ partNumber: string }>;
  };
  return parsed.records.map((r) => r.partNumber);
}

function linkIdsIn(key: string): string[] {
  const parsed = JSON.parse(raw().getItem(key) ?? '{"records":[]}') as {
    records: Array<{ id: string }>;
  };
  return parsed.records.map((r) => r.id);
}

/** Page reload: the workspace is re-read and every store re-hydrates. */
function reload() {
  __resetStorageWorkspaceForTests();
  __rehydrateItemsStoreForTests();
  __rehydrateSuppliersStoreForTests();
  __rehydrateMarineEnginesStoreForTests();
  __rehydrateSparePartsStoreForTests();
  __rehydrateItemSupplierStoreForTests();
}

function spareForm(overrides: Partial<SparePartFormValues>): SparePartFormValues {
  return {
    ...EMPTY_SPARE_FORM,
    nameEn: "Isolation hose",
    nameAr: "خرطوم عزل",
    manufacturer: "Yanmar",
    countryCode: "JP",
    countryOfOrigin: "Japan",
    partCategory: "cooling",
    unitOfMeasure: "EA",
    minStock: "1",
    sellEgp: "100",
    costEgp: "60",
    status: "active",
    ...overrides,
  };
}

function linkForm(supplierId: string, code: string) {
  return {
    supplierId,
    supplierItemCode: code,
    purchasePrice: "10",
    currency: "USD" as const,
    leadTimeDays: "7",
    minimumOrderQuantity: "1",
    notes: "",
    status: "active" as const,
  };
}

let realPartId = "";
let realLinkId = "";
let sharedSeedPartId = "";
let before = new Map<string, string>();

describe("spare parts and supplier links respect the storage workspace (Codex P1)", () => {
  it("setup: real spare part and real supplier link in the real workspace", () => {
    assert.equal(getActiveWorkspace(), "real");
    const { part } = createSparePart(
      spareForm({ itemCode: "ITM-REAL-SP", partNumber: "PN-REAL-1", oemNumber: "OEM-REAL-1" }),
    );
    realPartId = part.id;
    sharedSeedPartId = listSpareParts().find((p) => p.id !== part.id)!.id;
    const item = listItems().find((i) => i.status === "active")!;
    const supplier = listSuppliers().find((s) => s.status === "active")!;
    realLinkId = createItemSupplierLink(item.id, linkForm(supplier.id, "REAL-CODE")).id;

    assert.ok(partNumbersIn(SPARE_PARTS_STORAGE_KEY).includes("PN-REAL-1"));
    assert.ok(linkIdsIn(ITEM_SUPPLIER_STORAGE_KEY).includes(realLinkId));
    before = realSnapshot();
  });

  it("the demo workspace does not see the real spare part or supplier link", () => {
    enterDemoWorkspace();
    reload();
    assert.equal(getActiveWorkspace(), "demo");
    assert.ok(!listSpareParts().some((p) => p.id === realPartId || p.partNumber === "PN-REAL-1"));
    assert.ok(!listItemSupplierLinks().some((l) => l.id === realLinkId));
  });

  it("demo create/edit writes only demo-prefixed keys; real keys stay byte-identical", () => {
    createSparePart(spareForm({ itemCode: "ITM-DEMO-SP", partNumber: "PN-DEMO-1", oemNumber: "OEM-DEMO-1" }));
    // Edit a seed part that also exists in the real workspace.
    const seed = listSpareParts().find((p) => p.id === sharedSeedPartId)!;
    const form = spareToFormValues(seed, getItemById(seed.itemId));
    updateSparePart(seed.id, { ...form, nameEn: "EDITED IN DEMO", oemNumber: "OEM-EDITED-DEMO" });

    const item = listItems().find((i) => i.status === "active")!;
    const supplier = listSuppliers().find((s) => s.status === "active")!;
    const demoLink = createItemSupplierLink(item.id, linkForm(supplier.id, "DEMO-CODE"));
    updateItemSupplierLink(demoLink.id, linkForm(supplier.id, "DEMO-CODE-2"));

    assert.ok(partNumbersIn(toDemoKey(SPARE_PARTS_STORAGE_KEY)).includes("PN-DEMO-1"));
    assert.ok(linkIdsIn(toDemoKey(ITEM_SUPPLIER_STORAGE_KEY)).includes(demoLink.id));
    assert.ok(raw().getItem(toDemoKey(ITEM_SUPPLIER_STORAGE_KEY))!.includes("DEMO-CODE-2"));
    assert.ok(!partNumbersIn(SPARE_PARTS_STORAGE_KEY).includes("PN-DEMO-1"));
    assert.ok(raw().getItem(toDemoKey(SPARE_PARTS_STORAGE_KEY))!.includes("OEM-EDITED-DEMO"));
    assert.ok(!raw().getItem(SPARE_PARTS_STORAGE_KEY)!.includes("OEM-EDITED-DEMO"));
    assert.ok(!(raw().getItem("azzam-marine:items:v1") ?? "").includes("EDITED IN DEMO"));
    // Link ids are sequential per workspace, so compare content, not ids.
    assert.ok(!raw().getItem(ITEM_SUPPLIER_STORAGE_KEY)!.includes("DEMO-CODE"));
    assert.deepEqual(realSnapshot(), before);
  });

  it("a demo reload keeps showing demo records, never real ones", () => {
    reload();
    assert.equal(getActiveWorkspace(), "demo");
    assert.ok(listSpareParts().some((p) => p.partNumber === "PN-DEMO-1"));
    assert.ok(!listSpareParts().some((p) => p.partNumber === "PN-REAL-1"));
  });

  it("backup ignores the demo copies of spare parts and supplier links", () => {
    __resetStorageWorkspaceForTests();
    raw().removeItem(WORKSPACE_FLAG_KEY);
    __resetStorageWorkspaceForTests();
    const payload = exportBrowserBackup()!;
    assert.equal(payload.keys[SPARE_PARTS_STORAGE_KEY], before.get(SPARE_PARTS_STORAGE_KEY));
    assert.equal(payload.keys[ITEM_SUPPLIER_STORAGE_KEY], before.get(ITEM_SUPPLIER_STORAGE_KEY));
    assert.ok(!Object.keys(payload.keys).some((k) => k.startsWith(DEMO_KEY_PREFIX)));
    raw().setItem(WORKSPACE_FLAG_KEY, "demo");
    __resetStorageWorkspaceForTests();
  });

  it("exit discards the demo records and the real workspace is unchanged after reload", () => {
    exitDemoWorkspace();
    assert.deepEqual(listRawDemoKeys(), []);
    assert.deepEqual(realSnapshot(), before);
    reload();
    assert.equal(getActiveWorkspace(), "real");
    assert.ok(listSpareParts().some((p) => p.id === realPartId));
    assert.ok(!listSpareParts().some((p) => p.partNumber === "PN-DEMO-1"));
    assert.ok(!raw().getItem(SPARE_PARTS_STORAGE_KEY)!.includes("OEM-EDITED-DEMO"));
    assert.notEqual(getItemById(listSpareParts().find((p) => p.id === sharedSeedPartId)!.itemId)?.nameEn, "EDITED IN DEMO");
    assert.deepEqual(
      listItemSupplierLinks().map((l) => [l.id, l.supplierItemCode]),
      [[realLinkId, "REAL-CODE"]],
    );
  });
});
