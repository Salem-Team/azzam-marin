/** AM-25 — catalog CSV import maps by header, updates only filled columns, rejects unknown enums. */
import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  CATALOG_CSV_HEADERS,
  commitCatalogCsvPreview,
  getCatalogCsvTemplate,
  previewCatalogCsv,
} from "@/lib/catalog-excel-import";
import {
  __resetItemsStoreForTests,
  getItemByCode,
  itemToFormValues,
  listItems,
  updateItem,
} from "@/lib/items-store";

function csv(headers: readonly string[], rows: Array<Record<string, string>>): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h] ?? "")).join(","))].join("\n");
}

const BASE: Record<string, string> = {
  itemCode: "ITM-MAP-1",
  nameEn: "Map Part",
  nameAr: "قطعة",
  manufacturer: "TestCo",
  countryCode: "EG",
  unitOfMeasure: "PCS",
  minStock: "2",
  costUsd: "12",
  costEgp: "",
  sellUsd: "99",
  sellEgp: "900",
  status: "active",
  partNumber: "PN-MAP-1",
  oemNumber: "",
  itemType: "operating_supplies",
  mainCategory: "oils_supplies",
};

describe("catalog import header mapping (AM-25)", () => {
  beforeEach(() => {
    globalThis.localStorage.clear();
    __resetItemsStoreForTests([]);
  });

  it("reordered columns land in the right fields", () => {
    const headers = [...CATALOG_CSV_HEADERS].reverse();
    const p = previewCatalogCsv(csv(headers, [BASE]), "en", "reject", listItems);
    assert.equal(p.creates, 1, JSON.stringify(p.issues));
    commitCatalogCsvPreview(p);
    const item = getItemByCode("ITM-MAP-1")!;
    assert.equal(item.costUsd, 12);
    assert.equal(item.sellUsd, 99);
    assert.equal(item.nameEn, "Map Part");
  });

  it("extra leading columns (like the app's own export) are ignored", () => {
    const headers = ["id", "notes", ...CATALOG_CSV_HEADERS];
    const p = previewCatalogCsv(csv(headers, [{ ...BASE, id: "itm-999", notes: "x" }]), "en", "reject", listItems);
    assert.equal(p.creates, 1, JSON.stringify(p.issues));
    assert.equal(p.rows[0]!.itemCode, "ITM-MAP-1");
  });

  it("update keeps fields the file leaves blank or does not carry", () => {
    commitCatalogCsvPreview(previewCatalogCsv(csv(CATALOG_CSV_HEADERS, [BASE]), "en", "reject", listItems));
    const item = getItemByCode("ITM-MAP-1")!;
    updateItem(item.id, {
      ...itemToFormValues(item),
      descriptionEn: "Keep me",
      barcode: "622000000001",
      targetMarginPct: "45",
    });
    const sparse = { itemCode: "ITM-MAP-1", sellEgp: "950" };
    const p = previewCatalogCsv(csv(CATALOG_CSV_HEADERS, [sparse]), "en", "update", listItems);
    assert.equal(p.updates, 1, JSON.stringify(p.issues));
    commitCatalogCsvPreview(p);
    const after = getItemByCode("ITM-MAP-1")!;
    assert.equal(after.sellEgp, 950);
    assert.equal(after.descriptionEn, "Keep me");
    assert.equal(after.barcode, "622000000001");
    assert.equal(after.targetMarginPct, 45);
    assert.equal(after.itemType, "operating_supplies");
    assert.equal(after.nameEn, "Map Part");
    assert.equal(after.costUsd, 12);
  });

  it("unknown status / itemType / category values are rejected, not defaulted", () => {
    const rows = [
      { ...BASE, itemCode: "ITM-A", status: "ACTIVEX" },
      { ...BASE, itemCode: "ITM-B", itemType: "bogus" },
      { ...BASE, itemCode: "ITM-C", mainCategory: "nope" },
    ];
    const p = previewCatalogCsv(csv(CATALOG_CSV_HEADERS, rows), "en", "reject", listItems);
    assert.equal(p.rejects, 3);
    assert.equal(p.creates, 0);
    assert.ok(p.issues.some((i) => i.message.startsWith("status:")));
    assert.ok(p.issues.some((i) => i.message.startsWith("itemType:")));
    assert.ok(p.issues.some((i) => i.message.startsWith("mainCategory:")));
  });

  it("template still imports", () => {
    const p = previewCatalogCsv(getCatalogCsvTemplate(), "en", "reject", listItems);
    assert.equal(p.creates, 1, JSON.stringify(p.issues));
  });
});
