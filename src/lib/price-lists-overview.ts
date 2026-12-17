/**
 * Price lists hub + record metrics (Annex 01 §27, §29–§31). Pure functions —
 * callers pass store snapshots so the UI and tests share one calculation.
 */
import type { ApprovalRequestRecord } from "@/types/approval-workflow";
import type { CatalogItem, ItemCategoryId } from "@/types/catalog";
import type {
  PendingPriceChange,
  PriceHistoryEntry,
  PriceHistorySource,
  PriceList,
  PriceListItem,
  PricingCurrency,
} from "@/types/pricing";

export type LineStatus = "active" | "scheduled" | "expired";
export type TrendBucket = "day" | "month";

export const HISTORY_SOURCES: readonly PriceHistorySource[] = ["price_list_manual", "bulk_update", "auto_reprice"];

export function lineStatus(line: Pick<PriceListItem, "effectiveFrom" | "effectiveTo">, today: string): LineStatus {
  if (line.effectiveFrom > today) return "scheduled";
  if (line.effectiveTo && line.effectiveTo < today) return "expired";
  return "active";
}

export function changePct(previous: number | null, next: number): number | null {
  if (previous == null || !Number.isFinite(previous) || previous <= 0) return null;
  return Math.round(((next - previous) / previous) * 1000) / 10;
}

/** Catalog sell price in the requested currency (falls back to USD × FX for EGP). */
export function catalogPriceIn(item: CatalogItem | undefined, currency: PricingCurrency, fx: number | null): number | null {
  if (!item) return null;
  if (currency === "USD") return item.sellUsd > 0 ? item.sellUsd : null;
  if (item.sellEgp > 0) return item.sellEgp;
  return item.sellUsd > 0 && fx ? Math.round(item.sellUsd * fx * 100) / 100 : null;
}

/** Item cost in the requested currency; null when unknown (zero cost = missing, TA2-PFI-AC-04). */
export function costIn(item: CatalogItem | undefined, currency: PricingCurrency, fx: number | null): number | null {
  if (!item) return null;
  const usd = item.lastLandedCostUsd && item.lastLandedCostUsd > 0 ? item.lastLandedCostUsd : item.costUsd;
  if (currency === "USD") return usd > 0 ? usd : null;
  if (item.costEgp != null && item.costEgp > 0) return item.costEgp;
  return usd > 0 && fx ? usd * fx : null;
}

export function marginOnCost(price: number, cost: number | null): number | null {
  if (cost == null || cost <= 0) return null;
  return Math.round(((price - cost) / cost) * 1000) / 10;
}

/** An EGP line priced on a different approved FX than today's. */
export function isStaleEgpLine(line: PriceListItem, fx: number | null): boolean {
  return line.currency === "EGP" && fx != null && line.fxEgpPerUsd != null && Math.abs(line.fxEgpPerUsd - fx) > 0.0001;
}

function bucketKey(iso: string, bucket: TrendBucket): string {
  return bucket === "day" ? iso.slice(0, 10) : iso.slice(0, 7);
}

function enumerateBuckets(from: string, to: string, bucket: TrendBucket): string[] {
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

export interface ChangeTrendPoint {
  key: string;
  price_list_manual: number;
  bulk_update: number;
  auto_reprice: number;
  total: number;
}

export function buildChangeTrend(
  entries: readonly PriceHistoryEntry[],
  window: { from: string; to: string },
): { bucket: TrendBucket; points: ChangeTrendPoint[] } {
  const days = (Date.parse(`${window.to}T00:00:00Z`) - Date.parse(`${window.from}T00:00:00Z`)) / 86_400_000;
  const bucket: TrendBucket = days <= 62 ? "day" : "month";
  const acc = new Map<string, ChangeTrendPoint>();
  for (const key of enumerateBuckets(window.from, window.to, bucket)) {
    acc.set(key, { key, price_list_manual: 0, bulk_update: 0, auto_reprice: 0, total: 0 });
  }
  for (const e of entries) {
    const slot = acc.get(bucketKey(e.at, bucket));
    if (!slot) continue;
    slot[e.source] += 1;
    slot.total += 1;
  }
  return { bucket, points: [...acc.values()] };
}

function inWindow(e: PriceHistoryEntry, window: { from: string; to: string }) {
  const d = e.at.slice(0, 10);
  return d >= window.from && d <= window.to;
}

interface ChangeStats {
  count: number;
  itemsAffected: number;
  up: number;
  down: number;
  avgChangePct: number | null;
}

function changeStats(entries: readonly PriceHistoryEntry[]): ChangeStats {
  const pcts: number[] = [];
  let up = 0;
  let down = 0;
  for (const e of entries) {
    if (e.previousPrice == null || e.previousPrice === e.newPrice) continue;
    if (e.newPrice > e.previousPrice) up += 1;
    else down += 1;
    const pct = changePct(e.previousPrice, e.newPrice);
    if (pct != null) pcts.push(pct);
  }
  return {
    count: entries.length,
    itemsAffected: new Set(entries.map((e) => e.itemId)).size,
    up,
    down,
    avgChangePct: pcts.length ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 10) / 10 : null,
  };
}

/* ───────────── Approvals ───────────── */

export type PendingState = "pending" | "approved" | "rejected" | "returned" | "cancelled";

export function pendingState(request: ApprovalRequestRecord | undefined): PendingState {
  if (!request) return "cancelled";
  if (request.status === "approved") return "approved";
  if (request.status === "rejected") return "rejected";
  if (request.status === "returned_for_modification") return "returned";
  if (request.status === "cancelled") return "cancelled";
  return "pending";
}

export interface PendingRow {
  list: PriceList;
  change: PendingPriceChange;
  request: ApprovalRequestRecord | undefined;
  state: PendingState;
}

export function collectPending(
  lists: readonly PriceList[],
  requests: ReadonlyMap<string, ApprovalRequestRecord>,
): PendingRow[] {
  const rows: PendingRow[] = [];
  for (const list of lists) {
    for (const change of list.pending ?? []) {
      const request = requests.get(change.requestId);
      rows.push({ list, change, request, state: pendingState(request) });
    }
  }
  return rows.sort((a, b) => b.change.requestedAt.localeCompare(a.change.requestedAt));
}

/* ───────────── Hub ───────────── */

export interface PriceListRow {
  list: PriceList;
  lines: number;
  activeLines: number;
  coveragePct: number;
  changesInPeriod: number;
  pending: number;
  staleLines: number;
  lastChangeAt: string | null;
}

export interface PriceListsHubReport {
  listCount: number;
  activeListCount: number;
  lineCount: number;
  scheduledCount: number;
  activeItemCount: number;
  coveragePct: number;
  unpriced: CatalogItem[];
  currencyMix: { currency: PricingCurrency; lines: number }[];
  changes: PriceHistoryEntry[];
  stats: ChangeStats;
  trend: { bucket: TrendBucket; points: ChangeTrendPoint[] };
  staleEgpLines: number;
  rows: PriceListRow[];
  pending: PendingRow[];
  pendingOpen: number;
  approvedNotApplied: number;
}

export function buildPriceListsHub(input: {
  lists: readonly PriceList[];
  items: readonly CatalogItem[];
  history: readonly PriceHistoryEntry[];
  requests: ReadonlyMap<string, ApprovalRequestRecord>;
  fx: number | null;
  window: { from: string; to: string };
  today: string;
}): PriceListsHubReport {
  const { lists, items, history, requests, fx, window, today } = input;
  const activeItems = items.filter((i) => i.status === "active");
  const activeIds = new Set(activeItems.map((i) => i.id));
  const pricedActive = new Set<string>();
  const mix = new Map<PricingCurrency, number>();
  let lineCount = 0;
  let scheduled = 0;
  let stale = 0;
  const changes = history.filter((e) => inWindow(e, window));

  const rows: PriceListRow[] = lists.map((list) => {
    let activeLines = 0;
    let listStale = 0;
    const covered = new Set<string>();
    for (const line of list.items) {
      const st = lineStatus(line, today);
      if (st === "expired") continue;
      lineCount += 1;
      if (st === "scheduled") scheduled += 1;
      mix.set(line.currency, (mix.get(line.currency) ?? 0) + 1);
      if (isStaleEgpLine(line, fx)) listStale += 1;
      if (st === "active") {
        activeLines += 1;
        if (activeIds.has(line.itemId)) {
          covered.add(line.itemId);
          if (list.status === "active") pricedActive.add(line.itemId);
        }
      }
    }
    stale += listStale;
    const listHistory = history.filter((e) => e.priceListId === list.id);
    return {
      list,
      lines: list.items.filter((l) => lineStatus(l, today) !== "expired").length,
      activeLines,
      coveragePct: activeIds.size ? Math.round((covered.size / activeIds.size) * 100) : 0,
      changesInPeriod: changes.filter((e) => e.priceListId === list.id).length,
      pending: (list.pending ?? []).length,
      staleLines: listStale,
      lastChangeAt: listHistory.reduce<string | null>((max, e) => (!max || e.at > max ? e.at : max), null),
    };
  });

  const pending = collectPending(lists, requests);
  return {
    listCount: lists.length,
    activeListCount: lists.filter((l) => l.status === "active").length,
    lineCount,
    scheduledCount: scheduled,
    activeItemCount: activeIds.size,
    coveragePct: activeIds.size ? Math.round((pricedActive.size / activeIds.size) * 100) : 0,
    unpriced: activeItems.filter((i) => !pricedActive.has(i.id)),
    currencyMix: (["USD", "EGP"] as const).map((currency) => ({ currency, lines: mix.get(currency) ?? 0 })).filter((m) => m.lines > 0),
    changes: [...changes].sort((a, b) => b.at.localeCompare(a.at)),
    stats: changeStats(changes),
    trend: buildChangeTrend(changes, window),
    staleEgpLines: stale,
    rows,
    pending,
    pendingOpen: pending.filter((p) => p.state === "pending").length,
    approvedNotApplied: pending.filter((p) => p.state === "approved").length,
  };
}

/* ───────────── Record ───────────── */

export interface PriceLineRow {
  line: PriceListItem;
  item: CatalogItem | undefined;
  status: LineStatus;
  catalogPrice: number | null;
  vsCatalogPct: number | null;
  cost: number | null;
  marginPct: number | null;
  stale: boolean;
  pending: PendingPriceChange | undefined;
}

export interface PriceListDetailReport {
  rows: PriceLineRow[];
  counts: Record<LineStatus, number>;
  coveragePct: number;
  coveredCount: number;
  activeItemCount: number;
  avgPrice: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  avgMarginPct: number | null;
  belowCost: number;
  avgVsCatalogPct: number | null;
  differingFromCatalog: number;
  categoryMix: { category: ItemCategoryId; lines: number }[];
  history: PriceHistoryEntry[];
  stats: ChangeStats;
  trend: { bucket: TrendBucket; points: ChangeTrendPoint[] };
  staleLines: number;
}

function mean(values: number[]): number | null {
  return values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100 : null;
}

export function buildPriceListDetail(input: {
  list: PriceList;
  items: readonly CatalogItem[];
  history: readonly PriceHistoryEntry[];
  fx: number | null;
  today: string;
  window: { from: string; to: string };
}): PriceListDetailReport {
  const { list, items, history, fx, today, window } = input;
  const byId = new Map(items.map((i) => [i.id, i] as const));
  const pendingByItem = new Map((list.pending ?? []).map((p) => [p.itemId, p] as const));
  const activeIds = new Set(items.filter((i) => i.status === "active").map((i) => i.id));
  const counts: Record<LineStatus, number> = { active: 0, scheduled: 0, expired: 0 };
  const categories = new Map<ItemCategoryId, number>();

  const rows: PriceLineRow[] = list.items.map((line) => {
    const item = byId.get(line.itemId);
    const status = lineStatus(line, today);
    counts[status] += 1;
    if (status !== "expired") {
      const cat = item?.mainCategory ?? "uncategorized";
      categories.set(cat, (categories.get(cat) ?? 0) + 1);
    }
    const catalogPrice = catalogPriceIn(item, line.currency, fx);
    const cost = costIn(item, line.currency, fx);
    return {
      line,
      item,
      status,
      catalogPrice,
      vsCatalogPct: catalogPrice != null ? changePct(catalogPrice, line.price) : null,
      cost,
      marginPct: marginOnCost(line.price, cost),
      stale: isStaleEgpLine(line, fx),
      pending: pendingByItem.get(line.itemId),
    };
  });

  const live = rows.filter((r) => r.status !== "expired");
  const inForce = rows.filter((r) => r.status === "active");
  const covered = new Set(inForce.filter((r) => activeIds.has(r.line.itemId)).map((r) => r.line.itemId));
  const prices = live.map((r) => r.line.price);
  const margins = live.map((r) => r.marginPct).filter((m): m is number => m != null);
  const vs = live.map((r) => r.vsCatalogPct).filter((v): v is number => v != null);
  const listHistory = history.filter((e) => e.priceListId === list.id).sort((a, b) => b.at.localeCompare(a.at));
  const inPeriod = listHistory.filter((e) => inWindow(e, window));

  return {
    rows: rows.sort((a, b) => (a.item?.itemCode ?? a.line.itemId).localeCompare(b.item?.itemCode ?? b.line.itemId)),
    counts,
    coveragePct: activeIds.size ? Math.round((covered.size / activeIds.size) * 100) : 0,
    coveredCount: covered.size,
    activeItemCount: activeIds.size,
    avgPrice: mean(prices),
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    avgMarginPct: margins.length ? Math.round((margins.reduce((a, b) => a + b, 0) / margins.length) * 10) / 10 : null,
    belowCost: live.filter((r) => r.cost != null && r.line.price < r.cost).length,
    avgVsCatalogPct: vs.length ? Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 10) / 10 : null,
    differingFromCatalog: vs.filter((v) => Math.abs(v) >= 0.1).length,
    categoryMix: [...categories.entries()].map(([category, lines]) => ({ category, lines })).sort((a, b) => b.lines - a.lines),
    history: listHistory,
    stats: changeStats(inPeriod),
    trend: buildChangeTrend(inPeriod, window),
    staleLines: rows.filter((r) => r.stale && r.status !== "expired").length,
  };
}

/** Next free `PL-###` style code suggestion. */
export function suggestPriceListCode(existing: readonly string[]): string {
  const taken = new Set(existing.map((c) => c.toUpperCase()));
  for (let n = 1; n < 1000; n += 1) {
    const code = `PL-${String(n).padStart(3, "0")}`;
    if (!taken.has(code)) return code;
  }
  return `PL-${Date.now().toString().slice(-5)}`;
}

export const PRICE_LIST_CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,23}$/;
