/**
 * Bulk price updates (Annex 01 §30, TA-30-*) — pure helpers.
 *
 * - `computeBulkPreview` turns a job configuration into old → new preview lines
 *   plus the items it skipped (with a reason), without touching any store.
 * - `bulkJobStats` / `buildBulkPriceUpdatesHub` aggregate jobs for the hub.
 *
 * No React or browser-store imports so it stays unit-testable.
 */

import type { CatalogItem, ItemCategoryId, ItemTypeId } from "@/types/catalog";
import type {
  BulkPricePreviewLine,
  BulkPriceUpdateJob,
  BulkPriceUpdateStatus,
  BulkUpdateMode,
  PriceList,
  PricingCurrency,
} from "@/types/pricing";

/* ─────────────────────────── Job model ─────────────────────────── */

/** `unrecorded` = job stored before scope was captured (cannot be reconstructed). */
export type BulkScopeKind = "all" | "category" | "brand" | "item_type" | "items" | "unrecorded";
export type BulkDirection = "raise" | "lower";
export type BulkRounding = "none" | "0.05" | "0.5" | "1" | "5";
export const BULK_ROUNDINGS: readonly BulkRounding[] = ["none", "0.05", "0.5", "1", "5"];

export interface BulkJobScope {
  kind: BulkScopeKind;
  categories: ItemCategoryId[];
  brands: string[];
  itemTypes: ItemTypeId[];
  itemIds: string[];
}

export interface BulkJobExclusions {
  /** Hand-picked items left out of this job. */
  itemIds: string[];
  /** Honour the catalog flag `excludeFromFxReprice` (protected from automatic / FX repricing). */
  honorItemFlag: boolean;
  /** Skip inactive / discontinued catalog items. */
  skipInactive: boolean;
}

export type BulkExcludeReason = "manual" | "flagged" | "inactive" | "currency" | "unchanged" | "unknown_item";

export interface BulkExcludedLine {
  itemId: string;
  itemCode: string;
  price: number;
  currency: PricingCurrency;
  reason: BulkExcludeReason;
}

export interface BulkJobActor {
  userId: string;
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
}

export interface BulkJobConfig {
  priceListId: string;
  mode: BulkUpdateMode;
  direction: BulkDirection;
  /** Positive magnitude — percent (5 = 5%) or absolute amount in `currency`. */
  magnitude: number;
  /** `all` only for percent mode; absolute mode always targets one currency. */
  currency: PricingCurrency | "all";
  rounding: BulkRounding;
  scope: BulkJobScope;
  exclusions: BulkJobExclusions;
  reason: string;
}

/** Stored job — extends the shared `BulkPriceUpdateJob` without editing `types/pricing.ts`. */
export interface BulkPriceUpdateJobRecord extends BulkPriceUpdateJob {
  direction: BulkDirection;
  magnitude: number;
  currencyFilter: PricingCurrency | "all";
  rounding: BulkRounding;
  scope: BulkJobScope;
  exclusions: BulkJobExclusions;
  excludedLines: BulkExcludedLine[];
  reason: string;
  createdBy: BulkJobActor | null;
  updatedAt: string;
  updatedBy: BulkJobActor | null;
  appliedBy: BulkJobActor | null;
  cancelledAt: string | null;
  cancelledBy: BulkJobActor | null;
}

export const EMPTY_SCOPE: BulkJobScope = { kind: "all", categories: [], brands: [], itemTypes: [], itemIds: [] };

export function signedValue(direction: BulkDirection, magnitude: number): number {
  const m = Math.abs(Number(magnitude) || 0);
  return direction === "lower" ? -m : m;
}

export function jobToConfig(job: BulkPriceUpdateJobRecord): BulkJobConfig {
  return {
    priceListId: job.priceListId,
    mode: job.mode,
    direction: job.direction,
    magnitude: job.magnitude,
    currency: job.currencyFilter,
    rounding: job.rounding,
    scope: {
      ...job.scope,
      kind: job.scope.kind === "unrecorded" ? "all" : job.scope.kind,
    },
    exclusions: { ...job.exclusions, itemIds: [...job.exclusions.itemIds] },
    reason: job.reason,
  };
}

/* ─────────────────────────── Preview engine ─────────────────────────── */

export function roundPrice(value: number, rounding: BulkRounding): number {
  const base = Math.round(value * 100) / 100;
  if (rounding === "none") return base;
  const step = Number(rounding);
  if (!Number.isFinite(step) || step <= 0) return base;
  return Math.round(Math.round(value / step) * step * 100) / 100;
}

export function computeNewPrice(current: number, config: Pick<BulkJobConfig, "mode" | "direction" | "magnitude" | "rounding">): number {
  const v = signedValue(config.direction, config.magnitude);
  const raw = config.mode === "percent" ? current * (1 + v / 100) : current + v;
  return Math.max(0, roundPrice(raw, config.rounding));
}

export function inScope(item: CatalogItem | undefined, itemId: string, scope: BulkJobScope): boolean {
  switch (scope.kind) {
    case "all":
    case "unrecorded":
      return true;
    case "items":
      return scope.itemIds.includes(itemId);
    case "category":
      return Boolean(item && scope.categories.includes(item.mainCategory));
    case "item_type":
      return Boolean(item && scope.itemTypes.includes(item.itemType));
    case "brand": {
      const m = item?.manufacturer?.trim().toLowerCase();
      return Boolean(m && scope.brands.some((b) => b.trim().toLowerCase() === m));
    }
  }
}

/** True when the scope has the selections it needs to target anything. */
export function scopeIsComplete(scope: BulkJobScope): boolean {
  if (scope.kind === "category") return scope.categories.length > 0;
  if (scope.kind === "brand") return scope.brands.length > 0;
  if (scope.kind === "item_type") return scope.itemTypes.length > 0;
  if (scope.kind === "items") return scope.itemIds.length > 0;
  return true;
}

export interface BulkPreviewResult {
  lines: BulkPricePreviewLine[];
  excluded: BulkExcludedLine[];
  /** Price-list lines inside the chosen scope (before exclusions). */
  inScopeCount: number;
}

export function computeBulkPreview(
  list: Pick<PriceList, "items">,
  itemsById: ReadonlyMap<string, CatalogItem>,
  config: BulkJobConfig,
): BulkPreviewResult {
  const lines: BulkPricePreviewLine[] = [];
  const excluded: BulkExcludedLine[] = [];
  let inScopeCount = 0;
  const manual = new Set(config.exclusions.itemIds);
  const targetCurrency = config.mode === "absolute" && config.currency === "all" ? null : config.currency;

  for (const row of list.items) {
    const item = itemsById.get(row.itemId);
    if (!inScope(item, row.itemId, config.scope)) continue;
    inScopeCount += 1;
    const base = { itemId: row.itemId, itemCode: item?.itemCode ?? row.itemId, price: row.price, currency: row.currency };
    let reason: BulkExcludeReason | null = null;
    if (!item) reason = "unknown_item";
    else if (manual.has(row.itemId)) reason = "manual";
    else if (config.exclusions.honorItemFlag && item.excludeFromFxReprice) reason = "flagged";
    else if (config.exclusions.skipInactive && item.status !== "active") reason = "inactive";
    else if (targetCurrency === null || (targetCurrency !== "all" && row.currency !== targetCurrency)) reason = "currency";
    if (reason) {
      excluded.push({ ...base, reason });
      continue;
    }
    const newPrice = computeNewPrice(row.price, config);
    if (newPrice === Math.round(row.price * 100) / 100) {
      excluded.push({ ...base, reason: "unchanged" });
      continue;
    }
    lines.push({
      itemId: row.itemId,
      itemCode: base.itemCode,
      previousPrice: row.price,
      newPrice,
      currency: row.currency,
    });
  }
  return { lines, excluded, inScopeCount };
}

/* ─────────────────────────── Per-job stats ─────────────────────────── */

export function linePct(line: Pick<BulkPricePreviewLine, "previousPrice" | "newPrice">): number | null {
  return line.previousPrice > 0 ? ((line.newPrice - line.previousPrice) / line.previousPrice) * 100 : null;
}

export interface CurrencyTotals {
  currency: PricingCurrency;
  lines: number;
  oldTotal: number;
  newTotal: number;
  delta: number;
}

export interface BulkJobStats {
  lines: number;
  raised: number;
  lowered: number;
  avgPct: number | null;
  minPct: number | null;
  maxPct: number | null;
  totals: CurrencyTotals[];
  excluded: number;
  excludedByReason: Record<BulkExcludeReason, number>;
}

const EXCLUDE_REASONS: readonly BulkExcludeReason[] = ["manual", "flagged", "inactive", "currency", "unchanged", "unknown_item"];
export { EXCLUDE_REASONS };

export function bulkJobStats(
  job: Pick<BulkPriceUpdateJobRecord, "previewLines" | "excludedLines">,
): BulkJobStats {
  let raised = 0;
  let lowered = 0;
  const pcts: number[] = [];
  const totals = new Map<PricingCurrency, CurrencyTotals>();
  for (const l of job.previewLines) {
    if (l.newPrice > l.previousPrice) raised += 1;
    else if (l.newPrice < l.previousPrice) lowered += 1;
    const p = linePct(l);
    if (p != null) pcts.push(p);
    const t = totals.get(l.currency) ?? { currency: l.currency, lines: 0, oldTotal: 0, newTotal: 0, delta: 0 };
    t.lines += 1;
    t.oldTotal += l.previousPrice;
    t.newTotal += l.newPrice;
    t.delta = Math.round((t.newTotal - t.oldTotal) * 100) / 100;
    totals.set(l.currency, t);
  }
  const excludedByReason = Object.fromEntries(EXCLUDE_REASONS.map((r) => [r, 0])) as Record<BulkExcludeReason, number>;
  for (const e of job.excludedLines) excludedByReason[e.reason] += 1;
  return {
    lines: job.previewLines.length,
    raised,
    lowered,
    avgPct: pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null,
    minPct: pcts.length ? Math.min(...pcts) : null,
    maxPct: pcts.length ? Math.max(...pcts) : null,
    totals: [...totals.values()].sort((a, b) => a.currency.localeCompare(b.currency)),
    excluded: job.excludedLines.length,
    excludedByReason,
  };
}

/** Preview lines whose live price no longer matches the price the preview was built on. */
export function detectBulkDrift(
  job: Pick<BulkPriceUpdateJobRecord, "previewLines" | "status">,
  list: Pick<PriceList, "items"> | undefined,
): string[] {
  if (job.status !== "preview") return [];
  if (!list) return job.previewLines.map((l) => l.itemId);
  const live = new Map(list.items.map((i) => [i.itemId, i] as const));
  return job.previewLines
    .filter((l) => {
      const row = live.get(l.itemId);
      return !row || row.currency !== l.currency || Math.round(row.price * 100) !== Math.round(l.previousPrice * 100);
    })
    .map((l) => l.itemId);
}

/* ─────────────────────────── Hub aggregation ─────────────────────────── */

function bucketKey(iso: string, bucket: "day" | "month"): string {
  return bucket === "day" ? iso.slice(0, 10) : iso.slice(0, 7);
}

function enumerateBuckets(from: string, to: string, bucket: "day" | "month"): string[] {
  const keys: string[] = [];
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

export interface BulkTrendPoint {
  key: string;
  jobs: number;
  appliedLines: number;
}

export interface BulkListUsage {
  priceListId: string;
  priceListCode: string;
  jobs: number;
  appliedLines: number;
  lastAt: string;
}

export interface BulkHubReport {
  jobs: BulkPriceUpdateJobRecord[];
  counts: Record<BulkPriceUpdateStatus, number>;
  appliedLines: number;
  pendingLines: number;
  raisedJobs: number;
  loweredJobs: number;
  avgRaisePct: number | null;
  avgLowerPct: number | null;
  excludedTotal: number;
  excludedByReason: Record<BulkExcludeReason, number>;
  scopeMix: { kind: BulkScopeKind; count: number }[];
  trend: { bucket: "day" | "month"; points: BulkTrendPoint[] };
  lists: BulkListUsage[];
  /** Applied + preview jobs, largest absolute average change first. */
  biggest: { job: BulkPriceUpdateJobRecord; avgPct: number }[];
  pending: BulkPriceUpdateJobRecord[];
}

/** Date a job counts on: when it was applied, otherwise when it was prepared. */
export function jobActivityDate(job: Pick<BulkPriceUpdateJob, "createdAt" | "appliedAt">): string {
  return (job.appliedAt ?? job.createdAt).slice(0, 10);
}

export function buildBulkPriceUpdatesHub(
  allJobs: readonly BulkPriceUpdateJobRecord[],
  window: { from: string; to: string },
): BulkHubReport {
  const jobs = allJobs
    .filter((j) => {
      const d = j.createdAt.slice(0, 10);
      const a = jobActivityDate(j);
      return (d >= window.from && d <= window.to) || (a >= window.from && a <= window.to);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const counts: Record<BulkPriceUpdateStatus, number> = { preview: 0, applied: 0, cancelled: 0 };
  const excludedByReason = Object.fromEntries(EXCLUDE_REASONS.map((r) => [r, 0])) as Record<BulkExcludeReason, number>;
  const scope = new Map<BulkScopeKind, number>();
  const lists = new Map<string, BulkListUsage>();
  const raisePcts: number[] = [];
  const lowerPcts: number[] = [];
  const biggest: { job: BulkPriceUpdateJobRecord; avgPct: number }[] = [];
  let appliedLines = 0;
  let pendingLines = 0;
  let raisedJobs = 0;
  let loweredJobs = 0;
  let excludedTotal = 0;

  const days =
    (new Date(`${window.to}T12:00:00Z`).getTime() - new Date(`${window.from}T12:00:00Z`).getTime()) / 86_400_000 + 1;
  const bucket: "day" | "month" = days <= 62 ? "day" : "month";
  const trend = new Map<string, BulkTrendPoint>();
  for (const key of enumerateBuckets(window.from, window.to, bucket)) trend.set(key, { key, jobs: 0, appliedLines: 0 });

  for (const j of jobs) {
    counts[j.status] += 1;
    const stats = bulkJobStats(j);
    if (j.status === "applied") appliedLines += stats.lines;
    if (j.status === "preview") pendingLines += stats.lines;
    if (j.status !== "cancelled") {
      if (j.direction === "raise") raisedJobs += 1;
      else loweredJobs += 1;
      if (stats.avgPct != null) {
        (stats.avgPct >= 0 ? raisePcts : lowerPcts).push(stats.avgPct);
        biggest.push({ job: j, avgPct: stats.avgPct });
      }
      excludedTotal += stats.excluded;
      for (const r of EXCLUDE_REASONS) excludedByReason[r] += stats.excludedByReason[r];
    }
    scope.set(j.scope.kind, (scope.get(j.scope.kind) ?? 0) + 1);

    const usage = lists.get(j.priceListId) ?? {
      priceListId: j.priceListId,
      priceListCode: j.priceListCode,
      jobs: 0,
      appliedLines: 0,
      lastAt: j.createdAt,
    };
    usage.jobs += 1;
    if (j.status === "applied") usage.appliedLines += stats.lines;
    const at = j.appliedAt ?? j.createdAt;
    if (at > usage.lastAt) usage.lastAt = at;
    lists.set(j.priceListId, usage);

    const created = trend.get(bucketKey(j.createdAt, bucket));
    if (created) created.jobs += 1;
    if (j.status === "applied" && j.appliedAt) {
      const applied = trend.get(bucketKey(j.appliedAt, bucket));
      if (applied) applied.appliedLines += stats.lines;
    }
  }

  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    jobs,
    counts,
    appliedLines,
    pendingLines,
    raisedJobs,
    loweredJobs,
    avgRaisePct: avg(raisePcts),
    avgLowerPct: avg(lowerPcts),
    excludedTotal,
    excludedByReason,
    scopeMix: [...scope.entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count),
    trend: { bucket, points: [...trend.values()] },
    lists: [...lists.values()].sort((a, b) => b.jobs - a.jobs || b.lastAt.localeCompare(a.lastAt)),
    biggest: biggest.sort((a, b) => Math.abs(b.avgPct) - Math.abs(a.avgPct)),
    pending: jobs.filter((j) => j.status === "preview"),
  };
}
