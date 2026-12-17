/**
 * TA2-XIE-02 / TA2-XIE-03-02 — Spare parts CSV import (browser-local).
 *
 * template → parse → validate → preview (creates / updates / skips / errors)
 * → explicit confirm → commit through the spare-parts store, so every row
 * gets the same validation, duplicate guards and activity log as the form.
 *
 * Columns are matched by header name (order-free). Duplicate handling is an
 * explicit user choice (DEC-TA2-XIE-DUP): skip | update | reject.
 * Scale: ~5,000 rows in one browser session (TA2-XIE-02-03); concurrent
 * multi-user import needs a server path (CR-SCALE-01).
 */

import { parseCsvText } from "@/lib/cross-reference-csv";
import { logClientActivity } from "@/lib/log-client-activity";
import { PART_CATEGORIES } from "@/lib/spare-parts/spare-part-persist";
import {
  EMPTY_SPARE_FORM,
  hasSpareFieldErrors,
  parseCrossRefCodes,
  validateSparePartForm,
} from "@/lib/spare-parts/spare-part-validation";
import type {
  CatalogItem,
  ItemStatusId,
  PartCategoryId,
  SparePartFormValues,
  SparePartRecord,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";

export const SPARE_IMPORT_MAX_ROWS = 5000;
const MAX_CSV_BYTES = 4 * 1024 * 1024;

/** Required columns (identity + classification + catalog). */
export const SPARE_CSV_REQUIRED = [
  "partNumber",
  "nameEn",
  "nameAr",
  "manufacturer",
  "countryCode",
  "partCategory",
  "unitOfMeasure",
  "minStock",
] as const;

export const SPARE_CSV_HEADERS = [
  "partNumber",
  "itemCode",
  "nameEn",
  "nameAr",
  "oemNumber",
  "manufacturerPartNumber",
  "manufacturer",
  "countryCode",
  "partCategory",
  "relatedEngineType",
  "unitOfMeasure",
  "minStock",
  "costEgp",
  "sellEgp",
  "status",
  "crossReferenceCodes",
] as const;

export type SpareCsvHeader = (typeof SPARE_CSV_HEADERS)[number];
export type SpareDuplicatePolicy = "skip" | "update" | "reject";
export type SpareCsvAction = "create" | "update" | "skip" | "error";

export type SpareCsvIssueCode =
  | "file-type"
  | "file-size"
  | "empty"
  | "missing-columns"
  | "row-limit"
  | "duplicate-in-file"
  | "duplicate-existing"
  | "invalid-category"
  | "invalid-status"
  | "validation";

export interface SpareCsvPreviewRow {
  line: number;
  action: SpareCsvAction;
  partNumber: string;
  nameEn: string;
  nameAr: string;
  /** Existing part id when the row targets one (update / skip / reject). */
  existingPartId: string | null;
  values: SparePartFormValues;
  issues: { code: SpareCsvIssueCode; fields?: string[] }[];
}

export interface SpareCsvPreview {
  totalRows: number;
  creates: number;
  updates: number;
  skips: number;
  errors: number;
  rows: SpareCsvPreviewRow[];
  /** File-level problems (no rows were evaluated). */
  fileIssue: { code: SpareCsvIssueCode; detail?: string } | null;
}

export function getSpareCsvTemplate(): string {
  const sample = [
    "PN-IMPORT-001",
    "",
    "Fuel filter element",
    "عنصر فلتر وقود",
    "OEM-55001",
    "MPN-55001",
    "Yanmar",
    "JP",
    "fuel",
    "Yanmar 6LY",
    "EA",
    "4",
    "650",
    "980",
    "active",
    "ALT:FF-55001; XREF:YF-55",
  ];
  return `${SPARE_CSV_HEADERS.join(",")}\n${sample.map(cell).join(",")}\n`;
}

export function validateSpareCsvFile(file: {
  name: string;
  size: number;
}): SpareCsvPreview["fileIssue"] {
  if (!/\.csv$/i.test(file.name)) return { code: "file-type" };
  if (file.size <= 0) return { code: "empty" };
  if (file.size > MAX_CSV_BYTES) return { code: "file-size" };
  return null;
}

const STATUSES: readonly ItemStatusId[] = ["active", "inactive", "discontinued"];

function emptyPreview(fileIssue: SpareCsvPreview["fileIssue"]): SpareCsvPreview {
  return { totalRows: 0, creates: 0, updates: 0, skips: 0, errors: 0, rows: [], fileIssue };
}

export interface SpareCsvContext {
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  /** Existing form values for an update merge. */
  toFormValues: (part: SparePartRecord, item: CatalogItem | undefined) => SparePartFormValues;
  /** True when an item code is held by another record. */
  isItemCodeTaken: (code: string, exceptItemId?: string) => boolean;
  countryLabel: (code: string) => string;
}

export function previewSpareCsv(
  text: string,
  locale: Locale,
  policy: SpareDuplicatePolicy,
  ctx: SpareCsvContext,
): SpareCsvPreview {
  const matrix = parseCsvText(text).filter((r) => r.some((c) => c.trim()));
  if (matrix.length < 2) return emptyPreview({ code: "empty" });

  const header = matrix[0]!.map((h) => h.trim().replace(/^﻿/, ""));
  const missing = SPARE_CSV_REQUIRED.filter((h) => !header.includes(h));
  if (missing.length) {
    return emptyPreview({ code: "missing-columns", detail: missing.join(", ") });
  }
  const dataRows = matrix.slice(1);
  if (dataRows.length > SPARE_IMPORT_MAX_ROWS) {
    return emptyPreview({ code: "row-limit", detail: String(SPARE_IMPORT_MAX_ROWS) });
  }

  const index = new Map(header.map((h, i) => [h, i] as const));
  const get = (cells: string[], key: SpareCsvHeader) => {
    const i = index.get(key);
    return i == null ? "" : (cells[i] ?? "").trim();
  };

  const existingByPn = new Map(
    ctx.parts.map((p) => [p.partNumber.trim().toUpperCase(), p] as const),
  );
  const seen = new Set<string>();
  const rows: SpareCsvPreviewRow[] = [];

  dataRows.forEach((cells, i) => {
    const line = i + 2;
    const pn = get(cells, "partNumber");
    const key = pn.toUpperCase();
    const existing = pn ? existingByPn.get(key) : undefined;
    const issues: SpareCsvPreviewRow["issues"] = [];

    const rawCategory = get(cells, "partCategory").toLowerCase();
    const category = (PART_CATEGORIES as readonly string[]).includes(rawCategory)
      ? (rawCategory as PartCategoryId)
      : null;
    if (!category) issues.push({ code: "invalid-category" });

    const rawStatus = get(cells, "status").toLowerCase() || "active";
    const status = (STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as ItemStatusId)
      : null;
    if (!status) issues.push({ code: "invalid-status" });

    const countryCode = get(cells, "countryCode").toUpperCase();
    const overrides: Partial<SparePartFormValues> = {
      partNumber: pn,
      nameEn: get(cells, "nameEn"),
      nameAr: get(cells, "nameAr"),
      oemNumber: get(cells, "oemNumber"),
      manufacturerPartNumber: get(cells, "manufacturerPartNumber"),
      manufacturer: get(cells, "manufacturer"),
      countryCode,
      countryOfOrigin: countryCode ? ctx.countryLabel(countryCode) : "",
      partCategory: category ?? "other",
      relatedEngineType: get(cells, "relatedEngineType"),
      unitOfMeasure: get(cells, "unitOfMeasure").toUpperCase(),
      minStock: get(cells, "minStock"),
      costEgp: get(cells, "costEgp"),
      sellEgp: get(cells, "sellEgp"),
      status: status ?? "active",
      crossReferenceCodes: parseCrossRefCodes(get(cells, "crossReferenceCodes")).join(", "),
    };
    const itemCode = get(cells, "itemCode");

    let action: SpareCsvAction = "create";
    let values: SparePartFormValues;
    if (pn && seen.has(key)) {
      issues.push({ code: "duplicate-in-file" });
    }
    if (existing) {
      const base = ctx.toFormValues(existing, ctx.itemsById.get(existing.itemId));
      if (policy === "update") {
        action = "update";
        // Keep links (engines / alternatives / typed refs) on update.
        values = {
          ...base,
          ...overrides,
          itemCode: itemCode || base.itemCode,
          crossReferenceCodes: overrides.crossReferenceCodes || base.crossReferenceCodes,
        };
      } else {
        action = policy === "skip" ? "skip" : "error";
        if (policy === "reject") issues.push({ code: "duplicate-existing" });
        values = { ...base };
      }
    } else {
      values = {
        ...EMPTY_SPARE_FORM,
        ...overrides,
        // A placeholder passes the code rule; the store assigns the real code.
        itemCode: itemCode || "ITM-AUTO",
        typedReferences: [],
        compatibleEngineIds: [],
        alternativeLinks: [],
      };
    }

    if (action === "create" || action === "update") {
      const duplicateCode =
        Boolean(itemCode) &&
        ctx.isItemCodeTaken(itemCode, existing ? existing.itemId : undefined);
      const errors = validateSparePartForm(values, locale, "all", { duplicateCode });
      if (hasSpareFieldErrors(errors)) {
        issues.push({ code: "validation", fields: Object.keys(errors) });
      }
      if (action === "create" && !itemCode) values = { ...values, itemCode: "" };
    }

    if (pn) seen.add(key);
    if (issues.length > 0) action = "error";

    rows.push({
      line,
      action,
      partNumber: pn,
      nameEn: overrides.nameEn ?? "",
      nameAr: overrides.nameAr ?? "",
      existingPartId: existing?.id ?? null,
      values,
      issues,
    });
  });

  return {
    totalRows: rows.length,
    creates: rows.filter((r) => r.action === "create").length,
    updates: rows.filter((r) => r.action === "update").length,
    skips: rows.filter((r) => r.action === "skip").length,
    errors: rows.filter((r) => r.action === "error").length,
    rows,
    fileIssue: null,
  };
}

export interface SpareCsvCommitResult {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
}

/**
 * Apply a preview. Rows with errors are never written. Each row goes through
 * the store (same guards as the form); a row the store rejects counts as failed.
 */
export function commitSpareCsvPreview(
  preview: SpareCsvPreview,
  writers: {
    create: (values: SparePartFormValues) => unknown;
    update: (id: string, values: SparePartFormValues) => unknown;
  },
): SpareCsvCommitResult {
  const result: SpareCsvCommitResult = { created: 0, updated: 0, skipped: 0, failed: 0 };
  for (const row of preview.rows) {
    if (row.action === "skip") {
      result.skipped += 1;
      continue;
    }
    if (row.action === "error") {
      result.failed += 1;
      continue;
    }
    try {
      if (row.action === "create") {
        writers.create(row.values);
        result.created += 1;
      } else if (row.existingPartId) {
        const ok = writers.update(row.existingPartId, row.values);
        if (ok) result.updated += 1;
        else result.failed += 1;
      }
    } catch {
      result.failed += 1;
    }
  }
  logClientActivity({
    entityType: "spare_part",
    entityId: "import",
    action: "import",
    summaryEn: `Spare parts CSV import: ${result.created} created, ${result.updated} updated, ${result.skipped} skipped, ${result.failed} failed`,
    summaryAr: `استيراد قطع غيار CSV: ${result.created} جديدة، ${result.updated} محدّثة، ${result.skipped} متخطاة، ${result.failed} مرفوضة`,
  });
  return result;
}

function cell(value: string): string {
  return /[",\n;]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}
