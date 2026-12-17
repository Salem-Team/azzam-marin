/**
 * Annex 01 §31 — price & exchange-rate change log analytics (TA-31-*).
 * Pure functions over append-only `PriceHistoryEntry` rows; nothing here
 * mutates history (entries are never edited or deleted).
 */

import { PRODUCT_DISPLAY_TIMEZONE } from "@/lib/format";
import type { ExchangeRateRecord } from "@/types/exchange-rate";
import type { PriceHistoryEntry, PriceHistorySource, PricingCurrency } from "@/types/pricing";
import { dateTimeFormat } from "@/lib/intl-cache";

export const PRICE_HISTORY_SOURCES: readonly PriceHistorySource[] = [
  "price_list_manual",
  "bulk_update",
  "auto_reprice",
];

/** §31 "change type" — derived from the stored old/new values. */
export type PriceChangeKind = "new" | "increase" | "decrease" | "unchanged" | "removed";

export const PRICE_CHANGE_KINDS: readonly PriceChangeKind[] = [
  "increase",
  "decrease",
  "new",
  "unchanged",
  "removed",
];

const PRICE_EPSILON = 0.005;
const FX_EPSILON = 0.00005;

/* ───────────── Per-entry facts ───────────── */

/** Calendar day (`YYYY-MM-DD`) of an instant in the product display timezone. */
export function productDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return dateTimeFormat("en-CA", {
    timeZone: PRODUCT_DISPLAY_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function priceChangePct(entry: Pick<PriceHistoryEntry, "previousPrice" | "newPrice">): number | null {
  const prev = entry.previousPrice;
  if (prev == null || !(prev > 0)) return null;
  return ((entry.newPrice - prev) / prev) * 100;
}

export function priceChangeAbs(entry: Pick<PriceHistoryEntry, "previousPrice" | "newPrice">): number | null {
  return entry.previousPrice == null ? null : entry.newPrice - entry.previousPrice;
}

/**
 * Removal rows are written by `removePriceListItem` with old = new and an
 * English summary starting with "Removed" — there is no stored change-type
 * field yet, so this is derived (see report gap).
 */
export function isRemovalEntry(entry: Pick<PriceHistoryEntry, "previousPrice" | "newPrice" | "summaryEn">): boolean {
  return (
    entry.previousPrice != null &&
    Math.abs(entry.newPrice - entry.previousPrice) < PRICE_EPSILON &&
    /^removed\b/i.test(entry.summaryEn.trim())
  );
}

export function classifyPriceChange(
  entry: Pick<PriceHistoryEntry, "previousPrice" | "newPrice" | "summaryEn">,
): PriceChangeKind {
  if (entry.previousPrice == null) return "new";
  if (isRemovalEntry(entry)) return "removed";
  const diff = entry.newPrice - entry.previousPrice;
  if (diff >= PRICE_EPSILON) return "increase";
  if (diff <= -PRICE_EPSILON) return "decrease";
  return "unchanged";
}

export function fxChangePct(entry: Pick<PriceHistoryEntry, "previousFxEgpPerUsd" | "newFxEgpPerUsd">): number | null {
  const a = entry.previousFxEgpPerUsd;
  const b = entry.newFxEgpPerUsd;
  if (a == null || b == null || !(a > 0)) return null;
  return ((b - a) / a) * 100;
}

/** Old and new approved FX both recorded and different. */
export function hasFxChange(entry: Pick<PriceHistoryEntry, "previousFxEgpPerUsd" | "newFxEgpPerUsd">): boolean {
  const a = entry.previousFxEgpPerUsd;
  const b = entry.newFxEgpPerUsd;
  return a != null && b != null && Math.abs(a - b) > FX_EPSILON;
}

/**
 * FX-driven: the approved rate moved on this entry, or it was written by an
 * automatic rule of type `fx_linked` (ids passed by the caller).
 */
export function isFxDriven(entry: PriceHistoryEntry, fxRuleIds?: ReadonlySet<string>): boolean {
  if (hasFxChange(entry)) return true;
  return entry.source === "auto_reprice" && entry.sourceRef != null && Boolean(fxRuleIds?.has(entry.sourceRef));
}

/** Job key grouping entries written by one bulk run / automatic rule. */
export function sourceJobKey(entry: Pick<PriceHistoryEntry, "source" | "sourceRef">): string | null {
  return entry.sourceRef ? `${entry.source}:${entry.sourceRef}` : null;
}

/* ───────────── Filtering ───────────── */

export interface PriceHistoryFilters {
  /** Inclusive `YYYY-MM-DD` bounds (product timezone). */
  from?: string;
  to?: string;
  priceListId?: string;
  itemId?: string;
  source?: PriceHistorySource;
  userId?: string;
  currency?: PricingCurrency;
  kind?: PriceChangeKind;
}

export function filterPriceHistoryEntries(
  entries: readonly PriceHistoryEntry[],
  f: PriceHistoryFilters,
): PriceHistoryEntry[] {
  return entries
    .filter((e) => {
      if (f.priceListId && e.priceListId !== f.priceListId) return false;
      if (f.itemId && e.itemId !== f.itemId) return false;
      if (f.source && e.source !== f.source) return false;
      if (f.userId && e.userId !== f.userId) return false;
      if (f.currency && e.currency !== f.currency) return false;
      if (f.kind && classifyPriceChange(e) !== f.kind) return false;
      if (f.from || f.to) {
        const day = productDay(e.at);
        if (f.from && day < f.from) return false;
        if (f.to && day > f.to) return false;
      }
      return true;
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

/* ───────────── Hub report ───────────── */

export interface SourceTrendPoint {
  key: string;
  price_list_manual: number;
  bulk_update: number;
  auto_reprice: number;
  total: number;
}

export interface PriceHistoryUserStat {
  userId: string;
  nameEn: string;
  nameAr: string;
  count: number;
  increases: number;
  decreases: number;
  lastAt: string;
}

export interface PriceHistoryJob {
  key: string;
  source: PriceHistorySource;
  sourceRef: string;
  entries: PriceHistoryEntry[];
  itemCount: number;
  priceListCodes: string[];
  firstAt: string;
  lastAt: string;
  avgChangePct: number | null;
}

export interface PriceHistoryHubReport {
  rows: PriceHistoryEntry[];
  kinds: Record<PriceChangeKind, number>;
  itemCount: number;
  priceListCount: number;
  users: PriceHistoryUserStat[];
  avgChangePct: number | null;
  avgIncreasePct: number | null;
  avgDecreasePct: number | null;
  fxDriven: number;
  withReason: number;
  sourceMix: { source: PriceHistorySource; count: number }[];
  trend: { bucket: "day" | "month"; points: SourceTrendPoint[] };
  /** Largest absolute % moves (increase / decrease only). */
  topMovers: PriceHistoryEntry[];
  jobs: PriceHistoryJob[];
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
}

function enumerateBuckets(from: string, to: string, bucket: "day" | "month"): string[] {
  const keys: string[] = [];
  if (from > to) return keys;
  if (bucket === "day") {
    const d = new Date(`${from}T12:00:00Z`);
    const end = new Date(`${to}T12:00:00Z`);
    while (d <= end && keys.length < 400) {
      keys.push(d.toISOString().slice(0, 10));
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return keys;
  }
  let [y, m] = from.slice(0, 7).split("-").map(Number) as [number, number];
  const [ey, em] = to.slice(0, 7).split("-").map(Number) as [number, number];
  while ((y < ey || (y === ey && m <= em)) && keys.length < 240) {
    keys.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return keys;
}

export function buildSourceTrend(
  rows: readonly PriceHistoryEntry[],
  window: { from: string; to: string },
): { bucket: "day" | "month"; points: SourceTrendPoint[] } {
  const days =
    (new Date(`${window.to}T12:00:00Z`).getTime() - new Date(`${window.from}T12:00:00Z`).getTime()) / 86_400_000;
  const bucket: "day" | "month" = days <= 62 ? "day" : "month";
  const acc = new Map<string, SourceTrendPoint>();
  for (const key of enumerateBuckets(window.from, window.to, bucket)) {
    acc.set(key, { key, price_list_manual: 0, bulk_update: 0, auto_reprice: 0, total: 0 });
  }
  for (const r of rows) {
    const day = productDay(r.at);
    const slot = acc.get(bucket === "day" ? day : day.slice(0, 7));
    if (!slot) continue;
    slot[r.source] += 1;
    slot.total += 1;
  }
  return { bucket, points: [...acc.values()] };
}

export function groupSourceJobs(rows: readonly PriceHistoryEntry[]): PriceHistoryJob[] {
  const map = new Map<string, PriceHistoryEntry[]>();
  for (const r of rows) {
    const key = sourceJobKey(r);
    if (!key) continue;
    const list = map.get(key);
    if (list) list.push(r);
    else map.set(key, [r]);
  }
  return [...map.entries()]
    .map(([key, entries]) => {
      const sorted = [...entries].sort((a, b) => b.at.localeCompare(a.at));
      const pcts = sorted.map(priceChangePct).filter((v): v is number => v != null);
      return {
        key,
        source: sorted[0]!.source,
        sourceRef: sorted[0]!.sourceRef!,
        entries: sorted,
        itemCount: new Set(sorted.map((e) => e.itemId)).size,
        priceListCodes: [...new Set(sorted.map((e) => e.priceListCode))],
        firstAt: sorted[sorted.length - 1]!.at,
        lastAt: sorted[0]!.at,
        avgChangePct: mean(pcts),
      };
    })
    .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
}

export function buildPriceHistoryHub(
  rows: readonly PriceHistoryEntry[],
  window: { from: string; to: string },
  opts?: { fxRuleIds?: ReadonlySet<string> },
): PriceHistoryHubReport {
  const kinds: Record<PriceChangeKind, number> = { new: 0, increase: 0, decrease: 0, unchanged: 0, removed: 0 };
  const users = new Map<string, PriceHistoryUserStat>();
  const sourceCounts: Record<PriceHistorySource, number> = { price_list_manual: 0, bulk_update: 0, auto_reprice: 0 };
  const changePcts: number[] = [];
  const upPcts: number[] = [];
  const downPcts: number[] = [];
  let fxDriven = 0;
  let withReason = 0;

  for (const r of rows) {
    const kind = classifyPriceChange(r);
    kinds[kind] += 1;
    sourceCounts[r.source] += 1;
    if (isFxDriven(r, opts?.fxRuleIds)) fxDriven += 1;
    if (r.reason?.trim()) withReason += 1;
    const pct = priceChangePct(r);
    if (pct != null && (kind === "increase" || kind === "decrease")) {
      changePcts.push(pct);
      (kind === "increase" ? upPcts : downPcts).push(pct);
    }
    const u = users.get(r.userId);
    if (u) {
      u.count += 1;
      if (kind === "increase") u.increases += 1;
      if (kind === "decrease") u.decreases += 1;
      if (r.at > u.lastAt) u.lastAt = r.at;
    } else {
      users.set(r.userId, {
        userId: r.userId,
        nameEn: r.userNameEn,
        nameAr: r.userNameAr,
        count: 1,
        increases: kind === "increase" ? 1 : 0,
        decreases: kind === "decrease" ? 1 : 0,
        lastAt: r.at,
      });
    }
  }

  const topMovers = rows
    .filter((r) => {
      const k = classifyPriceChange(r);
      return (k === "increase" || k === "decrease") && priceChangePct(r) != null;
    })
    .sort((a, b) => Math.abs(priceChangePct(b)!) - Math.abs(priceChangePct(a)!))
    .slice(0, 6);

  return {
    rows: [...rows],
    kinds,
    itemCount: new Set(rows.map((r) => r.itemId)).size,
    priceListCount: new Set(rows.map((r) => r.priceListId)).size,
    users: [...users.values()].sort((a, b) => b.count - a.count || b.lastAt.localeCompare(a.lastAt)),
    avgChangePct: mean(changePcts),
    avgIncreasePct: mean(upPcts),
    avgDecreasePct: mean(downPcts),
    fxDriven,
    withReason,
    sourceMix: PRICE_HISTORY_SOURCES.map((source) => ({ source, count: sourceCounts[source] })).filter((s) => s.count > 0),
    trend: buildSourceTrend(rows, window),
    topMovers,
    jobs: groupSourceJobs(rows),
  };
}

/* ───────────── Exchange-rate changes ───────────── */

export interface RateChange {
  rate: ExchangeRateRecord;
  previous: ExchangeRateRecord | null;
  changePct: number | null;
  /** Price-history entries that moved onto this rate. */
  linkedEntries: number;
}

/** Rates effective in the window (newest first), each against the prior rate. */
export function buildRateChanges(
  rates: readonly ExchangeRateRecord[],
  window: { from: string; to: string },
  entries: readonly PriceHistoryEntry[] = [],
): RateChange[] {
  const asc = [...rates].sort(
    (a, b) => a.effectiveDate.localeCompare(b.effectiveDate) || a.createdAt.localeCompare(b.createdAt),
  );
  const out: RateChange[] = [];
  asc.forEach((rate, i) => {
    if (rate.effectiveDate < window.from || rate.effectiveDate > window.to) return;
    const previous = i > 0 ? asc[i - 1]! : null;
    const changePct =
      previous && previous.egpPerUsd > 0 ? ((rate.egpPerUsd - previous.egpPerUsd) / previous.egpPerUsd) * 100 : null;
    const linkedEntries = entries.filter(
      (e) => hasFxChange(e) && e.newFxEgpPerUsd != null && Math.abs(e.newFxEgpPerUsd - rate.egpPerUsd) <= FX_EPSILON,
    ).length;
    out.push({ rate, previous, changePct, linkedEntries });
  });
  return out.reverse();
}

/** Latest stored rate with this value effective on or before `day`. */
export function findRateRecord(
  rates: readonly ExchangeRateRecord[],
  egpPerUsd: number | null,
  day: string,
): ExchangeRateRecord | null {
  if (egpPerUsd == null) return null;
  const matches = rates
    .filter((r) => Math.abs(r.egpPerUsd - egpPerUsd) <= FX_EPSILON && r.effectiveDate <= day)
    .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.createdAt.localeCompare(a.createdAt));
  return matches[0] ?? null;
}

/* ───────────── Record page ───────────── */

export interface PriceHistoryEntryDetail {
  entry: PriceHistoryEntry;
  kind: PriceChangeKind;
  changePct: number | null;
  changeAbs: number | null;
  fxPct: number | null;
  /** Same price list × item, oldest first (includes the entry). */
  timeline: PriceHistoryEntry[];
  /** Entries written by the same bulk run / rule (includes the entry), newest first. */
  siblings: PriceHistoryEntry[];
  /** Position of this entry in `timeline`. */
  timelineIndex: number;
}

export function buildPriceHistoryEntryDetail(
  entries: readonly PriceHistoryEntry[],
  id: string,
): PriceHistoryEntryDetail | null {
  const entry = entries.find((e) => e.id === id);
  if (!entry) return null;
  const timeline = entries
    .filter((e) => e.priceListId === entry.priceListId && e.itemId === entry.itemId)
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  const key = sourceJobKey(entry);
  const siblings = key
    ? entries.filter((e) => sourceJobKey(e) === key).sort((a, b) => b.at.localeCompare(a.at))
    : [entry];
  return {
    entry,
    kind: classifyPriceChange(entry),
    changePct: priceChangePct(entry),
    changeAbs: priceChangeAbs(entry),
    fxPct: fxChangePct(entry),
    timeline,
    siblings,
    timelineIndex: timeline.findIndex((e) => e.id === entry.id),
  };
}
