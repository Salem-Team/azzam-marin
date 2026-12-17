/**
 * Low-stock hub projections (Annex 01 §5 — "تقرير الأصناف منخفضة المخزون").
 *
 * Pure: builds on `buildLowStockReport` (warehouse balances + company rows for
 * items with no balance) and adds severity, reorder estimate and period
 * consumption. Browser-local ledger only — not a server report.
 */

import { buildLowStockReport, type LowStockReportRow } from "@/lib/inventory-reports";
import { signedQtyFromMovement } from "@/lib/inventory-overview";
import type { StockMovement } from "@/lib/inventory-stock-store";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";

export type LowStockSeverity = "out" | "critical" | "low";

export interface LowStockHubRow extends LowStockReportRow {
  severity: LowStockSeverity;
  /** qty ÷ minStock (0 when min is 0). */
  coverage: number;
  itemType: string | null;
  imageSrc: string | null;
  partNumber: string;
  unitCostUsd: number | null;
  /** deficit × unit cost; null when the item has no positive cost. */
  reorderValueUsd: number | null;
  /** Units leaving this warehouse (or company-wide for unassigned rows) in the period. */
  periodOutbound: number;
  /** Days the current qty lasts at the period's outbound rate; null when no outbound. */
  daysOfCover: number | null;
  lastMovementAt: string | null;
}

export interface LowStockWarehouseSlice {
  warehouseId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  lines: number;
  out: number;
  critical: number;
  low: number;
  deficit: number;
}

export interface LowStockHubReport {
  rows: LowStockHubRow[];
  totals: {
    lines: number;
    items: number;
    out: number;
    critical: number;
    low: number;
    warehouses: number;
    deficit: number;
    reorderValueUsd: number;
    unpricedLines: number;
    activeMinItems: number;
  };
  byWarehouse: LowStockWarehouseSlice[];
  top: LowStockHubRow[];
}

export function lowStockSeverity(qty: number, minStock: number): LowStockSeverity {
  if (qty <= 0) return "out";
  if (minStock > 0 && qty < minStock * 0.5) return "critical";
  return "low";
}

function positive(v: number | null | undefined): number | null {
  return v != null && Number.isFinite(v) && v > 0 ? v : null;
}

function dayCount(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000) + 1);
}

export function buildLowStockHub(input: {
  balances: readonly WarehouseStockBalance[];
  warehouses: readonly WarehouseRecord[];
  items: readonly CatalogItem[];
  movements: readonly StockMovement[];
  period: { from: string; to: string };
}): LowStockHubReport {
  const { balances, warehouses, items, movements, period } = input;
  const base = buildLowStockReport(balances, warehouses, items);
  const itemsById = new Map(items.map((i) => [i.id, i] as const));
  const days = dayCount(period.from, period.to);

  // Outbound per (warehouse,item) and per item, plus last movement.
  const outByLine = new Map<string, number>();
  const outByItem = new Map<string, number>();
  const lastByLine = new Map<string, string>();
  const lastByItem = new Map<string, string>();
  for (const m of movements) {
    const lineKey = `${m.warehouseId}|${m.itemId}`;
    if (!lastByLine.has(lineKey) || m.createdAt > lastByLine.get(lineKey)!) lastByLine.set(lineKey, m.createdAt);
    if (!lastByItem.has(m.itemId) || m.createdAt > lastByItem.get(m.itemId)!) lastByItem.set(m.itemId, m.createdAt);
    const day = m.createdAt.slice(0, 10);
    if (day < period.from || day > period.to) continue;
    const signed = signedQtyFromMovement(m);
    if (signed >= 0) continue;
    outByLine.set(lineKey, (outByLine.get(lineKey) ?? 0) - signed);
    // Company consumption excludes internal transfers.
    if (m.type !== "transfer_out") outByItem.set(m.itemId, (outByItem.get(m.itemId) ?? 0) - signed);
  }

  const rows: LowStockHubRow[] = base.map((r) => {
    const item = itemsById.get(r.itemId);
    const unit = positive(item?.costUsd);
    const lineKey = `${r.warehouseId}|${r.itemId}`;
    const outbound = r.warehouseId ? (outByLine.get(lineKey) ?? 0) : (outByItem.get(r.itemId) ?? 0);
    const rate = outbound / days;
    return {
      ...r,
      severity: lowStockSeverity(r.qty, r.minStock),
      coverage: r.minStock > 0 ? Math.max(0, r.qty) / r.minStock : 0,
      itemType: item?.itemType ?? null,
      imageSrc: item?.imageSrc ?? null,
      partNumber: (item?.partNumber ?? "").trim() || (item?.oemNumber ?? "").trim() || r.itemCode,
      unitCostUsd: unit,
      reorderValueUsd: unit != null ? unit * r.deficit : null,
      periodOutbound: outbound,
      daysOfCover: rate > 0 ? Math.max(0, r.qty) / rate : null,
      lastMovementAt: (r.warehouseId ? lastByLine.get(lineKey) : lastByItem.get(r.itemId)) ?? null,
    };
  });

  const sevRank: Record<LowStockSeverity, number> = { out: 0, critical: 1, low: 2 };
  rows.sort(
    (a, b) => sevRank[a.severity] - sevRank[b.severity] || a.coverage - b.coverage || b.deficit - a.deficit || a.itemCode.localeCompare(b.itemCode),
  );

  const byWh = new Map<string, LowStockWarehouseSlice>();
  for (const r of rows) {
    const key = r.warehouseId || "";
    let slice = byWh.get(key);
    if (!slice) {
      slice = {
        warehouseId: key,
        code: r.warehouseCode,
        nameEn: r.warehouseNameEn,
        nameAr: r.warehouseNameAr,
        lines: 0,
        out: 0,
        critical: 0,
        low: 0,
        deficit: 0,
      };
      byWh.set(key, slice);
    }
    slice.lines += 1;
    slice[r.severity] += 1;
    slice.deficit += r.deficit;
  }

  const totals = {
    lines: rows.length,
    items: new Set(rows.map((r) => r.itemId)).size,
    out: rows.filter((r) => r.severity === "out").length,
    critical: rows.filter((r) => r.severity === "critical").length,
    low: rows.filter((r) => r.severity === "low").length,
    warehouses: [...byWh.keys()].filter(Boolean).length,
    deficit: rows.reduce((s, r) => s + r.deficit, 0),
    reorderValueUsd: rows.reduce((s, r) => s + (r.reorderValueUsd ?? 0), 0),
    unpricedLines: rows.filter((r) => r.reorderValueUsd == null && r.deficit > 0).length,
    activeMinItems: items.filter((i) => i.status === "active" && i.minStock > 0).length,
  };

  return {
    rows,
    totals,
    byWarehouse: [...byWh.values()].sort((a, b) => b.deficit - a.deficit || b.lines - a.lines),
    top: [...rows].sort((a, b) => b.deficit - a.deficit || a.coverage - b.coverage).slice(0, 6),
  };
}
