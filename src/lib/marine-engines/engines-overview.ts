/**
 * Marine engines hub + record analytics (Annex 01 §4, Annex 02 §2 / §10).
 *
 * Pure derivations over live stores — nothing here invents relationships:
 * - compatibility = spare `compatibleEngineIds` (TA-04-03)
 * - alternatives  = `alternativeLinks` on compatible spares (TA-04-04)
 * - model parts   = parts linked to any engine of the same manufacturer+model (TA-04-05)
 * - sales history = posted invoices/returns of compatible parts, EGP-normalised (TA-04-06)
 */

import {
  SPARE_STOCK_HEALTH_ORDER,
  classifySpareStock,
  type SpareOnHandLike,
  type SpareSalesDocument,
  type SpareSalesRow,
  type SpareStockHealth,
} from "@/lib/spare-parts-overview";
import type {
  CatalogItem,
  MarineEngineRecord,
  SparePartAlternativeLink,
  SparePartRecord,
} from "@/types/catalog";
import type {
  EngineCompatibilityLink,
  EngineCompatibilityStatus,
} from "@/types/engine-compatibility";

export type OnHandOf = (item: CatalogItem | undefined) => SpareOnHandLike;

export type EngineAvailability = Record<SpareStockHealth, number>;

export interface EngineAlternative {
  part: SparePartRecord;
  link: SparePartAlternativeLink;
  /** Compatible spare that owns the alternative link. */
  viaPartId: string;
}

export interface EngineSalesSummary {
  revenueEgp: number;
  netQty: number;
  /** Invoice / return documents touching this engine's parts. */
  documentCount: number;
  lastSaleDate: string | null;
  fxIncomplete: boolean;
}

export interface EngineSummary {
  engine: MarineEngineRecord;
  compatible: SparePartRecord[];
  alternatives: EngineAlternative[];
  availability: EngineAvailability;
  /** Compatible parts with a positive ledger balance. */
  inStock: number;
  /** In-stock share of compatible parts (0–100); null with no parts linked. */
  availabilityPct: number | null;
  sales: EngineSalesSummary;
  /** Evidence links awaiting review (unverified / pending_review). */
  pendingReviews: number;
}

export interface ManufacturerSlice {
  name: string;
  count: number;
}

export interface EnginesOverview {
  total: number;
  active: number;
  inactive: number;
  manufacturers: number;
  countries: number;
  /** Engines with at least one compatible spare part. */
  covered: number;
  coveragePct: number | null;
  /** Active engines with no compatible spare part — catalogue gap. */
  uncoveredActive: EngineSummary[];
  /** Active engines whose ledger-tracked compatible parts are all out of stock. */
  atRisk: EngineSummary[];
  distinctCompatibleParts: number;
  distinctAlternatives: number;
  pendingReviews: number;
  /** Sales of parts compatible with any engine; each part counted once. */
  revenueEgp: number;
  netQty: number;
  fxIncomplete: boolean;
  manufacturerMix: ManufacturerSlice[];
  averageHp: number | null;
}

const OPEN_REVIEW: ReadonlySet<EngineCompatibilityStatus> = new Set([
  "unverified",
  "pending_review",
]);

export function engineLabel(engine: Pick<MarineEngineRecord, "manufacturer" | "model">): string {
  return `${engine.manufacturer} ${engine.model}`.trim();
}

/** Manufacturer + model identity shared by every serial of a model. */
export function engineModelKey(engine: Pick<MarineEngineRecord, "manufacturer" | "model">): string {
  return `${engine.manufacturer.trim().toLowerCase()}|${engine.model.trim().toLowerCase()}`;
}

/** Mechanical horsepower → kilowatts, one decimal. */
export function hpToKw(hp: number): number {
  return Math.round(hp * 0.7457 * 10) / 10;
}

/** Whole years since the build year (never negative). */
export function engineAgeYears(year: number, now: Date = new Date()): number | null {
  if (!Number.isFinite(year) || year <= 0) return null;
  return Math.max(0, now.getFullYear() - year);
}

export function emptyAvailability(): EngineAvailability {
  return { ok: 0, below_min: 0, out: 0, no_ledger: 0 };
}

/** Stock health of a part set (ledger-backed; demo quantities count as no ledger). */
export function availabilityOf(
  parts: readonly SparePartRecord[],
  itemsById: ReadonlyMap<string, CatalogItem>,
  onHandOf: OnHandOf,
): EngineAvailability {
  const out = emptyAvailability();
  for (const part of parts) {
    const item = itemsById.get(part.itemId);
    out[classifySpareStock(item, onHandOf(item))] += 1;
  }
  return out;
}

/** Engine id → compatible spares, from the spare-side source of truth. */
export function buildEnginePartIndex(
  spareParts: readonly SparePartRecord[],
): Map<string, SparePartRecord[]> {
  const index = new Map<string, SparePartRecord[]>();
  for (const part of spareParts) {
    for (const engineId of part.compatibleEngineIds) {
      const list = index.get(engineId);
      if (list) list.push(part);
      else index.set(engineId, [part]);
    }
  }
  return index;
}

/** Alternatives of a compatible-part set; skips `compatible`-typed links and orphans. */
export function alternativesOf(
  compatible: readonly SparePartRecord[],
  byId: ReadonlyMap<string, SparePartRecord>,
): EngineAlternative[] {
  const compatibleIds = new Set(compatible.map((p) => p.id));
  const seen = new Set<string>();
  const rows: EngineAlternative[] = [];
  for (const part of compatible) {
    for (const link of part.alternativeLinks) {
      if (link.relationshipType === "compatible") continue;
      // Already directly compatible — not an alternative for this engine.
      if (compatibleIds.has(link.partId) || seen.has(link.partId)) continue;
      const alt = byId.get(link.partId);
      if (!alt) continue;
      seen.add(link.partId);
      rows.push({ part: alt, link, viaPartId: part.id });
    }
  }
  return rows;
}

/** Combine per-part sales rows for a set of parts. */
export function salesOfParts(
  parts: readonly SparePartRecord[],
  salesByPartId: ReadonlyMap<string, SpareSalesRow>,
): EngineSalesSummary {
  let revenueEgp = 0;
  let netQty = 0;
  let documentCount = 0;
  let lastSaleDate: string | null = null;
  let fxIncomplete = false;
  for (const part of parts) {
    const row = salesByPartId.get(part.id);
    if (!row) continue;
    revenueEgp += row.revenueEgp;
    netQty += row.netQty;
    documentCount += row.documents.length;
    fxIncomplete ||= row.fxIncomplete;
    for (const doc of row.documents) {
      if (doc.kind === "invoice" && (!lastSaleDate || doc.date > lastSaleDate)) lastSaleDate = doc.date;
    }
  }
  return {
    revenueEgp: Math.round(revenueEgp * 100) / 100,
    netQty,
    documentCount,
    lastSaleDate,
    fxIncomplete,
  };
}

export function buildEngineSummaries(input: {
  engines: readonly MarineEngineRecord[];
  spareParts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHandOf;
  salesRows: readonly SpareSalesRow[];
  compatibilityLinks?: readonly EngineCompatibilityLink[];
}): EngineSummary[] {
  const { engines, spareParts, itemsById, onHandOf, salesRows, compatibilityLinks = [] } = input;
  const index = buildEnginePartIndex(spareParts);
  const byId = new Map(spareParts.map((p) => [p.id, p] as const));
  const salesByPartId = new Map(salesRows.map((r) => [r.partId, r] as const));
  const reviewsByEngine = new Map<string, number>();
  for (const link of compatibilityLinks) {
    if (!OPEN_REVIEW.has(link.status)) continue;
    reviewsByEngine.set(link.engineId, (reviewsByEngine.get(link.engineId) ?? 0) + 1);
  }

  return engines.map((engine) => {
    const compatible = index.get(engine.id) ?? [];
    const availability = availabilityOf(compatible, itemsById, onHandOf);
    const inStock = availability.ok + availability.below_min;
    return {
      engine,
      compatible,
      alternatives: alternativesOf(compatible, byId),
      availability,
      inStock,
      availabilityPct: compatible.length === 0 ? null : Math.round((inStock / compatible.length) * 100),
      sales: salesOfParts(compatible, salesByPartId),
      pendingReviews: reviewsByEngine.get(engine.id) ?? 0,
    };
  });
}

export function buildEnginesOverview(
  summaries: readonly EngineSummary[],
  salesRows: readonly SpareSalesRow[],
): EnginesOverview {
  const active = summaries.filter((s) => s.engine.status === "active");
  const manufacturers = new Map<string, number>();
  const countries = new Set<string>();
  const compatibleIds = new Set<string>();
  const alternativeIds = new Set<string>();
  let hpSum = 0;
  let hpCount = 0;
  let pendingReviews = 0;

  for (const s of summaries) {
    const name = s.engine.manufacturer.trim();
    if (name) manufacturers.set(name, (manufacturers.get(name) ?? 0) + 1);
    if (s.engine.countryCode) countries.add(s.engine.countryCode.toUpperCase());
    for (const p of s.compatible) compatibleIds.add(p.id);
    for (const a of s.alternatives) alternativeIds.add(a.part.id);
    if (s.engine.horsepower > 0) {
      hpSum += s.engine.horsepower;
      hpCount += 1;
    }
    pendingReviews += s.pendingReviews;
  }

  let revenueEgp = 0;
  let netQty = 0;
  let fxIncomplete = false;
  for (const row of salesRows) {
    if (!compatibleIds.has(row.partId)) continue;
    revenueEgp += row.revenueEgp;
    netQty += row.netQty;
    fxIncomplete ||= row.fxIncomplete;
  }

  const covered = summaries.filter((s) => s.compatible.length > 0).length;
  return {
    total: summaries.length,
    active: active.length,
    inactive: summaries.length - active.length,
    manufacturers: manufacturers.size,
    countries: countries.size,
    covered,
    coveragePct: summaries.length === 0 ? null : Math.round((covered / summaries.length) * 100),
    uncoveredActive: active.filter((s) => s.compatible.length === 0),
    atRisk: active.filter(
      (s) => s.compatible.length > 0 && s.availability.no_ledger < s.compatible.length && s.inStock === 0,
    ),
    distinctCompatibleParts: compatibleIds.size,
    distinctAlternatives: alternativeIds.size,
    pendingReviews,
    revenueEgp: Math.round(revenueEgp * 100) / 100,
    netQty,
    fxIncomplete,
    manufacturerMix: [...manufacturers.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    averageHp: hpCount === 0 ? null : Math.round(hpSum / hpCount),
  };
}

/* ───────────── Model-level parts (TA-04-05) ───────────── */

export interface ModelPartRow {
  part: SparePartRecord;
  /** Directly linked to the engine being viewed. */
  linkedHere: boolean;
  /** Other serials of the same model that list this part. */
  siblingEngineIds: string[];
}

export interface ModelParts {
  siblings: MarineEngineRecord[];
  rows: ModelPartRow[];
  /** Parts used by sibling serials but not linked to this engine. */
  gapCount: number;
}

/**
 * Parts linked to any engine of the same manufacturer + model. Rows linked
 * to sibling serials but not to this engine are surfaced as review gaps —
 * never auto-linked (serial ranges can differ).
 */
export function modelPartsForEngine(
  engine: MarineEngineRecord,
  engines: readonly MarineEngineRecord[],
  spareParts: readonly SparePartRecord[],
): ModelParts {
  const key = engineModelKey(engine);
  const siblings = engines.filter((e) => e.id !== engine.id && engineModelKey(e) === key);
  const siblingIds = new Set(siblings.map((e) => e.id));
  const rows: ModelPartRow[] = [];
  for (const part of spareParts) {
    const linkedHere = part.compatibleEngineIds.includes(engine.id);
    const siblingEngineIds = part.compatibleEngineIds.filter((id) => siblingIds.has(id));
    if (!linkedHere && siblingEngineIds.length === 0) continue;
    rows.push({ part, linkedHere, siblingEngineIds });
  }
  rows.sort((a, b) => Number(a.linkedHere) - Number(b.linkedHere) || a.part.partNumber.localeCompare(b.part.partNumber));
  return { siblings, rows, gapCount: rows.filter((r) => !r.linkedHere).length };
}

/* ───────────── Sales history (TA-04-06) ───────────── */

export interface EngineSalesDocumentRow extends SpareSalesDocument {
  partId: string;
}

/** Flattened, date-desc invoice/return documents of the given parts. */
export function salesDocumentsOf(
  parts: readonly SparePartRecord[],
  salesRows: readonly SpareSalesRow[],
): EngineSalesDocumentRow[] {
  const ids = new Set(parts.map((p) => p.id));
  const out: EngineSalesDocumentRow[] = [];
  for (const row of salesRows) {
    if (!ids.has(row.partId)) continue;
    for (const doc of row.documents) out.push({ ...doc, partId: row.partId });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.number.localeCompare(b.number));
}

export interface EngineSalesPoint {
  /** YYYY-MM */
  month: string;
  revenueEgp: number;
  qty: number;
}

/** Monthly net revenue / units from flattened sales documents. */
export function engineSalesTrend(
  documents: readonly EngineSalesDocumentRow[],
  months: readonly string[],
): EngineSalesPoint[] {
  const byMonth = new Map(months.map((m) => [m, { month: m, revenueEgp: 0, qty: 0 }]));
  for (const doc of documents) {
    const bucket = byMonth.get(doc.date.slice(0, 7));
    if (!bucket) continue;
    bucket.qty += doc.qty;
    if (doc.revenueEgp != null) bucket.revenueEgp += doc.revenueEgp;
  }
  return months.map((m) => {
    const b = byMonth.get(m)!;
    return { ...b, revenueEgp: Math.round(b.revenueEgp * 100) / 100 };
  });
}

export { SPARE_STOCK_HEALTH_ORDER as ENGINE_AVAILABILITY_ORDER };
