import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  createEngineCompatibility,
  EngineCompatibilityError,
  searchVerifiedCompatibility,
  verifyEngineCompatibility,
  __resetEngineCompatibilityStoreForTests,
} from "@/lib/engine-compatibility-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
import { EMPTY_ENGINE_FORM } from "@/lib/marine-engines/marine-engine-validation";
import {
  createMarineEngine,
  __resetMarineEnginesStoreForTests,
} from "@/lib/marine-engines-store";
import { EMPTY_SPARE_FORM } from "@/lib/spare-parts/spare-part-validation";
import {
  createSparePart,
  getSparePartById,
  __resetSparePartsStoreForTests,
} from "@/lib/spare-parts-store";
import type { MarineEngineFormValues, SparePartFormValues } from "@/types/catalog";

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

function spareForm(
  overrides: Partial<SparePartFormValues> = {},
): SparePartFormValues {
  return {
    ...EMPTY_SPARE_FORM,
    itemCode: "ITM-EC-1",
    nameEn: "Filter",
    nameAr: "فلتر",
    partNumber: "FLT-EC-1",
    oemNumber: "OEM-1",
    manufacturerPartNumber: "MPN-1",
    manufacturer: "Yanmar",
    countryCode: "JP",
    countryOfOrigin: "Japan",
    partCategory: "filters",
    unitOfMeasure: "EA",
    minStock: "1",
    sellEgp: "100",
    costEgp: "50",
    status: "active",
    ...overrides,
  };
}

function engineForm(
  overrides: Partial<MarineEngineFormValues> = {},
): MarineEngineFormValues {
  return {
    ...EMPTY_ENGINE_FORM,
    manufacturer: "Yanmar",
    model: "4JH5E",
    year: "2018",
    horsepower: "75",
    serialNumber: "SN-EC-1",
    countryCode: "JP",
    countryOfOrigin: "Japan",
    status: "active",
    notes: "",
    ...overrides,
  };
}

describe("engine compatibility evidence", () => {
  beforeEach(() => {
    ensureLocalStorage();
    __resetItemsStoreForTests([]);
    __resetSparePartsStoreForTests([]);
    __resetMarineEnginesStoreForTests([]);
    __resetEngineCompatibilityStoreForTests();
  });

  it("requires evidence, blocks duplicates, verifies into spare links", () => {
    const engine = createMarineEngine(engineForm());
    const { part } = createSparePart(spareForm());

    assert.throws(
      () =>
        createEngineCompatibility({
          engineId: "missing",
          sparePartId: part.id,
          evidenceType: "manufacturer_catalog",
          evidenceRef: "CAT-1",
          evidenceNotes: "",
          serialRangeNote: "",
        }),
      (e: unknown) =>
        e instanceof EngineCompatibilityError && e.code === "unknown-engine",
    );

    assert.throws(
      () =>
        createEngineCompatibility({
          engineId: engine.id,
          sparePartId: part.id,
          evidenceType: "manufacturer_catalog",
          evidenceRef: "",
          evidenceNotes: "",
          serialRangeNote: "",
        }),
      (e: unknown) =>
        e instanceof EngineCompatibilityError && e.code === "evidence-required",
    );

    const pending = createEngineCompatibility({
      engineId: engine.id,
      sparePartId: part.id,
      evidenceType: "manufacturer_catalog",
      evidenceRef: "CAT-2026-01",
      evidenceNotes: "Manual review",
      serialRangeNote: "1000-2000",
    });
    assert.equal(pending.status, "pending_review");
    assert.equal(searchVerifiedCompatibility({ engineId: engine.id }).length, 0);
    assert.ok(!getSparePartById(part.id)!.compatibleEngineIds.includes(engine.id));

    assert.throws(
      () =>
        createEngineCompatibility({
          engineId: engine.id,
          sparePartId: part.id,
          evidenceType: "oem_cross_reference",
          evidenceRef: "OTHER",
          evidenceNotes: "",
          serialRangeNote: "1000-2000",
        }),
      (e: unknown) =>
        e instanceof EngineCompatibilityError && e.code === "duplicate",
    );

    const verified = verifyEngineCompatibility(pending.id);
    assert.equal(verified.status, "verified");
    assert.ok(
      getSparePartById(part.id)!.compatibleEngineIds.includes(engine.id),
    );
    assert.equal(
      searchVerifiedCompatibility({ engineId: engine.id }).length,
      1,
    );

    const otherRange = createEngineCompatibility({
      engineId: engine.id,
      sparePartId: part.id,
      evidenceType: "technical_document",
      evidenceRef: "DOC-2",
      evidenceNotes: "",
      serialRangeNote: "3000-4000",
    });
    assert.equal(otherRange.status, "pending_review");
  });
});
