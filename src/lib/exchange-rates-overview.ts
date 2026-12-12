/**
 * Exchange-rate hub analytics (Annex 01 §28 / TA-28-*, §29 TA-29-01).
 *
 * Pure functions over the FX store, price history (§31) and price lists (§27):
 * - status of each approved USD rate (current / scheduled / superseded),
 * - change vs the previous rate and days in force,
 * - which rate each price change / repricing run used (TA-28-06),
 * - edit lock rules (a rate already used for pricing is never silently rewritten).
 */

import type { CatalogItem } from "@/types/catalog";
import type { ExchangeRateRecord } from "@/types/exchange-rate";
import type { PriceHistoryEntry, PriceHistorySource, PriceList } from "@/types/pricing";

export type RateStatus = "current" | "scheduled" | "superseded";
export type RateMovement = "up" | "down" | "flat" | "first";
export type RateLockReason = "used" | "catalog" | "superseded";

/** Below this absolute EGP move a rate counts as unchanged. */
const FLAT_EPSILON = 0.005;

export interface RateUsage {
  /** Price-history entries priced with this rate. */
  priceChanges: number;
  /** Grouped repricing runs (auto / bulk / manual batch) that used this rate. */
  runs: number;
  /** Distinct items repriced with this rate. */
  items: number;
  /** Catalog items whose EGP sell price was synced at this rate after it was recorded. */
  catalogSynced: number;
}

export interface RateRow {
  rate: ExchangeRateRecord;
  status: RateStatus;
  previous: ExchangeRateRecord | null;
  next: ExchangeRateRecord | null;
  change: number | null;
  changePct: number | null;
  movement: RateMovement;
  /** YYYY-MM-DD the next rate replaced it (null while current / scheduled). */
  inForceTo: string | null;
  /** Whole days in force; null for scheduled rates. */
  daysInForce: number | null;
  usage: RateUsage;
  lockReason: RateLockReason | null;
}

export interface RepricingRun {
  key: string;
  at: string;
  source: PriceHistorySource;
  sourceRef: string | null;
  priceListId: string;
  priceListCode: string;
  entries: PriceHistoryEntry[];
  fx: number | null;
  previousFx: number | null;
  rateId: string | null;
  userNameEn: string;
  userNameAr: string;
}

/* ─────────────────────────── Basics ─────────────────────────── */

export function compareRatesChrono(a: ExchangeRateRecord, b: ExchangeRateRecord): number {
  return a.effectiveDate.localeCompare(b.effectiveDate) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

export function sortRatesChrono(rates: readonly ExchangeRateRecord[]): ExchangeRateRecord[] {
  return [...rates].sort(compareRatesChrono);
}

/** Approved rate in force on `today` (latest effective ≤ today; newest record wins a same-day tie). */
export function currentApprovedRate(rates: readonly ExchangeRateRecord[], today: string): ExchangeRateRecord | null {
  const chrono = sortRatesChrono(rates);
  let found: ExchangeRateRecord | null = null;
  for (const r of chrono) if (r.effectiveDate <= today) found = r;
  return found;
}

export function sameRate(a: number | null | undefined, b: number | null | undefined): boolean {
  if (a == null || b == null) return false;
  return Math.abs(a - b) < FLAT_EPSILON;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.UTC(+fromIso.slice(0, 4), +fromIso.slice(5, 7) - 1, +fromIso.slice(8, 10));
  const b = Date.UTC(+toIso.slice(0, 4), +toIso.slice(5, 7) - 1, +toIso.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export function movementOf(change: number | null): RateMovement {
  if (change == null) return "first";
  if (change > FLAT_EPSILON) return "up";
  if (change < -FLAT_EPSILON) return "down";
  return "flat";
}

/** Rate that was the approved rate at an instant (recorded by then and effective on that day). */
export function rateInForceAt(chrono: readonly ExchangeRateRecord[], instantIso: string): ExchangeRateRecord | null {
  const day = instantIso.slice(0, 10);
  let found: ExchangeRateRecord | null = null;
  for (const r of chrono) {
    if (r.effectiveDate <= day && r.createdAt <= instantIso) found = r;
  }
  return found;
}

/**
 * TA-28-06 — the rate a price change used. Entries stamp the FX value only, so we
 * match it against the rate in force at that instant, then fall back to the latest
 * recorded rate with the same value. Null when no FX was stamped or nothing matches.
 */
export function attributeEntryToRate(
  chrono: readonly ExchangeRateRecord[],
  entry: Pick<PriceHistoryEntry, "at" | "newFxEgpPerUsd">,
): ExchangeRateRecord | null {
  const fx = entry.newFxEgpPerUsd;
  if (fx == null) return null;
  const inForce = rateInForceAt(chrono, entry.at);
  if (inForce && sameRate(inForce.egpPerUsd, fx)) return inForce;
  let fallback: ExchangeRateRecord | null = null;
  for (const r of chrono) {
    if (r.createdAt <= entry.at && sameRate(r.egpPerUsd, fx)) fallback = r;
  }
  return fallback;
}

/* ─────────────────────────── Repricing runs ─────────────────────────── */

/** Group price changes written by one action (same source, ref, list, minute) into a run. */
export function groupRepricingRuns(
  history: readonly PriceHistoryEntry[],
  rates: readonly ExchangeRateRecord[],
): RepricingRun[] {
  const chrono = sortRatesChrono(rates);
  const runs = new Map<string, RepricingRun>();
  for (const e of history) {
    const key = `${e.source}|${e.sourceRef ?? ""}|${e.priceListId}|${e.at.slice(0, 16)}`;
    const run = runs.get(key);
    if (run) {
      run.entries.push(e);
      if (e.at > run.at) run.at = e.at;
      continue;
    }
    runs.set(key, {
      key,
      at: e.at,
      source: e.source,
      sourceRef: e.sourceRef,
      priceListId: e.priceListId,
      priceListCode: e.priceListCode,
      entries: [e],
      fx: e.newFxEgpPerUsd,
      previousFx: e.previousFxEgpPerUsd,
      rateId: attributeEntryToRate(chrono, e)?.id ?? null,
      userNameEn: e.userNameEn,
      userNameAr: e.userNameAr,
    });
  }
  return [...runs.values()].sort((a, b) => b.at.localeCompare(a.at));
}

/* ─────────────────────────── Rows ─────────────────────────── */

function catalogSyncedAt(rate: ExchangeRateRecord, items: readonly CatalogItem[]): number {
  let n = 0;
  for (const i of items) {
    if (sameRate(i.exchangeRate, rate.egpPerUsd) && (i.priceUpdatedAt ?? "") >= rate.createdAt) n += 1;
  }
  return n;
}

export function lockReasonFor(status: RateStatus, usage: RateUsage): RateLockReason | null {
  if (usage.priceChanges > 0) return "used";
  if (usage.catalogSynced > 0) return "catalog";
  if (status === "superseded") return "superseded";
  return null;
}

/** All rate rows, newest first. */
export function buildRateRows(input: {
  rates: readonly ExchangeRateRecord[];
  history: readonly PriceHistoryEntry[];
  items?: readonly CatalogItem[];
  today: string;
}): RateRow[] {
  const chrono = sortRatesChrono(input.rates);
  const current = currentApprovedRate(chrono, input.today);
  const changes = new Map<string, PriceHistoryEntry[]>();
  for (const e of input.history) {
    const r = attributeEntryToRate(chrono, e);
    if (!r) continue;
    const list = changes.get(r.id);
    if (list) list.push(e);
    else changes.set(r.id, [e]);
  }
  const runs = groupRepricingRuns(input.history, chrono);
  const runCount = new Map<string, number>();
  for (const run of runs) if (run.rateId) runCount.set(run.rateId, (runCount.get(run.rateId) ?? 0) + 1);

  const rows = chrono.map((rate, i): RateRow => {
    const previous = chrono[i - 1] ?? null;
    const next = chrono[i + 1] ?? null;
    const status: RateStatus =
      current?.id === rate.id ? "current" : rate.effectiveDate > input.today ? "scheduled" : "superseded";
    const change = previous ? Math.round((rate.egpPerUsd - previous.egpPerUsd) * 10_000) / 10_000 : null;
    const changePct = previous && previous.egpPerUsd > 0 ? ((rate.egpPerUsd - previous.egpPerUsd) / previous.egpPerUsd) * 100 : null;
    const inForceTo = status === "superseded" && next && next.effectiveDate <= input.today ? next.effectiveDate : null;
    const daysInForce =
      status === "scheduled" ? null : daysBetween(rate.effectiveDate, inForceTo ?? input.today);
    const used = changes.get(rate.id) ?? [];
    const usage: RateUsage = {
      priceChanges: used.length,
      runs: runCount.get(rate.id) ?? 0,
      items: new Set(used.map((e) => e.itemId)).size,
      catalogSynced: input.items ? catalogSyncedAt(rate, input.items) : 0,
    };
    return {
      rate,
      status,
      previous,
      next,
      change,
      changePct,
      movement: movementOf(change),
      inForceTo,
      daysInForce: daysInForce == null ? null : Math.max(0, daysInForce),
      usage,
      lockReason: lockReasonFor(status, usage),
    };
  });
  return rows.reverse();
}

/** Entries priced with one rate (newest first). */
export function priceChangesForRate(
  rateId: string,
  rates: readonly ExchangeRateRecord[],
  history: readonly PriceHistoryEntry[],
): PriceHistoryEntry[] {
  const chrono = sortRatesChrono(rates);
  return history
    .filter((e) => attributeEntryToRate(chrono, e)?.id === rateId)
    .sort((a, b) => b.at.localeCompare(a.at));
}

/* ─────────────────────────── Price-list alignment (impact) ─────────────────────────── */

export interface AlignmentStats {
  aligned: number;
  stale: number;
  unknown: number;
  total: number;
  /** Stale lines, largest FX gap first. */
  staleLines: { listId: string; listCode: string; itemId: string; fx: number; gapPct: number }[];
  catalogStale: number;
  catalogActive: number;
}

export function priceListAlignment(
  lists: readonly PriceList[],
  items: readonly CatalogItem[],
  current: ExchangeRateRecord | null,
): AlignmentStats {
  const stats: AlignmentStats = {
    aligned: 0,
    stale: 0,
    unknown: 0,
    total: 0,
    staleLines: [],
    catalogStale: 0,
    catalogActive: 0,
  };
  for (const list of lists) {
    if (list.status !== "active") continue;
    for (const line of list.items) {
      stats.total += 1;
      const fx = line.fxEgpPerUsd ?? null;
      if (fx == null || !current) stats.unknown += 1;
      else if (sameRate(fx, current.egpPerUsd)) stats.aligned += 1;
      else {
        stats.stale += 1;
        stats.staleLines.push({
          listId: list.id,
          listCode: list.code,
          itemId: line.itemId,
          fx,
          gapPct: ((current.egpPerUsd - fx) / fx) * 100,
        });
      }
    }
  }
  stats.staleLines.sort((a, b) => Math.abs(b.gapPct) - Math.abs(a.gapPct));
  for (const item of items) {
    if (item.status !== "active" || item.excludeFromFxReprice) continue;
    stats.catalogActive += 1;
    if (current && !sameRate(item.exchangeRate, current.egpPerUsd)) stats.catalogStale += 1;
  }
  return stats;
}

/* ─────────────────────────── Hub report ─────────────────────────── */

export interface TrendPoint {
  date: string;
  rate: number;
  rateId: string | null;
}

export interface ExchangeRatesHubReport {
  rows: RateRow[];
  periodRows: RateRow[];
  current: RateRow | null;
  latestRecorded: RateRow | null;
  scheduled: RateRow[];
  counts: Record<RateStatus, number>;
  movement: {
    up: number;
    down: number;
    flat: number;
    netChange: number | null;
    netChangePct: number | null;
    high: number | null;
    low: number | null;
    largest: RateRow | null;
  };
  trend: TrendPoint[];
  runs: RepricingRun[];
  periodRuns: RepricingRun[];
  usedRateCount: number;
}

export function buildExchangeRatesHub(input: {
  rates: readonly ExchangeRateRecord[];
  history: readonly PriceHistoryEntry[];
  items?: readonly CatalogItem[];
  from: string;
  to: string;
  today: string;
}): ExchangeRatesHubReport {
  const rows = buildRateRows(input);
  const chrono = [...rows].reverse();
  const inPeriod = (d: string) => d >= input.from && d <= input.to;
  const periodRows = rows.filter((r) => inPeriod(r.rate.effectiveDate));

  const counts: Record<RateStatus, number> = { current: 0, scheduled: 0, superseded: 0 };
  for (const r of periodRows) counts[r.status] += 1;

  // Opening rate = in force the day the period starts; closing = in force at the period end.
  let opening: RateRow | null = null;
  for (const r of chrono) if (r.rate.effectiveDate < input.from) opening = r;
  const periodChrono = chrono.filter((r) => inPeriod(r.rate.effectiveDate));
  const closing = periodChrono[periodChrono.length - 1] ?? opening;

  const trend: TrendPoint[] = [];
  if (opening) trend.push({ date: input.from, rate: opening.rate.egpPerUsd, rateId: opening.rate.id });
  for (const r of periodChrono) {
    const last = trend[trend.length - 1];
    if (last && last.date === r.rate.effectiveDate) {
      last.rate = r.rate.egpPerUsd;
      last.rateId = r.rate.id;
    } else trend.push({ date: r.rate.effectiveDate, rate: r.rate.egpPerUsd, rateId: r.rate.id });
  }
  const end = input.to < input.today ? input.to : input.today;
  const tail = trend[trend.length - 1];
  if (tail && tail.date < end) trend.push({ date: end, rate: tail.rate, rateId: null });

  const values = trend.map((p) => p.rate);
  const largest = periodRows
    .filter((r) => r.change != null)
    .reduce<RateRow | null>((best, r) => (!best || Math.abs(r.change!) > Math.abs(best.change!) ? r : best), null);
  const netChange = opening && closing && opening !== closing ? closing.rate.egpPerUsd - opening.rate.egpPerUsd : null;

  const runs = groupRepricingRuns(input.history, input.rates);
  const latestRecorded = rows.reduce<RateRow | null>(
    (best, r) => (!best || r.rate.createdAt > best.rate.createdAt ? r : best),
    null,
  );

  return {
    rows,
    periodRows,
    current: rows.find((r) => r.status === "current") ?? null,
    latestRecorded,
    scheduled: rows.filter((r) => r.status === "scheduled"),
    counts,
    movement: {
      up: periodRows.filter((r) => r.movement === "up").length,
      down: periodRows.filter((r) => r.movement === "down").length,
      flat: periodRows.filter((r) => r.movement === "flat").length,
      netChange,
      netChangePct: netChange != null && opening && opening.rate.egpPerUsd > 0 ? (netChange / opening.rate.egpPerUsd) * 100 : null,
      high: values.length ? Math.max(...values) : null,
      low: values.length ? Math.min(...values) : null,
      largest,
    },
    trend,
    runs,
    periodRuns: runs.filter((r) => inPeriod(r.at.slice(0, 10))),
    usedRateCount: rows.filter((r) => r.usage.priceChanges > 0).length,
  };
}

/* ─────────────────────────── Form validation ─────────────────────────── */

export interface RateFormIssues {
  egpPerUsd?: "required" | "invalid" | "range";
  effectiveDate?: "required" | "invalid";
  notes?: "tooLong";
  duplicate?: boolean;
}

export const RATE_NOTES_MAX = 300;
export const RATE_MAX = 10_000;

export function parseRateInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, ".");
  if (!/^\d+(\.\d{1,4})?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function validateRateForm(
  values: { egpPerUsd: string; effectiveDate: string; notes: string },
  rates: readonly ExchangeRateRecord[],
  exceptId?: string,
): RateFormIssues {
  const issues: RateFormIssues = {};
  const raw = values.egpPerUsd.trim();
  const n = parseRateInput(raw);
  if (!raw) issues.egpPerUsd = "required";
  // FE-16: "-5" / "-0.5" is a number out of range, not malformed text.
  else if (n == null) issues.egpPerUsd = /^-\s*\d+([.,]\d+)?$/.test(raw) ? "range" : "invalid";
  else if (n <= 0 || n > RATE_MAX) issues.egpPerUsd = "range";
  if (!values.effectiveDate) issues.effectiveDate = "required";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(values.effectiveDate)) issues.effectiveDate = "invalid";
  if (values.notes.trim().length > RATE_NOTES_MAX) issues.notes = "tooLong";
  if (n != null && values.effectiveDate) {
    issues.duplicate = rates.some(
      (r) => r.id !== exceptId && r.effectiveDate === values.effectiveDate && sameRate(r.egpPerUsd, n),
    );
    if (!issues.duplicate) delete issues.duplicate;
  }
  return issues;
}

export function hasRateFormIssues(issues: RateFormIssues): boolean {
  return Boolean(issues.egpPerUsd || issues.effectiveDate || issues.notes || issues.duplicate);
}
