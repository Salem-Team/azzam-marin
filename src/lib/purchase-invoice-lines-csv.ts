/**
 * Purchase invoice lines CSV import (client request 2026-12-17: supplier
 * order of 419 lines). Fills the direct purchase invoice draft only — nothing
 * is saved until the user saves the invoice, so the form keeps every check.
 *
 * Rows match an existing item by item code, part number, OEM or barcode.
 * The invoice allows one line per item, so repeated items merge: quantities
 * add up and the unit price becomes the weighted average (total unchanged).
 * Rows that cannot become a valid line are returned as skipped, never dropped
 * silently.
 */

import { parseCsvText } from "@/lib/cross-reference-csv";
import type { CatalogItem } from "@/types/catalog";

export const PI_LINES_CSV_HEADERS = ["partNumber", "quantity", "unitPrice"] as const;

/** Header aliases, compared lower-case with spaces / punctuation removed. */
const ALIASES: Record<(typeof PI_LINES_CSV_HEADERS)[number], readonly string[]> = {
  partNumber: ["partnumber", "partno", "itemcode", "code", "oemnumber", "oem", "barcode"],
  quantity: ["quantity", "qty"],
  unitPrice: ["unitprice", "price", "exwprice", "exwpriceusd", "unitpriceusd"],
};

export type PiLinesSkipReason = "unknown-part" | "ambiguous-part" | "invalid-qty" | "invalid-price";

export interface PiLineDraft {
  itemId: string;
  quantity: string;
  unitPrice: string;
}

export interface PiLinesImportResult {
  /** Missing required column(s); nothing else is evaluated. */
  missingColumns: string[];
  lines: PiLineDraft[];
  /** CSV rows that became (part of) a line. */
  importedRows: number;
  merged: { partNumber: string; lines: number[] }[];
  skipped: { line: number; partNumber: string; reason: PiLinesSkipReason }[];
}

type MatchItem = Pick<CatalogItem, "id" | "itemCode" | "partNumber" | "oemNumber" | "barcode">;

export function getPurchaseInvoiceLinesCsvTemplate(): string {
  return `${PI_LINES_CSV_HEADERS.join(",")}\n6E7-45560-01,600,4.50\n`;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const key = (s: string | null | undefined) => (s ?? "").trim().toUpperCase();

function parseAmount(raw: string): number {
  const cleaned = raw.trim().replace(/[$,\s]/g, "");
  return cleaned ? Number(cleaned) : Number.NaN;
}

/** Up to 6 decimals, no trailing zeros — keeps qty × price equal to the source total. */
function fmt(n: number): string {
  return String(Math.round(n * 1e6) / 1e6);
}

export function importPurchaseInvoiceLinesCsv(
  text: string,
  items: readonly MatchItem[],
  existing: readonly PiLineDraft[] = [],
): PiLinesImportResult {
  const matrix = parseCsvText(text).filter((r) => r.some((c) => c.trim()));
  const header = (matrix[0] ?? []).map(norm);
  const col = Object.fromEntries(
    PI_LINES_CSV_HEADERS.map((h) => [h, header.findIndex((c) => ALIASES[h].includes(c))]),
  ) as Record<(typeof PI_LINES_CSV_HEADERS)[number], number>;
  const missingColumns = PI_LINES_CSV_HEADERS.filter((h) => col[h] < 0);
  if (missingColumns.length) {
    return { missingColumns, lines: [...existing], importedRows: 0, merged: [], skipped: [] };
  }

  // Identifier → item ids; a code shared by two items is ambiguous.
  const byKey = new Map<string, Set<string>>();
  for (const item of items) {
    for (const k of [item.itemCode, item.partNumber, item.oemNumber, item.barcode].map(key)) {
      if (!k) continue;
      if (!byKey.has(k)) byKey.set(k, new Set());
      byKey.get(k)!.add(item.id);
    }
  }

  // itemId → running qty / amount, insertion order = line order.
  const acc = new Map<string, { qty: number; amount: number; partNumber: string; lines: number[] }>();
  for (const l of existing) {
    if (!l.itemId.trim()) continue;
    const qty = Number(l.quantity) || 0;
    acc.set(l.itemId, { qty, amount: qty * (Number(l.unitPrice) || 0), partNumber: "", lines: [] });
  }

  const skipped: PiLinesImportResult["skipped"] = [];
  let importedRows = 0;
  matrix.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const partNumber = (cells[col.partNumber] ?? "").trim();
    const qty = parseAmount(cells[col.quantity] ?? "");
    const price = parseAmount(cells[col.unitPrice] ?? "");
    const ids = byKey.get(key(partNumber));
    let reason: PiLinesSkipReason | null = null;
    if (!ids) reason = "unknown-part";
    else if (ids.size > 1) reason = "ambiguous-part";
    else if (!Number.isFinite(qty) || qty <= 0) reason = "invalid-qty";
    else if (!Number.isFinite(price) || price <= 0) reason = "invalid-price";
    if (reason) {
      skipped.push({ line, partNumber, reason });
      return;
    }
    const itemId = [...ids!][0]!;
    const row = acc.get(itemId) ?? { qty: 0, amount: 0, partNumber, lines: [] };
    row.qty += qty;
    row.amount += qty * price;
    row.partNumber ||= partNumber;
    row.lines.push(line);
    acc.set(itemId, row);
    importedRows += 1;
  });

  const lines: PiLineDraft[] = [];
  const merged: PiLinesImportResult["merged"] = [];
  for (const [itemId, row] of acc) {
    lines.push({ itemId, quantity: fmt(row.qty), unitPrice: fmt(row.amount / row.qty) });
    const wasExisting = existing.some((l) => l.itemId === itemId);
    if (row.lines.length > 1 || (wasExisting && row.lines.length > 0)) {
      merged.push({ partNumber: row.partNumber, lines: row.lines });
    }
  }
  return { missingColumns: [], lines, importedRows, merged, skipped };
}
