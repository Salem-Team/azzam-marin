/**
 * TA2-SPH-02-04 / 02-05 — supplier purchase price analytics (informational,
 * not a valuation engine). Pure functions over derived history rows.
 *
 * A "price line" is one item × supplier × currency. The same price quoted on a
 * PO and repeated on its shipment / invoice is one *price point*; a different
 * price on a later document of the same PO is a new point (invoice variance).
 */

import {
  SUPPLIER_PRICE_SOURCES,
  type SupplierPriceHistoryRow,
  type SupplierPriceSource,
} from "@/lib/supplier-price-history";

export type PriceCurrency = "USD" | "EGP";
export type PriceMovement = "up" | "down" | "flat" | "single";

/** Changes smaller than this (in %) count as stable. */
export const FLAT_THRESHOLD_PCT = 0.5;

const PAIR_SEPARATOR = "~";

export function supplierPricePairId(itemId: string, supplierId: string): string {
  return `${itemId}${PAIR_SEPARATOR}${supplierId}`;
}

export function parseSupplierPricePairId(
  pairId: string,
): { itemId: string; supplierId: string } | null {
  const at = pairId.indexOf(PAIR_SEPARATOR);
  if (at <= 0 || at >= pairId.length - 1) return null;
  return { itemId: pairId.slice(0, at), supplierId: pairId.slice(at + 1) };
}

export interface PricePoint {
  /** Earliest effective date among the documents carrying this price. */
  date: string;
  unitPrice: number;
  quantity: number;
  /** Documents that carried this price (PO first, then shipment / invoice). */
  rows: SupplierPriceHistoryRow[];
}

export interface PriceSeries {
  key: string;
  pairId: string;
  itemId: string;
  itemCode: string;
  supplierId: string;
  supplierCode: string;
  supplierNameEn: string;
  supplierNameAr: string;
  currency: PriceCurrency;
  /** Observations, newest first. */
  rows: SupplierPriceHistoryRow[];
  /** Distinct price points, oldest first. */
  points: PricePoint[];
  last: PricePoint;
  previous: PricePoint | null;
  first: PricePoint;
  changeAbs: number | null;
  changePct: number | null;
  /** Last price vs the first price in the window. */
  sinceFirstPct: number | null;
  movement: PriceMovement;
  min: number;
  max: number;
  avg: number;
  /** Quantity-weighted average across price points. */
  weightedAvg: number;
  totalQty: number;
  documentCount: number;
  sources: Record<SupplierPriceSource, number>;
}

function pctChange(from: number, to: number): number | null {
  if (!(from > 0)) return null;
  return ((to - from) / from) * 100;
}

export function movementOf(changePct: number | null, pointCount: number): PriceMovement {
  if (pointCount < 2 || changePct == null) return "single";
  if (changePct > FLAT_THRESHOLD_PCT) return "up";
  if (changePct < -FLAT_THRESHOLD_PCT) return "down";
  return "flat";
}

const SOURCE_RANK: Record<SupplierPriceSource, number> = {
  purchase_order: 0,
  import_shipment: 1,
  purchase_invoice: 2,
};

function buildPoints(rows: readonly SupplierPriceHistoryRow[]): PricePoint[] {
  const byKey = new Map<string, PricePoint>();
  const ordered = [...rows].sort(
    (a, b) =>
      a.effectiveDate.localeCompare(b.effectiveDate) ||
      SOURCE_RANK[a.source] - SOURCE_RANK[b.source] ||
      a.recordedAt.localeCompare(b.recordedAt),
  );
  for (const row of ordered) {
    const root = row.purchaseOrderId || `${row.source}:${row.sourceDocumentId}`;
    const key = `${root}|${row.unitPrice}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.rows.push(row);
      existing.quantity = Math.max(existing.quantity, row.quantity);
      if (row.effectiveDate < existing.date) existing.date = row.effectiveDate;
      continue;
    }
    byKey.set(key, {
      date: row.effectiveDate,
      unitPrice: row.unitPrice,
      quantity: row.quantity,
      rows: [row],
    });
  }
  return [...byKey.values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      SOURCE_RANK[a.rows[0]!.source] - SOURCE_RANK[b.rows[0]!.source],
  );
}

export function buildPriceSeries(rows: readonly SupplierPriceHistoryRow[]): PriceSeries[] {
  const groups = new Map<string, SupplierPriceHistoryRow[]>();
  for (const row of rows) {
    const key = `${supplierPricePairId(row.itemId, row.supplierId)}|${row.currency}`;
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }

  const series: PriceSeries[] = [];
  for (const [key, list] of groups) {
    const points = buildPoints(list);
    if (points.length === 0) continue;
    const last = points[points.length - 1]!;
    const previous = points.length > 1 ? points[points.length - 2]! : null;
    const first = points[0]!;
    const prices = points.map((p) => p.unitPrice);
    const totalQty = points.reduce((s, p) => s + p.quantity, 0);
    const weighted =
      totalQty > 0
        ? points.reduce((s, p) => s + p.unitPrice * p.quantity, 0) / totalQty
        : prices.reduce((a, b) => a + b, 0) / prices.length;
    const changePct = previous ? pctChange(previous.unitPrice, last.unitPrice) : null;
    const sources = { purchase_order: 0, purchase_invoice: 0, import_shipment: 0 } as Record<
      SupplierPriceSource,
      number
    >;
    for (const r of list) sources[r.source] += 1;
    const sample = list[0]!;
    const newestFirst = [...list].sort(
      (a, b) =>
        b.effectiveDate.localeCompare(a.effectiveDate) || b.recordedAt.localeCompare(a.recordedAt),
    );
    series.push({
      key,
      pairId: supplierPricePairId(sample.itemId, sample.supplierId),
      itemId: sample.itemId,
      itemCode: sample.itemCode,
      supplierId: sample.supplierId,
      supplierCode: sample.supplierCode,
      supplierNameEn: sample.supplierNameEn,
      supplierNameAr: sample.supplierNameAr,
      currency: sample.currency,
      rows: newestFirst,
      points,
      last,
      previous,
      first,
      changeAbs: previous ? last.unitPrice - previous.unitPrice : null,
      changePct,
      sinceFirstPct: points.length > 1 ? pctChange(first.unitPrice, last.unitPrice) : null,
      movement: movementOf(changePct, points.length),
      min: Math.min(...prices),
      max: Math.max(...prices),
      avg: prices.reduce((a, b) => a + b, 0) / prices.length,
      weightedAvg: weighted,
      totalQty,
      documentCount: new Set(list.map((r) => `${r.source}:${r.sourceDocumentId}`)).size,
      sources,
    });
  }

  return series.sort(
    (a, b) => b.last.date.localeCompare(a.last.date) || a.itemCode.localeCompare(b.itemCode),
  );
}

/* ───────────── Supplier comparison per item (TA2-SPH-02-04 by item) ───────────── */

export interface ItemPriceComparison {
  itemId: string;
  itemCode: string;
  currency: PriceCurrency;
  /** Price lines for this item, cheapest last price first. */
  entries: PriceSeries[];
  best: PriceSeries;
  worst: PriceSeries;
  spreadPct: number | null;
}

export function buildItemComparisons(series: readonly PriceSeries[]): ItemPriceComparison[] {
  const groups = new Map<string, PriceSeries[]>();
  for (const s of series) {
    const key = `${s.itemId}|${s.currency}`;
    const list = groups.get(key);
    if (list) list.push(s);
    else groups.set(key, [s]);
  }
  const out: ItemPriceComparison[] = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const entries = [...list].sort((a, b) => a.last.unitPrice - b.last.unitPrice);
    const best = entries[0]!;
    const worst = entries[entries.length - 1]!;
    out.push({
      itemId: best.itemId,
      itemCode: best.itemCode,
      currency: best.currency,
      entries,
      best,
      worst,
      spreadPct: pctChange(best.last.unitPrice, worst.last.unitPrice),
    });
  }
  return out.sort((a, b) => (b.spreadPct ?? 0) - (a.spreadPct ?? 0));
}

/* ───────────── Supplier scorecard ───────────── */

export interface SupplierPriceScore {
  supplierId: string;
  supplierCode: string;
  supplierNameEn: string;
  supplierNameAr: string;
  lines: number;
  observations: number;
  increases: number;
  decreases: number;
  /** Mean change % of lines with a previous price. */
  avgChangePct: number | null;
  /** Lines where this supplier competes with another supplier on the same item. */
  contested: number;
  /** Of those, lines where this supplier holds the lowest last price. */
  bestPrice: number;
}

export function buildSupplierScores(
  series: readonly PriceSeries[],
  comparisons: readonly ItemPriceComparison[],
): SupplierPriceScore[] {
  const map = new Map<string, SupplierPriceScore & { changeSum: number; changeCount: number }>();
  for (const s of series) {
    let score = map.get(s.supplierId);
    if (!score) {
      score = {
        supplierId: s.supplierId,
        supplierCode: s.supplierCode,
        supplierNameEn: s.supplierNameEn,
        supplierNameAr: s.supplierNameAr,
        lines: 0,
        observations: 0,
        increases: 0,
        decreases: 0,
        avgChangePct: null,
        contested: 0,
        bestPrice: 0,
        changeSum: 0,
        changeCount: 0,
      };
      map.set(s.supplierId, score);
    }
    score.lines += 1;
    score.observations += s.rows.length;
    if (s.movement === "up") score.increases += 1;
    if (s.movement === "down") score.decreases += 1;
    if (s.changePct != null) {
      score.changeSum += s.changePct;
      score.changeCount += 1;
    }
  }
  for (const c of comparisons) {
    const bestPrice = c.best.last.unitPrice;
    for (const e of c.entries) {
      const score = map.get(e.supplierId);
      if (!score) continue;
      score.contested += 1;
      if (e.last.unitPrice === bestPrice) score.bestPrice += 1;
    }
  }
  return [...map.values()]
    .map(({ changeSum, changeCount, ...rest }) => ({
      ...rest,
      avgChangePct: changeCount > 0 ? changeSum / changeCount : null,
    }))
    .sort((a, b) => b.observations - a.observations || b.lines - a.lines);
}

/* ───────────── Price index trend ───────────── */

export interface PriceIndexPoint {
  key: string;
  observations: number;
  /** Mean of price / first price × 100 across lines priced in this bucket. */
  index: number | null;
}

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

export function buildPriceIndexTrend(
  series: readonly PriceSeries[],
  window: { from: string; to: string },
): { bucket: "day" | "month"; points: PriceIndexPoint[] } {
  const days =
    (Date.parse(`${window.to}T00:00:00Z`) - Date.parse(`${window.from}T00:00:00Z`)) / 86_400_000;
  const bucket: "day" | "month" = days <= 62 ? "day" : "month";
  const acc = new Map<string, { observations: number; ratioSum: number; ratioCount: number }>();
  for (const key of enumerateBuckets(window.from, window.to, bucket)) {
    acc.set(key, { observations: 0, ratioSum: 0, ratioCount: 0 });
  }
  for (const s of series) {
    for (const row of s.rows) {
      const slot = acc.get(bucketKey(row.effectiveDate, bucket));
      if (slot) slot.observations += 1;
    }
    const base = s.first.unitPrice;
    if (!(base > 0)) continue;
    for (const p of s.points) {
      const slot = acc.get(bucketKey(p.date, bucket));
      if (!slot) continue;
      slot.ratioSum += (p.unitPrice / base) * 100;
      slot.ratioCount += 1;
    }
  }
  return {
    bucket,
    points: [...acc.entries()].map(([key, v]) => ({
      key,
      observations: v.observations,
      index: v.ratioCount > 0 ? Math.round((v.ratioSum / v.ratioCount) * 10) / 10 : null,
    })),
  };
}

/* ───────────── Hub report ───────────── */

export interface SupplierPricesHubReport {
  rows: SupplierPriceHistoryRow[];
  series: PriceSeries[];
  counts: Record<PriceMovement, number>;
  supplierCount: number;
  itemCount: number;
  documentCount: number;
  avgChangePct: number | null;
  avgIncreasePct: number | null;
  sourceMix: { source: SupplierPriceSource; count: number }[];
  trend: { bucket: "day" | "month"; points: PriceIndexPoint[] };
  comparisons: ItemPriceComparison[];
  suppliers: SupplierPriceScore[];
  topMovers: PriceSeries[];
  currencies: PriceCurrency[];
}

export function buildSupplierPricesHub(
  rows: readonly SupplierPriceHistoryRow[],
  window: { from: string; to: string },
): SupplierPricesHubReport {
  const series = buildPriceSeries(rows);
  const counts: Record<PriceMovement, number> = { up: 0, down: 0, flat: 0, single: 0 };
  let changeSum = 0;
  let changeCount = 0;
  let incSum = 0;
  for (const s of series) {
    counts[s.movement] += 1;
    if (s.changePct != null) {
      changeSum += s.changePct;
      changeCount += 1;
    }
    if (s.movement === "up" && s.changePct != null) incSum += s.changePct;
  }
  const sourceCounts: Record<SupplierPriceSource, number> = {
    purchase_order: 0,
    purchase_invoice: 0,
    import_shipment: 0,
  };
  for (const r of rows) sourceCounts[r.source] += 1;
  const comparisons = buildItemComparisons(series);
  return {
    rows: [...rows],
    series,
    counts,
    supplierCount: new Set(series.map((s) => s.supplierId)).size,
    itemCount: new Set(series.map((s) => s.itemId)).size,
    documentCount: new Set(rows.map((r) => `${r.source}:${r.sourceDocumentId}`)).size,
    avgChangePct: changeCount > 0 ? changeSum / changeCount : null,
    avgIncreasePct: counts.up > 0 ? incSum / counts.up : null,
    sourceMix: SUPPLIER_PRICE_SOURCES.map((source) => ({ source, count: sourceCounts[source] })).filter(
      (s) => s.count > 0,
    ),
    trend: buildPriceIndexTrend(series, window),
    comparisons,
    suppliers: buildSupplierScores(series, comparisons),
    topMovers: series
      .filter((s) => s.changePct != null && s.movement !== "flat")
      .sort((a, b) => Math.abs(b.changePct!) - Math.abs(a.changePct!))
      .slice(0, 5),
    currencies: [...new Set(series.map((s) => s.currency))].sort() as PriceCurrency[],
  };
}

/* ───────────── Pair (record page) ───────────── */

export interface PairPriceDetail {
  itemId: string;
  supplierId: string;
  /** This supplier's price lines for the item, one per currency. */
  series: PriceSeries[];
  /** All suppliers' lines for the item, per currency (includes this supplier). */
  peers: Record<PriceCurrency, PriceSeries[]>;
}

/** `itemRows` = every observation of the item (all suppliers, all time). */
export function buildPairDetail(
  itemRows: readonly SupplierPriceHistoryRow[],
  itemId: string,
  supplierId: string,
): PairPriceDetail {
  const all = buildPriceSeries(itemRows.filter((r) => r.itemId === itemId));
  const peers: Record<PriceCurrency, PriceSeries[]> = { USD: [], EGP: [] };
  for (const s of all) peers[s.currency].push(s);
  peers.USD.sort((a, b) => a.last.unitPrice - b.last.unitPrice);
  peers.EGP.sort((a, b) => a.last.unitPrice - b.last.unitPrice);
  return {
    itemId,
    supplierId,
    series: all
      .filter((s) => s.supplierId === supplierId)
      .sort((a, b) => b.rows.length - a.rows.length),
    peers,
  };
}
