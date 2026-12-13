import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { listClientActivity } from "@/lib/client-activity-store";
import {
  __resetEngineCompatibilityStoreForTests,
  createEngineCompatibility,
  rejectEngineCompatibility,
} from "@/lib/engine-compatibility-store";
import {
  createItemSupplierLink,
  removeItemSupplierLink,
  updateItemSupplierLink,
} from "@/lib/item-suppliers-store";
import { getItemById, itemToFormValues, updateItem } from "@/lib/items-store";
import { __resetMarineEnginesStoreForTests } from "@/lib/marine-engines-store";
import {
  createDirectPurchaseInvoice,
  voidPurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import { EMPTY_SPARE_FORM } from "@/lib/spare-parts/spare-part-validation";
import {
  __resetSparePartsStoreForTests,
  createSparePart,
  setSpareCrossReferenceCodes,
  spareToFormValues,
  updateSparePart,
} from "@/lib/spare-parts-store";
import {
  __resetStocktakingStoreForTests,
  createStocktakingSession,
  setStocktakingLineCount,
  setStocktakingLineReviewNote,
  submitStocktakingSession,
} from "@/lib/stocktaking-store";
import { directPi, setup, type Ctx } from "@/lib/test-support/finance-fixture";
import {
  createWarehouse,
  deleteWarehouse,
  setWarehouseStatus,
  updateWarehouse,
} from "@/lib/warehouses-store";

/** Rows written by `fn`, newest first. */
function rowsFrom(fn: () => unknown) {
  const before = new Set(listClientActivity().map((e) => e.id));
  fn();
  return listClientActivity().filter((e) => !before.has(e.id));
}

function assertOneRow(rows: ReturnType<typeof rowsFrom>, entityType: string, action: string) {
  const hits = rows.filter((r) => r.entityType === entityType && r.action === action);
  assert.equal(hits.length, 1, `one ${entityType}/${action} row (got ${rows.map((r) => `${r.entityType}/${r.action}`).join(", ") || "none"})`);
  const row = hits[0]!;
  assert.match(row.createdAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.ok(row.actorUserId && row.actorNameEn && row.actorNameAr, "actor is stamped");
  assert.ok(row.summaryEn.trim() && row.summaryAr.trim(), "bilingual summary");
  return row;
}

const WH_FORM = { code: "WH-F16", nameEn: "F16 WH", nameAr: "مخزن ف16", kind: "main", status: "active", addressEn: "", addressAr: "", notes: "" } as never;

let c: Ctx;

describe("F16: mutations named by the assessment write an audit row", () => {
  beforeEach(() => {
    c = setup();
    __resetSparePartsStoreForTests([]);
    __resetMarineEnginesStoreForTests();
    __resetEngineCompatibilityStoreForTests();
    __resetStocktakingStoreForTests();
  });

  it("updateItem", () => {
    const item = getItemById(c.itemA)!;
    const row = assertOneRow(rowsFrom(() => updateItem(item.id, { ...itemToFormValues(item), nameEn: "Renamed" })), "item", "update");
    assert.match(row.summaryEn, /ITM-A/);
  });

  it("updateItem records old / new values of the changed fields only", () => {
    const item = getItemById(c.itemA)!;
    const row = assertOneRow(
      rowsFrom(() => updateItem(item.id, { ...itemToFormValues(item), nameEn: "Renamed", minStock: "7" })),
      "item",
      "update",
    );
    assert.deepEqual(JSON.parse(row.detailBefore!), { nameEn: "ITM-A", minStock: 1 });
    assert.deepEqual(JSON.parse(row.detailAfter!), { nameEn: "Renamed", minStock: 7 });
  });

  it("updateItem never puts cost or margin in the log", () => {
    const item = getItemById(c.itemA)!;
    const row = assertOneRow(
      rowsFrom(() => updateItem(item.id, { ...itemToFormValues(item), costUsd: "987.65", targetMarginPct: "33" })),
      "item",
      "update",
    );
    const text = `${row.summaryEn} ${row.summaryAr} ${row.detailBefore ?? ""} ${row.detailAfter ?? ""}`;
    assert.doesNotMatch(text, /987|cost|margin/i);
  });

  it("item-supplier link create / update / remove, with no price in the text", () => {
    const form = { supplierId: c.sup, supplierItemCode: "S-1", purchasePrice: "123.45", currency: "USD" as const, leadTimeDays: "7", minimumOrderQuantity: "1", notes: "", status: "active" as const };
    let id = "";
    const created = assertOneRow(rowsFrom(() => { id = createItemSupplierLink(c.itemA, form).id; }), "item_supplier_link", "create");
    const updated = assertOneRow(rowsFrom(() => updateItemSupplierLink(id, { ...form, purchasePrice: "150" })), "item_supplier_link", "update");
    const removed = assertOneRow(rowsFrom(() => removeItemSupplierLink(id)), "item_supplier_link", "delete");
    for (const r of [created, updated, removed]) {
      assert.doesNotMatch(`${r.summaryEn} ${r.summaryAr} ${r.detailBefore ?? ""} ${r.detailAfter ?? ""}`, /123|150/, "supplier cost stays out of the log");
    }
  });

  it("voidPurchaseInvoice", () => {
    const pi = createDirectPurchaseInvoice(directPi(c, { lines: [{ itemId: c.itemA, quantity: "1", unitPrice: "10" }] }));
    assertOneRow(rowsFrom(() => voidPurchaseInvoice(pi.id)), "purchase-invoice", "void");
  });

  it("spare part update and cross-reference codes", () => {
    const { part, item } = createSparePart({
      ...EMPTY_SPARE_FORM, itemCode: "ITM-F16", nameEn: "F16 hose", nameAr: "خرطوم", partNumber: "PN-F16",
      manufacturer: "Yanmar", countryCode: "JP", partCategory: "cooling", unitOfMeasure: "EA", minStock: "1",
      sellEgp: "100", costEgp: "60", status: "active", compatibleEngineIds: [],
    } as never);
    const rows = rowsFrom(() => updateSparePart(part.id, { ...spareToFormValues(part, item), nameEn: "F16 hose v2" }));
    assertOneRow(rows, "spare_part", "update");
    assertOneRow(rowsFrom(() => setSpareCrossReferenceCodes(part.id, ["OEM:F16-OEM"])), "spare_part", "update-references");
  });

  it("rejectEngineCompatibility", () => {
    const { part } = createSparePart({
      ...EMPTY_SPARE_FORM, itemCode: "ITM-F16E", nameEn: "E", nameAr: "ه", partNumber: "PN-F16E",
      manufacturer: "Yanmar", countryCode: "JP", partCategory: "cooling", unitOfMeasure: "EA", minStock: "1",
      sellEgp: "100", costEgp: "60", status: "active", compatibleEngineIds: [],
    } as never);
    const link = createEngineCompatibility({ engineId: "eng-001", sparePartId: part.id, evidenceType: "manufacturer_catalog", evidenceRef: "cat-1", evidenceNotes: "", serialRangeNote: "" });
    assertOneRow(rowsFrom(() => rejectEngineCompatibility(link.id)), "engine-compatibility", "reject");
  });

  it("setStocktakingLineReviewNote", () => {
    const s = createStocktakingSession({ warehouseId: c.wh, kind: "periodic", scopeMode: "ledger_all" } as never);
    const line = s.lines[0]!;
    for (const l of s.lines) setStocktakingLineCount(s.id, l.id, 100);
    submitStocktakingSession(s.id);
    assertOneRow(rowsFrom(() => setStocktakingLineReviewNote(s.id, line.id, "checked twice")), "stocktaking", "review-note");
  });

  it("warehouses: every path logs once (create, update, status, delete)", () => {
    let id = "";
    assertOneRow(rowsFrom(() => { id = createWarehouse(WH_FORM).id; }), "warehouse", "create");
    assertOneRow(rowsFrom(() => updateWarehouse(id, { ...(WH_FORM as object), nameEn: "F16 WH 2" } as never)), "warehouse", "update");
    assertOneRow(rowsFrom(() => setWarehouseStatus(id, "inactive")), "warehouse", "status");
    assert.equal(rowsFrom(() => setWarehouseStatus(id, "inactive")).length, 0, "no row when nothing changed");
    assertOneRow(rowsFrom(() => deleteWarehouse(id)), "warehouse", "delete");
  });
});
