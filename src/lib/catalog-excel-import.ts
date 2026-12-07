/**
 * TA2-XIE-* Catalog CSV import (items). CSV first (DEC-TA2-XIE-FMT).
 * Duplicate policy explicit: skip | update | reject (DEC-TA2-XIE-DUP).
 */

import { parseCsvText } from "@/lib/cross-reference-csv";
import {
  createItem,
  getItemByCode,
  itemToFormValues,
  updateItem,
} from "@/lib/items-store";
import type { CatalogItem } from "@/types/catalog";
import { validateItemForm } from "@/lib/items/item-validation";
import { logClientActivity } from "@/lib/log-client-activity";
import type { ItemFormValues, ItemStatusId, ItemTypeId } from "@/types/catalog";
import type { Locale } from "@/types/i18n";

/** ~5k rows documented use case — browser scale; multi-user → CR-SCALE-01 */
export const CATALOG_IMPORT_MAX_ROWS = 5000;
const MAX_CSV_BYTES = 4 * 1024 * 1024;

export const CATALOG_CSV_HEADERS = [
  "itemCode",
  "nameEn",
  "nameAr",
  "manufacturer",
  "countryCode",
  "unitOfMeasure",
  "minStock",
  "costUsd",
  "costEgp",
  "sellUsd",
  "sellEgp",
  "status",
  "partNumber",
  "oemNumber",
  "itemType",
  "mainCategory",
] as const;

export type CatalogCsvHeader = (typeof CATALOG_CSV_HEADERS)[number];
export type CatalogDuplicatePolicy = "skip" | "update" | "reject";

export type CatalogCsvIssueCode =
  | "invalid-header"
  | "empty-row"
  | "missing-code"
  | "duplicate-in-file"
  | "duplicate-existing"
  | "validation"
  | "row-limit";

export interface CatalogCsvIssue {
  line: number;
  code: CatalogCsvIssueCode;
  message: string;
}

export interface CatalogCsvPreviewRow {
  line: number;
  action: "create" | "update" | "skip" | "reject";
  itemCode: string;
  nameEn: string;
  values: ItemFormValues;
  issues: CatalogCsvIssue[];
}

export interface CatalogCsvPreview {
  totalRows: number;
  creates: number;
  updates: number;
  skips: number;
  rejects: number;
  rows: CatalogCsvPreviewRow[];
  issues: CatalogCsvIssue[];
}

function normalizeHeader(h: string): string {
  return h.trim().replace(/^\uFEFF/, "");
}

function rowCells(
  headers: readonly string[],
  cells: string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < headers.length; i++) {
    out[headers[i]!] = cells[i]?.trim() ?? "";
  }
  return out;
}

export function getCatalogCsvTemplate(): string {
  const header = CATALOG_CSV_HEADERS.join(",");
  const sample = [
    "ITM-IMPORT-001",
    "Sample Lube Oil",
    "زيت عينة",
    "Yanmar",
    "JP",
    "PCS",
    "5",
    "12.5",
    "",
    "18",
    "900",
    "active",
    "PN-IMPORT-001",
    "OEM-001",
    "operating_supplies",
    "oils_supplies",
  ].join(",");
  return `${header}\n${sample}\n`;
}

export function validateCatalogCsvFileMeta(file: {
  name: string;
  size: number;
}): CatalogCsvIssue | null {
  if (!/\.csv$/i.test(file.name)) {
    return {
      line: 0,
      code: "invalid-header",
      message: "File must use a .csv extension.",
    };
  }
  if (file.size <= 0) {
    return { line: 0, code: "empty-row", message: "CSV file is empty." };
  }
  if (file.size > MAX_CSV_BYTES) {
    return {
      line: 0,
      code: "invalid-header",
      message: `CSV exceeds ${MAX_CSV_BYTES} bytes.`,
    };
  }
  return null;
}

function parseStatus(raw: string): ItemStatusId {
  const v = raw.trim().toLowerCase();
  if (v === "inactive" || v === "discontinued") return v;
  return "active";
}

function parseItemType(raw: string): ItemTypeId {
  const v = raw.trim().toLowerCase();
  const allowed: ItemTypeId[] = [
    "operating_supplies",
    "raw_materials",
    "other_materials",
    "spare_part",
    "marine_engine",
    "uncategorized",
  ];
  if (allowed.includes(v as ItemTypeId)) return v as ItemTypeId;
  return "uncategorized";
}

function cellsToForm(cells: Record<string, string>): ItemFormValues {
  return {
    itemCode: cells.itemCode ?? "",
    nameEn: cells.nameEn ?? "",
    nameAr: cells.nameAr ?? "",
    descriptionEn: "",
    descriptionAr: "",
    itemType: parseItemType(cells.itemType ?? ""),
    mainCategory: (cells.mainCategory?.trim() || "uncategorized") as ItemFormValues["mainCategory"],
    subCategoryEn: "",
    subCategoryAr: "",
    manufacturer: cells.manufacturer ?? "",
    countryCode: cells.countryCode ?? "",
    countryOfOrigin: "",
    oemNumber: cells.oemNumber ?? "",
    partNumber: cells.partNumber ?? "",
    relatedEngineType: "",
    unitOfMeasure: cells.unitOfMeasure?.trim() || "PCS",
    barcode: "",
    serialTracked: false,
    minStock: cells.minStock ?? "0",
    costUsd: cells.costUsd ?? "",
    costEgp: cells.costEgp ?? "",
    sellUsd: cells.sellUsd ?? "",
    sellEgp: cells.sellEgp ?? "",
    targetMarginPct: "",
    exchangeRate: "",
    exchangeRateSource: "system",
    excludeFromFxReprice: false,
    status: parseStatus(cells.status ?? ""),
  };
}

export function previewCatalogCsv(
  text: string,
  locale: Locale,
  duplicatePolicy: CatalogDuplicatePolicy,
  listExisting: () => readonly CatalogItem[] = () => [],
): CatalogCsvPreview {
  const matrix = parseCsvText(text);
  if (matrix.length === 0) {
    return {
      totalRows: 0,
      creates: 0,
      updates: 0,
      skips: 0,
      rejects: 0,
      rows: [],
      issues: [{ line: 0, code: "empty-row", message: "No rows." }],
    };
  }
  const headerRow = matrix[0]!.map(normalizeHeader);
  const missing = CATALOG_CSV_HEADERS.filter((h) => !headerRow.includes(h));
  if (missing.length > 0) {
    return {
      totalRows: 0,
      creates: 0,
      updates: 0,
      skips: 0,
      rejects: 0,
      rows: [],
      issues: [
        {
          line: 1,
          code: "invalid-header",
          message: `Missing columns: ${missing.join(", ")}`,
        },
      ],
    };
  }

  const codeIndex = new Map<string, number>();
  const existingByCode = new Map<string, CatalogItem>();
  for (const item of listExisting()) {
    existingByCode.set(item.itemCode.trim().toUpperCase(), item);
  }

  const rows: CatalogCsvPreviewRow[] = [];
  const issues: CatalogCsvIssue[] = [];
  let dataRows = 0;

  for (let i = 1; i < matrix.length; i++) {
    const line = i + 1;
    const cells = rowCells(CATALOG_CSV_HEADERS, matrix[i] ?? []);
    const allEmpty = CATALOG_CSV_HEADERS.every((h) => !cells[h]?.trim());
    if (allEmpty) continue;
    dataRows += 1;
    if (dataRows > CATALOG_IMPORT_MAX_ROWS) {
      issues.push({
        line,
        code: "row-limit",
        message: `Exceeds ${CATALOG_IMPORT_MAX_ROWS} row limit.`,
      });
      continue;
    }

    const code = cells.itemCode?.trim() ?? "";
    if (!code) {
      issues.push({ line, code: "missing-code", message: "itemCode required." });
      rows.push({
        line,
        action: "reject",
        itemCode: "",
        nameEn: cells.nameEn ?? "",
        values: cellsToForm(cells),
        issues: [{ line, code: "missing-code", message: "itemCode required." }],
      });
      continue;
    }

    const codeKey = code.toUpperCase();
    if (codeIndex.has(codeKey)) {
      const dupIssue: CatalogCsvIssue = {
        line,
        code: "duplicate-in-file",
        message: `Duplicate itemCode in file (first at line ${codeIndex.get(codeKey)}).`,
      };
      issues.push(dupIssue);
      rows.push({
        line,
        action: "reject",
        itemCode: code,
        nameEn: cells.nameEn ?? "",
        values: cellsToForm(cells),
        issues: [dupIssue],
      });
      continue;
    }
    codeIndex.set(codeKey, line);

    const values = cellsToForm(cells);
    const existing = existingByCode.get(codeKey);
    const fieldErrors = validateItemForm(values, locale, "all", {
      duplicateCode: false,
    });
    const rowIssues: CatalogCsvIssue[] = Object.entries(fieldErrors).map(
      ([field, message]) => ({
        line,
        code: "validation",
        message: `${field}: ${message}`,
      }),
    );

    let action: CatalogCsvPreviewRow["action"] = "create";
    if (existing) {
      if (duplicatePolicy === "reject") {
        action = "reject";
        const dup: CatalogCsvIssue = {
          line,
          code: "duplicate-existing",
          message: `Item ${code} already exists.`,
        };
        rowIssues.push(dup);
        issues.push(dup);
      } else if (duplicatePolicy === "skip") {
        action = "skip";
      } else {
        action = "update";
      }
    }

    if (rowIssues.length > 0 && action !== "skip") {
      action = "reject";
    }

    rows.push({
      line,
      action,
      itemCode: code,
      nameEn: values.nameEn,
      values,
      issues: rowIssues,
    });
    issues.push(...rowIssues);
  }

  const creates = rows.filter((r) => r.action === "create").length;
  const updates = rows.filter((r) => r.action === "update").length;
  const skips = rows.filter((r) => r.action === "skip").length;
  const rejects = rows.filter((r) => r.action === "reject").length;

  return {
    totalRows: dataRows,
    creates,
    updates,
    skips,
    rejects,
    rows,
    issues,
  };
}

export interface CatalogCsvCommitResult {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: CatalogCsvIssue[];
}

export function commitCatalogCsvPreview(
  preview: CatalogCsvPreview,
): CatalogCsvCommitResult {
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  const errors: CatalogCsvIssue[] = [];

  for (const row of preview.rows) {
    if (row.action === "skip") {
      skipped += 1;
      continue;
    }
    if (row.action === "reject") {
      failed += 1;
      continue;
    }
    try {
      if (row.action === "create") {
        createItem(row.values);
        created += 1;
      } else if (row.action === "update") {
        const existing = getItemByCode(row.itemCode);
        if (!existing) {
          failed += 1;
          errors.push({
            line: row.line,
            code: "duplicate-existing",
            message: `Item ${row.itemCode} no longer exists.`,
          });
          continue;
        }
        const merged: ItemFormValues = {
          ...itemToFormValues(existing),
          ...row.values,
          itemCode: row.itemCode,
        };
        updateItem(existing.id, merged);
        updated += 1;
      }
    } catch (err) {
      failed += 1;
      errors.push({
        line: row.line,
        code: "validation",
        message: err instanceof Error ? err.message : "commit-failed",
      });
    }
  }

  if (created + updated > 0) {
    logClientActivity({
      entityType: "item",
      entityId: "catalog-import-batch",
      action: "import",
      summaryEn: `Catalog CSV import: ${created} created, ${updated} updated, ${skipped} skipped.`,
      summaryAr: `استيراد CSV للأصناف: ${created} جديد، ${updated} محدّث، ${skipped} متخطى.`,
    });
  }

  return { created, updated, skipped, failed, errors };
}