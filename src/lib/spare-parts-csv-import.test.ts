import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  commitSpareCsvPreview,
  getSpareCsvTemplate,
  previewSpareCsv,
  validateSpareCsvFile,
  type SpareCsvContext,
} from "@/lib/spare-parts-csv-import";
import { EMPTY_SPARE_FORM } from "@/lib/spare-parts/spare-part-validation";
import type { SparePartRecord } from "@/types/catalog";

const existing: SparePartRecord = {
  id: "sp-001",
  itemId: "item-sp-001",
  partNumber: "PN-OLD",
  oemNumber: "",
  manufacturerPartNumber: "",
  manufacturer: "Yanmar",
  countryOfOrigin: "Japan",
  countryCode: "JP",
  partCategory: "filters",
  compatibleEngineIds: ["eng-1"],
  alternativeLinks: [],
  crossReferenceCodes: [],
};

const ctx: SpareCsvContext = {
  parts: [existing],
  itemsById: new Map(),
  toFormValues: (p) => ({
    ...EMPTY_SPARE_FORM,
    itemCode: "ITM-OLD",
    nameEn: "Old",
    nameAr: "قديم",
    partNumber: p.partNumber,
    manufacturer: p.manufacturer,
    countryCode: p.countryCode,
    compatibleEngineIds: [...p.compatibleEngineIds],
  }),
  isItemCodeTaken: (code) => code === "ITM-TAKEN",
  countryLabel: (code) => code,
};

const HEAD =
  "nameEn,nameAr,partNumber,manufacturer,countryCode,partCategory,unitOfMeasure,minStock,sellEgp";

describe("spare-parts-csv-import", () => {
  it("accepts its own template", () => {
    const p = previewSpareCsv(getSpareCsvTemplate(), "en", "skip", ctx);
    assert.equal(p.fileIssue, null);
    assert.equal(p.creates, 1);
    assert.equal(p.rows[0]!.values.itemCode, "");
  });

  it("rejects bad files and missing columns", () => {
    assert.equal(validateSpareCsvFile({ name: "a.xlsx", size: 10 })?.code, "file-type");
    const p = previewSpareCsv("nameEn,partNumber\nA,B", "en", "skip", ctx);
    assert.equal(p.fileIssue?.code, "missing-columns");
  });

  it("matches columns by header name and reports row errors without aborting", () => {
    const csv = [
      HEAD,
      "Filter,فلتر,PN-1,Yanmar,JP,filters,EA,2,100",
      "Bad,سيء,PN-2,Yanmar,JP,wheels,EA,2,100",
      "Dup,مكرر,PN-1,Yanmar,JP,filters,EA,2,100",
      "No min,بلا,PN-3,Yanmar,JP,fuel,EA,-1,100",
    ].join("\n");
    const p = previewSpareCsv(csv, "en", "skip", ctx);
    assert.equal(p.totalRows, 4);
    assert.equal(p.creates, 1);
    assert.equal(p.errors, 3);
    assert.equal(p.rows[1]!.issues[0]!.code, "invalid-category");
    assert.equal(p.rows[2]!.issues[0]!.code, "duplicate-in-file");
    assert.deepEqual(p.rows[3]!.issues[0], { code: "validation", fields: ["minStock"] });
  });

  it("follows the chosen duplicate policy and keeps links on update", () => {
    const csv = `${HEAD}\nNew name,اسم,pn-old,Yanmar,JP,fuel,EA,3,200`;
    assert.equal(previewSpareCsv(csv, "en", "skip", ctx).skips, 1);
    assert.equal(previewSpareCsv(csv, "en", "reject", ctx).errors, 1);
    const upd = previewSpareCsv(csv, "en", "update", ctx);
    assert.equal(upd.updates, 1);
    assert.equal(upd.rows[0]!.values.nameEn, "New name");
    assert.equal(upd.rows[0]!.values.partCategory, "fuel");
    assert.deepEqual(upd.rows[0]!.values.compatibleEngineIds, ["eng-1"]);
  });

  it("commits only valid rows through the store writers", () => {
    const csv = [
      HEAD,
      "Filter,فلتر,PN-1,Yanmar,JP,filters,EA,2,100",
      "Bad,سيء,PN-2,Yanmar,JP,wheels,EA,2,100",
      "Old,قديم,PN-OLD,Yanmar,JP,filters,EA,2,100",
    ].join("\n");
    const created: string[] = [];
    const updated: string[] = [];
    const r = commitSpareCsvPreview(previewSpareCsv(csv, "en", "update", ctx), {
      create: (v) => created.push(v.partNumber),
      update: (id) => {
        updated.push(id);
        return true;
      },
    });
    assert.deepEqual(r, { created: 1, updated: 1, skipped: 0, failed: 1 });
    assert.deepEqual(created, ["PN-1"]);
    assert.deepEqual(updated, ["sp-001"]);
  });
});
