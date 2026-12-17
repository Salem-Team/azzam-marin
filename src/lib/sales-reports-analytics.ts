/**
 * Sales reports analytics — frontend-local aggregates over invoices / net sold.
 * Monetary series use EGP projection (same approach as dashboard sales trend).
 */

import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import type { DateRangeValue } from "@/lib/date-range";
import { salesInvoiceTotal } from "@/lib/sales-invoices-store";
import type { Locale } from "@/types/i18n";
import type { SalesInvoiceRecord, SalesInvoiceStatus } from "@/types/sales";
import { dateTimeFormat } from "@/lib/intl-cache";

export type SalesTrendGranularity = "daily" | "weekly" | "monthly";

export interface SalesTrendPoint {
  key: string;
  label: string;
  postedEgp: number;
  invoiceCount: number;
}

export interface SalesReportsKpis {
  postedEgp: number;
  postedCount: number;
  draftCount: number;
  cancelledCount: number;
  invoiceCount: number;
  customerCount: number;
  avgPostedEgp: number;
  netQtySold: number;
}

function toEgp(amount: number, currency: "USD" | "EGP", asOf: string): number {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf) ?? amount;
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
  const day = d.getUTCDay(); // 0 Sun … 6 Sat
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

export function pickSalesTrendGranularity(
  period: DateRangeValue,
): SalesTrendGranularity {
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
  invoiceDate: string,
  granularity: SalesTrendGranularity,
): string | null {
  if (granularity === "daily") {
    return /^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) ? invoiceDate : null;
  }
  if (granularity === "weekly") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate)) return null;
    return isoDay(startOfIsoWeekUtc(parseIsoDay(invoiceDate)));
  }
  return monthKeyFromIso(invoiceDate);
}

function buildEmptyBuckets(
  period: DateRangeValue,
  granularity: SalesTrendGranularity,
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

export function buildSalesTrendSeries(
  invoices: readonly SalesInvoiceRecord[],
  period: DateRangeValue,
  locale: Locale,
  granularity = pickSalesTrendGranularity(period),
): { granularity: SalesTrendGranularity; points: SalesTrendPoint[] } {
  const keys = buildEmptyBuckets(period, granularity);
  const totals = new Map<string, { egp: number; count: number }>();
  for (const key of keys) totals.set(key, { egp: 0, count: 0 });

  for (const inv of invoices) {
    if (inv.status !== "posted") continue;
    const key = bucketKey(inv.invoiceDate, granularity);
    if (!key || !totals.has(key)) continue;
    const row = totals.get(key)!;
    row.egp += toEgp(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
    row.count += 1;
  }

  const points = keys.map((key) => {
    const row = totals.get(key) ?? { egp: 0, count: 0 };
    let label = key;
    if (granularity === "daily") label = formatDayLabel(key, locale);
    else if (granularity === "weekly") label = formatWeekLabel(key, locale);
    else label = formatMonthLabel(key, locale);
    return {
      key,
      label,
      postedEgp: row.egp,
      invoiceCount: row.count,
    };
  });

  return { granularity, points };
}

export function buildSalesReportsKpis(
  periodInvoices: readonly SalesInvoiceRecord[],
  netQtySold: number,
): SalesReportsKpis {
  let postedEgp = 0;
  let postedCount = 0;
  let draftCount = 0;
  let cancelledCount = 0;
  const customers = new Set<string>();

  for (const inv of periodInvoices) {
    if (inv.status === "draft") draftCount += 1;
    else if (inv.status === "cancelled") cancelledCount += 1;
    else if (inv.status === "posted") {
      postedCount += 1;
      postedEgp += toEgp(
        salesInvoiceTotal(inv),
        inv.currency,
        inv.invoiceDate,
      );
      customers.add(inv.customerId);
    }
  }

  return {
    postedEgp,
    postedCount,
    draftCount,
    cancelledCount,
    invoiceCount: periodInvoices.length,
    customerCount: customers.size,
    avgPostedEgp: postedCount > 0 ? postedEgp / postedCount : 0,
    netQtySold,
  };
}

export function invoiceStatusEgp(
  invoices: readonly SalesInvoiceRecord[],
  status: SalesInvoiceStatus,
): { count: number; totalEgp: number } {
  let count = 0;
  let totalEgp = 0;
  for (const inv of invoices) {
    if (inv.status !== status) continue;
    count += 1;
    totalEgp += toEgp(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
  }
  return { count, totalEgp };
}

export function customerPostedEgp(
  invoices: readonly SalesInvoiceRecord[],
  customerId: string,
): number {
  let total = 0;
  for (const inv of invoices) {
    if (inv.status !== "posted" || inv.customerId !== customerId) continue;
    total += toEgp(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
  }
  return total;
}
