/**
 * Inventory reports overview analytics — frontend-local KPIs + chart series.
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import {
  buildInventoryValueReport,
  buildLowStockReport,
  buildQtyPerItemConsolidated,
  buildSlowMovingReport,
  type InventoryValueRow,
} from "@/lib/inventory-reports";
import type {
  StockMovement,
  StockMovementType,
} from "@/lib/inventory-stock-store";
import type { CatalogItem } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type {
  WarehouseRecord,
  WarehouseStockBalance,
} from "@/types/warehouse";
import { dateTimeFormat } from "@/lib/intl-cache";

export type InventoryTrendGranularity = "daily" | "weekly" | "monthly";

export interface InventoryReportsKpis {
  totalValueUsd: number;
  totalValueEgp: number;
  skuCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  slowMovingCount: number;
  movementCount: number;
  inboundQty: number;
  outboundQty: number;
  unpricedLines: number;
}

export interface InventoryMovementTrendPoint {
  key: string;
  label: string;
  inbound: number;
  outbound: number;
  net: number;
}

export interface InventoryWarehouseValueSlice {
  id: string;
  name: string;
  short: string;
  valueUsd: number;
  valueEgp: number;
}

export interface InventoryStockHealthSlice {
  id: "available" | "low" | "out";
  name: string;
  value: number;
  color: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isoDay(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function parseIsoDay(iso: string): Date {
  const [y, m, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, day ?? 1, 12, 0, 0));
}

function startOfIsoWeekUtc(d: Date): Date {
  const day = d.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const next = new Date(d);
  next.setUTCDate(d.getUTCDate() + mondayOffset);
  return next;
}

function monthKeyFromIso(iso: string): string | null {
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  return m ? `${m[1]}-${m[2]}` : null;
}

const MONTH_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTH_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export function pickInventoryTrendGranularity(
  period: DateRangeValue,
): InventoryTrendGranularity {
  const ms = period.end.getTime() - period.start.getTime();
  const days = Math.max(1, Math.round(ms / 86_400_000) + 1);
  if (days <= 21) return "daily";
  if (days <= 92) return "weekly";
  return "monthly";
}

function formatDayLabel(iso: string, locale: Locale): string {
  const d = parseIsoDay(iso);
  return dateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    month: "short",
    day: "numeric",
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(d);
}

function formatWeekLabel(weekStartIso: string, locale: Locale): string {
  const prefix = locale === "ar" ? "أ" : "W";
  return `${prefix} ${formatDayLabel(weekStartIso, locale)}`;
}

function formatMonthLabel(key: string, locale: Locale): string {
  const [, mm] = key.split("-");
  const idx = Math.max(0, Number(mm) - 1);
  return (locale === "ar" ? MONTH_AR : MONTH_EN)[idx] ?? key;
}

function bucketKey(
  isoDate: string,
  granularity: InventoryTrendGranularity,
): string | null {
  const day = isoDate.slice(0, 10);
  if (granularity === "daily") {
    return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  }
  if (granularity === "weekly") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    return isoDay(startOfIsoWeekUtc(parseIsoDay(day)));
  }
  return monthKeyFromIso(day);
}

function buildEmptyBuckets(
  period: DateRangeValue,
  granularity: InventoryTrendGranularity,
): string[] {
  const keys: string[] = [];
  const start = new Date(
    Date.UTC(
      period.start.getFullYear(),
      period.start.getMonth(),
      period.start.getDate(),
      12,
      0,
      0,
    ),
  );
  const end = new Date(
    Date.UTC(
      period.end.getFullYear(),
      period.end.getMonth(),
      period.end.getDate(),
      12,
      0,
      0,
    ),
  );

  if (granularity === "daily") {
    const cursor = new Date(start);
    while (cursor.getTime() <= end.getTime()) {
      keys.push(isoDay(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return keys;
  }

  if (granularity === "weekly") {
    const cursor = startOfIsoWeekUtc(start);
    const last = startOfIsoWeekUtc(end);
    while (cursor.getTime() <= last.getTime()) {
      keys.push(isoDay(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 7);
    }
    return keys;
  }

  const cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1, 12, 0, 0),
  );
  const last = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1, 12, 0, 0),
  );
  while (cursor.getTime() <= last.getTime()) {
    keys.push(
      `${cursor.getUTCFullYear()}-${pad2(cursor.getUTCMonth() + 1)}`,
    );
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return keys;
}

function isInbound(type: StockMovementType): boolean {
  return type === "receipt" || type === "transfer_in";
}

function isOutbound(type: StockMovementType): boolean {
  return type === "issue" || type === "transfer_out";
}

function truncateLabel(value: string, max = 18): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

export function buildInventoryReportsKpis(input: {
  balances: readonly WarehouseStockBalance[];
  warehouses: readonly WarehouseRecord[];
  items: readonly CatalogItem[];
  movements: readonly StockMovement[];
  period: DateRangeValue;
  warehouseId?: string;
}): InventoryReportsKpis {
  const { balances, warehouses, items, movements, period, warehouseId } =
    input;
  const value = buildInventoryValueReport(balances, warehouses, items, {
    warehouseId,
  });
  const consolidated = buildQtyPerItemConsolidated(balances, items).filter(
    (r) => {
      if (!warehouseId) return true;
      return balances.some(
        (b) => b.itemId === r.itemId && b.warehouseId === warehouseId,
      );
    },
  );
  const low = buildLowStockReport(balances, warehouses, items, {
    warehouseId,
  });
  const slow = buildSlowMovingReport(balances, movements, warehouses, items, {
    period,
    inactivityDays: 30,
    warehouseId,
  }).filter((r) => r.classification === "slow");

  let outOfStockCount = 0;
  for (const r of consolidated) {
    if (r.status === "out") outOfStockCount += 1;
  }

  let movementCount = 0;
  let inboundQty = 0;
  let outboundQty = 0;
  for (const m of movements) {
    if (!isoDateInRange(m.createdAt.slice(0, 10), period)) continue;
    if (warehouseId && m.warehouseId !== warehouseId) continue;
    movementCount += 1;
    if (isInbound(m.type)) inboundQty += m.qty;
    if (isOutbound(m.type)) outboundQty += m.qty;
  }

  return {
    totalValueUsd: value.summary.totalValueUsd ?? 0,
    totalValueEgp: value.summary.totalValueEgp ?? 0,
    skuCount: consolidated.length,
    lowStockCount: low.length,
    outOfStockCount,
    slowMovingCount: slow.length,
    movementCount,
    inboundQty,
    outboundQty,
    unpricedLines: value.summary.unpricedLineCount,
  };
}

export function buildInventoryMovementTrend(
  movements: readonly StockMovement[],
  period: DateRangeValue,
  locale: Locale,
  opts?: {
    warehouseId?: string;
    granularity?: InventoryTrendGranularity;
  },
): {
  granularity: InventoryTrendGranularity;
  points: InventoryMovementTrendPoint[];
} {
  const granularity =
    opts?.granularity ?? pickInventoryTrendGranularity(period);
  const keys = buildEmptyBuckets(period, granularity);
  const totals = new Map<string, { inbound: number; outbound: number }>();
  for (const key of keys) totals.set(key, { inbound: 0, outbound: 0 });

  for (const m of movements) {
    if (opts?.warehouseId && m.warehouseId !== opts.warehouseId) continue;
    if (!isoDateInRange(m.createdAt.slice(0, 10), period)) continue;
    const key = bucketKey(m.createdAt, granularity);
    if (!key || !totals.has(key)) continue;
    const row = totals.get(key)!;
    if (isInbound(m.type)) row.inbound += m.qty;
    if (isOutbound(m.type)) row.outbound += m.qty;
  }

  const points = keys.map((key) => {
    const row = totals.get(key) ?? { inbound: 0, outbound: 0 };
    let label = key;
    if (granularity === "daily") label = formatDayLabel(key, locale);
    else if (granularity === "weekly") label = formatWeekLabel(key, locale);
    else label = formatMonthLabel(key, locale);
    return {
      key,
      label,
      inbound: row.inbound,
      outbound: row.outbound,
      net: row.inbound - row.outbound,
    };
  });

  return { granularity, points };
}

export function buildWarehouseValueSeries(
  rows: readonly InventoryValueRow[],
  locale: Locale,
  limit = 8,
): InventoryWarehouseValueSlice[] {
  const map = new Map<
    string,
    { name: string; valueUsd: number; valueEgp: number }
  >();
  for (const row of rows) {
    const cur = map.get(row.warehouseId) ?? {
      name:
        locale === "ar"
          ? row.warehouseNameAr || row.warehouseCode
          : row.warehouseNameEn || row.warehouseCode,
      valueUsd: 0,
      valueEgp: 0,
    };
    cur.valueUsd += row.valueUsd ?? 0;
    cur.valueEgp += row.valueEgp ?? 0;
    map.set(row.warehouseId, cur);
  }
  return [...map.entries()]
    .map(([id, agg]) => ({
      id,
      name: agg.name,
      short: truncateLabel(agg.name, locale === "ar" ? 14 : 16),
      valueUsd: agg.valueUsd,
      valueEgp: agg.valueEgp,
    }))
    .sort((a, b) => b.valueUsd - a.valueUsd || b.valueEgp - a.valueEgp)
    .slice(0, limit);
}

export function buildStockHealthSlices(
  balances: readonly WarehouseStockBalance[],
  items: readonly CatalogItem[],
  labels: { available: string; low: string; out: string },
  colors: { available: string; low: string; out: string },
  warehouseId?: string,
): InventoryStockHealthSlice[] {
  const consolidated = buildQtyPerItemConsolidated(balances, items).filter(
    (r) => {
      if (!warehouseId) return true;
      return balances.some(
        (b) => b.itemId === r.itemId && b.warehouseId === warehouseId,
      );
    },
  );
  let available = 0;
  let low = 0;
  let out = 0;
  for (const r of consolidated) {
    if (r.status === "available") available += 1;
    else if (r.status === "low") low += 1;
    else out += 1;
  }
  const slices: InventoryStockHealthSlice[] = [
    {
      id: "available",
      name: labels.available,
      value: available,
      color: colors.available,
    },
    {
      id: "low",
      name: labels.low,
      value: low,
      color: colors.low,
    },
    {
      id: "out",
      name: labels.out,
      value: out,
      color: colors.out,
    },
  ];
  return slices.filter((s) => s.value > 0);
}

export function buildTopItemsByQty(
  balances: readonly WarehouseStockBalance[],
  items: readonly CatalogItem[],
  locale: Locale,
  opts?: { warehouseId?: string; limit?: number },
): Array<{ id: string; name: string; short: string; value: number; code: string }> {
  const itemById = new Map(items.map((i) => [i.id, i]));
  const qty = new Map<string, number>();
  for (const b of balances) {
    if (opts?.warehouseId && b.warehouseId !== opts.warehouseId) continue;
    qty.set(b.itemId, (qty.get(b.itemId) ?? 0) + b.qty);
  }
  return [...qty.entries()]
    .map(([itemId, value]) => {
      const item = itemById.get(itemId);
      const name = item
        ? locale === "ar"
          ? item.nameAr
          : item.nameEn
        : itemId;
      return {
        id: itemId,
        name,
        short: truncateLabel(name, locale === "ar" ? 14 : 16),
        value,
        code: item?.itemCode ?? itemId,
      };
    })
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, opts?.limit ?? 8);
}
