/**
 * Automatic repricing hub analytics (Annex 01 §29 with §27 rules).
 * Pure functions over browser-local stores — no persistence, no side effects.
 */

import type { AutoRepricePreviewResult, AutoRepriceRuleExt } from "@/lib/automatic-repricing-store";
import type { PriceHistoryEntry, PriceList, PricingCurrency } from "@/types/pricing";

/* ───────────── Runs (grouped from price history, source = auto_reprice) ───────────── */

export interface RepriceRun {
  /** Stable key: `${ruleId}@${firstEntryAt}`. */
  id: string;
  ruleId: string;
  at: string;
  priceListId: string;
  priceListCode: string;
  entries: PriceHistoryEntry[];
  lines: number;
  increases: number;
  decreases: number;
  /** Mean signed % change across lines that had a previous price. */
  avgChangePct: number | null;
  fxEgpPerUsd: number | null;
  userNameEn: string;
  userNameAr: string;
}

/** Writes from one apply land milliseconds apart; a gap above this starts a new run. */
const RUN_GAP_MS = 15_000;

function pctChange(from: number | null, to: number): number | null {
  if (from == null || !(from > 0)) return null;
  return ((to - from) / from) * 100;
}

export function groupRepriceRuns(history: readonly PriceHistoryEntry[]): RepriceRun[] {
  const auto = history
    .filter((h) => h.source === "auto_reprice")
    .slice()
    .sort((a, b) => a.at.localeCompare(b.at));
  const open = new Map<string, { run: PriceHistoryEntry[]; lastMs: number }>();
  const groups: PriceHistoryEntry[][] = [];
  for (const entry of auto) {
    const ref = entry.sourceRef ?? `list:${entry.priceListId}`;
    const ms = Date.parse(entry.at);
    const current = open.get(ref);
    if (current && Number.isFinite(ms) && ms - current.lastMs <= RUN_GAP_MS) {
      current.run.push(entry);
      current.lastMs = ms;
    } else {
      const run = [entry];
      groups.push(run);
      open.set(ref, { run, lastMs: Number.isFinite(ms) ? ms : 0 });
    }
  }
  return groups
    .map((entries) => {
      const first = entries[0]!;
      const changes = entries
        .map((e) => pctChange(e.previousPrice, e.newPrice))
        .filter((v): v is number => v != null);
      return {
        id: `${first.sourceRef ?? first.priceListId}@${first.at}`,
        ruleId: first.sourceRef ?? "",
        at: first.at,
        priceListId: first.priceListId,
        priceListCode: first.priceListCode,
        entries,
        lines: entries.length,
        increases: entries.filter((e) => e.previousPrice != null && e.newPrice > e.previousPrice).length,
        decreases: entries.filter((e) => e.previousPrice != null && e.newPrice < e.previousPrice).length,
        avgChangePct: changes.length ? changes.reduce((s, v) => s + v, 0) / changes.length : null,
        fxEgpPerUsd: first.newFxEgpPerUsd ?? null,
        userNameEn: first.userNameEn,
        userNameAr: first.userNameAr,
      } satisfies RepriceRun;
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

/* ───────────── FX drift (EGP list lines vs USD × approved FX) ───────────── */

export interface DriftItemRef {
  itemCode: string;
  sellUsd: number;
  excludeFromFxReprice?: boolean;
}

export interface DriftLine {
  listId: string;
  listCode: string;
  itemId: string;
  itemCode: string;
  price: number;
  expected: number;
  gapPct: number;
  /** True when an active fx_linked EGP rule targets this list. */
  covered: boolean;
}

export interface FxDriftSummary {
  fx: number | null;
  checked: number;
  drifted: number;
  excluded: number;
  avgAbsGapPct: number | null;
  lines: DriftLine[];
}

export function computeFxDrift(
  lists: readonly PriceList[],
  items: ReadonlyMap<string, DriftItemRef>,
  fx: number | null,
  rules: readonly AutoRepriceRuleExt[],
): FxDriftSummary {
  const empty: FxDriftSummary = { fx, checked: 0, drifted: 0, excluded: 0, avgAbsGapPct: null, lines: [] };
  if (fx == null || !(fx > 0)) return empty;
  const coveredLists = new Set(
    rules.filter((r) => r.active && r.ruleType === "fx_linked" && r.currency === "EGP").map((r) => r.priceListId),
  );
  let checked = 0;
  let excluded = 0;
  const lines: DriftLine[] = [];
  for (const list of lists) {
    if (list.status !== "active") continue;
    for (const row of list.items) {
      if (row.currency !== "EGP") continue;
      const item = items.get(row.itemId);
      if (!item) continue;
      // An EGP-only item (no USD sell) is never FX-repriced (the rule skips it,
      // NEW-BLA-01), so USD 0 × FX is not its "expected" price. Counting it as
      // drifted showed a red KPI that no repricing run could ever clear.
      if (item.excludeFromFxReprice || !(item.sellUsd > 0)) {
        excluded += 1;
        continue;
      }
      checked += 1;
      const expected = Math.round(item.sellUsd * fx * 100) / 100;
      if (expected === row.price) continue;
      const gapPct = expected > 0 ? ((row.price - expected) / expected) * 100 : 0;
      lines.push({
        listId: list.id,
        listCode: list.code,
        itemId: row.itemId,
        itemCode: item.itemCode,
        price: row.price,
        expected,
        gapPct,
        covered: coveredLists.has(list.id),
      });
    }
  }
  lines.sort((a, b) => Math.abs(b.gapPct) - Math.abs(a.gapPct));
  return {
    fx,
    checked,
    drifted: lines.length,
    excluded,
    avgAbsGapPct: lines.length ? lines.reduce((s, l) => s + Math.abs(l.gapPct), 0) / lines.length : null,
    lines,
  };
}

/* ───────────── Trend ───────────── */

export type TrendBucket = "day" | "month";

export interface RunTrendPoint {
  key: string;
  runs: number;
  lines: number;
}

function enumerateBuckets(from: string, to: string, bucket: TrendBucket): string[] {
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

export function buildRunTrend(
  runs: readonly RepriceRun[],
  window: { from: string; to: string },
): { bucket: TrendBucket; points: RunTrendPoint[] } {
  const days = (Date.parse(`${window.to}T00:00:00Z`) - Date.parse(`${window.from}T00:00:00Z`)) / 86_400_000;
  const bucket: TrendBucket = days <= 62 ? "day" : "month";
  const acc = new Map<string, RunTrendPoint>();
  for (const key of enumerateBuckets(window.from, window.to, bucket)) acc.set(key, { key, runs: 0, lines: 0 });
  for (const run of runs) {
    const day = run.at.slice(0, 10);
    if (day < window.from || day > window.to) continue;
    const slot = acc.get(bucket === "day" ? day : day.slice(0, 7));
    if (!slot) continue;
    slot.runs += 1;
    slot.lines += run.lines;
  }
  return { bucket, points: [...acc.values()] };
}

/* ───────────── Hub report ───────────── */

export type RulePreviewState =
  | { ok: true; result: AutoRepricePreviewResult }
  | { ok: false; error: "missing-cost-fx" | "list-not-found" | "unknown" };

export interface RuleRow {
  rule: AutoRepriceRuleExt;
  list: PriceList | undefined;
  /** Lines the rule evaluates (in-scope, priced). */
  lineCount: number;
  /** Lines whose price would change and clear the minimum change. */
  pendingCount: number;
  skippedCount: number;
  error: Extract<RulePreviewState, { ok: false }>["error"] | null;
  runsInPeriod: number;
  linesInPeriod: number;
  lastRun: RepriceRun | null;
}

export interface RepricingHubReport {
  window: { from: string; to: string };
  counts: { total: number; active: number; inactive: number; fxLinked: number; margin: number };
  rows: RuleRow[];
  linesCovered: number;
  pendingLines: number;
  rulesNeedingRun: number;
  runs: RepriceRun[];
  runsInPeriod: RepriceRun[];
  linesChangedInPeriod: number;
  lastRun: RepriceRun | null;
  trend: { bucket: TrendBucket; points: RunTrendPoint[] };
  typeMix: { type: AutoRepriceRuleExt["ruleType"]; active: number; inactive: number }[];
  drift: FxDriftSummary;
  currencies: Record<PricingCurrency, number>;
}

export function buildRepricingHub(input: {
  rules: readonly AutoRepriceRuleExt[];
  lists: readonly PriceList[];
  history: readonly PriceHistoryEntry[];
  items: ReadonlyMap<string, DriftItemRef>;
  fx: number | null;
  previews: ReadonlyMap<string, RulePreviewState>;
  window: { from: string; to: string };
}): RepricingHubReport {
  const { rules, lists, history, items, fx, previews, window } = input;
  const runs = groupRepriceRuns(history);
  const inWindow = (iso: string) => {
    const d = iso.slice(0, 10);
    return d >= window.from && d <= window.to;
  };
  const runsInPeriod = runs.filter((r) => inWindow(r.at));
  const listMap = new Map(lists.map((l) => [l.id, l] as const));
  const covered = new Set<string>();

  const rows: RuleRow[] = rules.map((rule) => {
    const preview = previews.get(rule.id);
    const ruleRuns = runs.filter((r) => r.ruleId === rule.id);
    const ruleRunsInPeriod = ruleRuns.filter((r) => inWindow(r.at));
    let lineCount = 0;
    let pendingCount = 0;
    let skippedCount = 0;
    let error: RuleRow["error"] = null;
    if (preview?.ok) {
      lineCount = preview.result.lines.length;
      pendingCount = preview.result.lines.filter((l) => l.status === "change").length;
      skippedCount = preview.result.skipped.filter((s) => s.reason !== "currency").length;
      if (preview.result.skipped.some((s) => s.reason === "missing_cost")) error = "missing-cost-fx";
      if (rule.active) for (const l of preview.result.lines) covered.add(`${rule.priceListId}|${l.itemId}`);
    } else if (preview) {
      error = preview.error;
    }
    return {
      rule,
      list: listMap.get(rule.priceListId),
      lineCount,
      pendingCount,
      skippedCount,
      error,
      runsInPeriod: ruleRunsInPeriod.length,
      linesInPeriod: ruleRunsInPeriod.reduce((s, r) => s + r.lines, 0),
      lastRun: ruleRuns[0] ?? null,
    };
  });

  const active = rules.filter((r) => r.active).length;
  const activeRows = rows.filter((r) => r.rule.active);
  return {
    window,
    counts: {
      total: rules.length,
      active,
      inactive: rules.length - active,
      fxLinked: rules.filter((r) => r.ruleType === "fx_linked").length,
      margin: rules.filter((r) => r.ruleType === "margin_on_cost").length,
    },
    rows,
    linesCovered: covered.size,
    pendingLines: activeRows.reduce((s, r) => s + r.pendingCount, 0),
    rulesNeedingRun: activeRows.filter((r) => r.pendingCount > 0).length,
    runs,
    runsInPeriod,
    linesChangedInPeriod: runsInPeriod.reduce((s, r) => s + r.lines, 0),
    lastRun: runs[0] ?? null,
    trend: buildRunTrend(runs, window),
    typeMix: (["fx_linked", "margin_on_cost"] as const).map((type) => ({
      type,
      active: rules.filter((r) => r.ruleType === type && r.active).length,
      inactive: rules.filter((r) => r.ruleType === type && !r.active).length,
    })),
    drift: computeFxDrift(lists, items, fx, rules),
    currencies: {
      USD: rules.filter((r) => r.currency === "USD").length,
      EGP: rules.filter((r) => r.currency === "EGP").length,
    },
  };
}

/* ───────────── Table filters ───────────── */

export type RuleStatusTab = "all" | "active" | "inactive" | "pending";
export type RuleTypeFilter = "all" | AutoRepriceRuleExt["ruleType"];

export function filterRuleRows(
  rows: readonly RuleRow[],
  opts: { tab: RuleStatusTab; type: RuleTypeFilter; query: string; listLabel?: (row: RuleRow) => string },
): RuleRow[] {
  const q = opts.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (opts.tab === "active" && !row.rule.active) return false;
    if (opts.tab === "inactive" && row.rule.active) return false;
    if (opts.tab === "pending" && !(row.rule.active && row.pendingCount > 0)) return false;
    if (opts.type !== "all" && row.rule.ruleType !== opts.type) return false;
    if (!q) return true;
    const hay = `${row.rule.id} ${row.rule.nameEn} ${row.rule.nameAr} ${row.list?.code ?? ""} ${row.list?.nameEn ?? ""} ${row.list?.nameAr ?? ""} ${opts.listLabel?.(row) ?? ""}`;
    return hay.toLowerCase().includes(q);
  });
}
